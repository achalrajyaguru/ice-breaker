const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient } = require("mongodb");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();
const { publicProfile, hoursOverlap, cleanProfile } = require("./lib");

// Builds the API around a database handle, so tests can pass in their own.
function createApp(db, { jwtSecret, clientOrigin } = {}) {
  const JWT_SECRET = jwtSecret;
  const users = db.collection("users");
  const swipes = db.collection("swipes");
  const messages = db.collection("messages");

  const app = express();
  app.use(cors(clientOrigin ? { origin: clientOrigin } : undefined));
  app.use(express.json({ limit: "20kb" }));

  // Wraps async handlers so a thrown error becomes a 500 instead of a hung request.
  const handle = (fn) => (req, res) =>
    fn(req, res).catch((err) => {
      console.error(err);
      res.status(500).json({ error: "Something went wrong" });
    });

  // Tokens carry only the user id and are signed with a server secret. The old
  // tokens embedded the whole user document and were signed with the email.
  const signToken = (userId) =>
    jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "7d" });

  function requireAuth(req, res, next) {
    const [, token] = (req.headers.authorization || "").split(" ");
    try {
      req.userId = jwt.verify(token, JWT_SECRET).sub;
      next();
    } catch {
      res.status(401).json({ error: "Please log in again" });
    }
  }

  const isMatch = async (a, b) =>
    (await swipes.countDocuments({
      $or: [
        { from: a, to: b, liked: true },
        { from: b, to: a, liked: true },
      ],
    })) === 2;

  app.get("/", (req, res) => res.json({ ok: true }));

  app.post(
    "/signup",
    handle(async (req, res) => {
      const email = String(req.body.email || "")
        .trim()
        .toLowerCase();
      const password = String(req.body.password || "");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
        return res.status(400).json({ error: "Enter a valid email" });
      if (password.length < 8)
        return res
          .status(400)
          .json({ error: "Use at least 8 characters for the password" });
      const { profile, error } = cleanProfile(req.body);
      if (error) return res.status(400).json({ error });
      if (await users.findOne({ email }))
        return res
          .status(409)
          .json({ error: "That email already has an account" });

      const user_id = uuidv4();
      await users.insertOne({
        user_id,
        email,
        password_hash: await bcrypt.hash(password, 10),
        ...profile,
      });
      res.status(201).json({ token: signToken(user_id), userId: user_id });
    }),
  );

  app.post(
    "/login",
    handle(async (req, res) => {
      const email = String(req.body.email || "")
        .trim()
        .toLowerCase();
      const user = await users.findOne({ email });
      // Same answer for an unknown email and a wrong password.
      if (
        !user ||
        !(await bcrypt.compare(
          String(req.body.password || ""),
          user.password_hash,
        ))
      ) {
        return res.status(400).json({ error: "Wrong email or password" });
      }
      res.json({ token: signToken(user.user_id), userId: user.user_id });
    }),
  );

  app.get(
    "/me",
    requireAuth,
    handle(async (req, res) =>
      res.json(publicProfile(await users.findOne({ user_id: req.userId }))),
    ),
  );

  app.put(
    "/me",
    requireAuth,
    handle(async (req, res) => {
      const { profile, error } = cleanProfile(req.body);
      if (error) return res.status(400).json({ error });
      // Only profile fields: email and password can't be overwritten from here.
      await users.updateOne({ user_id: req.userId }, { $set: profile });
      res.json(publicProfile(await users.findOne({ user_id: req.userId })));
    }),
  );

  // People in the same building whose hours overlap yours, minus anyone you've
  // already swiped on. The client ranks them by shared hobbies and major.
  app.get(
    "/people",
    requireAuth,
    handle(async (req, res) => {
      const me = await users.findOne({ user_id: req.userId });
      const seen = await swipes.distinct("to", { from: req.userId });
      const found = await users
        .find({
          building: me.building,
          user_id: { $nin: [req.userId, ...seen] },
        })
        .toArray();
      res.json(
        found
          .filter((u) => hoursOverlap(me.hours, u.hours) > 0)
          .map(publicProfile),
      );
    }),
  );

  app.post(
    "/swipe",
    requireAuth,
    handle(async (req, res) => {
      const to = String(req.body.userId || "");
      if (!to || to === req.userId)
        return res.status(400).json({ error: "Unknown person" });
      await swipes.updateOne(
        { from: req.userId, to },
        { $set: { liked: Boolean(req.body.liked), at: new Date() } },
        { upsert: true },
      );
      const matched =
        Boolean(req.body.liked) && (await isMatch(req.userId, to));
      res.json({
        matched,
        person: matched
          ? publicProfile(await users.findOne({ user_id: to }))
          : null,
      });
    }),
  );

  app.get(
    "/matches",
    requireAuth,
    handle(async (req, res) => {
      const liked = await swipes.distinct("to", {
        from: req.userId,
        liked: true,
      });
      const likedBack = await swipes.distinct("from", {
        to: req.userId,
        liked: true,
        from: { $in: liked },
      });
      const found = await users.find({ user_id: { $in: likedBack } }).toArray();
      res.json(found.map(publicProfile));
    }),
  );

  // Both sides of a conversation, oldest first. The old query only returned the
  // messages you had sent.
  app.get(
    "/messages/:otherId",
    requireAuth,
    handle(async (req, res) => {
      const other = req.params.otherId;
      if (!(await isMatch(req.userId, other)))
        return res
          .status(403)
          .json({ error: "You can only chat with matches" });
      const found = await messages
        .find({
          $or: [
            { from: req.userId, to: other },
            { from: other, to: req.userId },
          ],
        })
        .sort({ at: 1 })
        .toArray();
      res.json(found.map(({ from, to, text, at }) => ({ from, to, text, at })));
    }),
  );

  app.post(
    "/messages/:otherId",
    requireAuth,
    handle(async (req, res) => {
      const other = req.params.otherId;
      const text = String(req.body.text || "")
        .trim()
        .slice(0, 1000);
      if (!text) return res.status(400).json({ error: "Message is empty" });
      if (!(await isMatch(req.userId, other)))
        return res
          .status(403)
          .json({ error: "You can only chat with matches" });
      const message = { from: req.userId, to: other, text, at: new Date() };
      await messages.insertOne(message);
      res.status(201).json(message);
    }),
  );

  return app;
}

async function createIndexes(db) {
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("users").createIndex({ user_id: 1 }, { unique: true });
  await db
    .collection("swipes")
    .createIndex({ from: 1, to: 1 }, { unique: true });
}

if (require.main === module) {
  const { MONGODB_URI, JWT_SECRET, PORT = 8000, CLIENT_ORIGIN } = process.env;
  if (!MONGODB_URI || !JWT_SECRET) {
    // Never hard-code these: one holds the database password, the other signs logins.
    console.error(
      "Set MONGODB_URI and JWT_SECRET in server/.env (see .env.example)",
    );
    process.exit(1);
  }
  // One client for the whole process. The old code opened and closed a
  // connection on every request.
  const client = new MongoClient(MONGODB_URI);
  client.connect().then(async () => {
    const db = client.db("app-data");
    await createIndexes(db);
    createApp(db, {
      jwtSecret: JWT_SECRET,
      clientOrigin: CLIENT_ORIGIN,
    }).listen(PORT, () =>
      console.log(`Ice Breaker API on http://localhost:${PORT}`),
    );
  });
}

module.exports = { createApp, createIndexes };
