const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient } = require("mongodb");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();
const { ownProfile, cleanProfile } = require("./lib");
const { personView, rankPeople } = require("../shared/schedule.mjs");

// Builds the API around a database handle, so tests can pass in their own.
function createApp(db, { jwtSecret, clientOrigin } = {}) {
  const JWT_SECRET = jwtSecret;
  const users = db.collection("users");
  const swipes = db.collection("swipes");
  const messages = db.collection("messages");
  // The class schedule and the registrar-style roster (who's enrolled in
  // what). Both are loaded by scripts/seed.mjs.
  const sectionsCol = db.collection("sections");
  const roster = db.collection("roster");

  const sectionsFor = async (ids = []) => {
    const found = await sectionsCol.find({ id: { $in: ids } }, { projection: { _id: 0 } }).toArray();
    return ids.map((id) => found.find((s) => s.id === id)).filter(Boolean);
  };
  const me = async (userId) => {
    const user = await users.findOne({ user_id: userId });
    return { user, sections: await sectionsFor(user?.section_ids) };
  };
  const viewOf = async (userId, other) => {
    const { user, sections } = await me(userId);
    return personView(other, await sectionsFor(other.section_ids), sections, user.interests);
  };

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
      if (await users.findOne({ email }))
        return res
          .status(409)
          .json({ error: "That email already has an account" });

      // If the student is on the roster, their name and classes are already
      // known, so onboarding starts filled in.
      // shortcut: no email verification, so anyone can claim a roster email; add a confirmation link before real use.
      const enrolled = await roster.findOne({ email });
      const user_id = uuidv4();
      await users.insertOne({
        user_id,
        email,
        password_hash: await bcrypt.hash(password, 10),
        first_name: enrolled?.first_name || "",
        dob: enrolled?.dob || "",
        major: enrolled?.major || "",
        section_ids: enrolled?.section_ids || [],
        interests: [],
        about: "",
        from_roster: Boolean(enrolled),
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
    handle(async (req, res) => {
      const { user, sections } = await me(req.userId);
      if (!user) return res.status(401).json({ error: "Please log in again" });
      res.json(ownProfile(user, sections));
    }),
  );

  app.put(
    "/me",
    requireAuth,
    handle(async (req, res) => {
      const known = new Set(await sectionsCol.distinct("id"));
      const { profile, error } = cleanProfile(req.body, known);
      if (error) return res.status(400).json({ error });
      // Only profile fields: email and password can't be overwritten from here.
      await users.updateOne({ user_id: req.userId }, { $set: profile });
      const { user, sections } = await me(req.userId);
      res.json(ownProfile(user, sections));
    }),
  );

  // The class schedule, for picking classes during onboarding.
  app.get(
    "/classes",
    handle(async (req, res) =>
      res.json(await sectionsCol.find({}, { projection: { _id: 0 } }).sort({ code: 1, section: 1 }).toArray()),
    ),
  );

  // Everyone who'll be on campus with free time when you are, or who takes one
  // of your courses, best first, minus anyone you've already swiped on.
  app.get(
    "/people",
    requireAuth,
    handle(async (req, res) => {
      const { user, sections } = await me(req.userId);
      const seen = await swipes.distinct("to", { from: req.userId });
      const others = await users
        .find({ user_id: { $nin: [req.userId, ...seen] }, "section_ids.0": { $exists: true } })
        .toArray();
      const all = await sectionsCol.find({}, { projection: { _id: 0 } }).toArray();
      const byId = new Map(all.map((s) => [s.id, s]));
      const views = others.map((o) =>
        personView(o, o.section_ids.map((id) => byId.get(id)).filter(Boolean), sections, user.interests),
      );
      res.json(rankPeople(views).slice(0, 50));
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
          ? await viewOf(req.userId, await users.findOne({ user_id: to }))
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
      res.json(await Promise.all(found.map((u) => viewOf(req.userId, u))));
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
      await messages.insertOne({ ...message });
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
  await db.collection("sections").createIndex({ id: 1 }, { unique: true });
  await db.collection("roster").createIndex({ email: 1 }, { unique: true });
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
