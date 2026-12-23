// End-to-end check of the API against a throwaway in-memory MongoDB.
const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { MongoClient } = require("mongodb");
const { createApp, createIndexes } = require("./index");

let mongo, client, server, base;

test.before(async () => {
  mongo = await MongoMemoryServer.create();
  client = await MongoClient.connect(mongo.getUri());
  const db = client.db("test");
  await createIndexes(db);
  server = createApp(db, { jwtSecret: "test-secret" }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server.close();
  await client.close();
  await mongo.stop();
});

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

const profile = (name, extra = {}) => ({
  email: `${name.toLowerCase()}@sjsu.edu`, password: "letmein123", first_name: name,
  building: "engineering", hours: [10, 14], hobbies: "climbing", ...extra,
});

test("signup, mutual match and chat", async () => {
  const maya = (await call("POST", "/signup", profile("Maya"))).body;
  const leo = (await call("POST", "/signup", profile("Leo", { hours: [12, 16] }))).body;
  await call("POST", "/signup", profile("Sam", { building: "science" }));
  await call("POST", "/signup", profile("Ivy", { hours: [15, 18] }));

  // Same building and overlapping hours only; no private fields.
  const people = (await call("GET", "/people", null, maya.token)).body;
  assert.deepEqual(people.map((p) => p.first_name), ["Leo"]);
  assert.equal(people[0].email, undefined);
  assert.equal(people[0].password_hash, undefined);

  // One-sided like: no match yet, and no chatting.
  assert.equal((await call("POST", "/swipe", { userId: leo.userId, liked: true }, maya.token)).body.matched, false);
  assert.equal((await call("POST", `/messages/${leo.userId}`, { text: "hi" }, maya.token)).status, 403);
  assert.deepEqual((await call("GET", "/people", null, maya.token)).body, [], "swiped people leave the stack");

  // Leo likes back: now it's a match, both sides see it, and both sides of the chat show up.
  const back = (await call("POST", "/swipe", { userId: maya.userId, liked: true }, leo.token)).body;
  assert.equal(back.matched, true);
  assert.equal(back.person.first_name, "Maya");
  assert.deepEqual((await call("GET", "/matches", null, maya.token)).body.map((p) => p.first_name), ["Leo"]);
  await call("POST", `/messages/${leo.userId}`, { text: "Climbing wall at 1?" }, maya.token);
  await call("POST", `/messages/${maya.userId}`, { text: "I'm in" }, leo.token);
  const chat = (await call("GET", `/messages/${maya.userId}`, null, leo.token)).body;
  assert.deepEqual(chat.map((m) => m.text), ["Climbing wall at 1?", "I'm in"]);
});

test("auth failures don't leak or crash", async () => {
  assert.equal((await call("POST", "/login", { email: "nobody@sjsu.edu", password: "x" })).status, 400);
  assert.equal((await call("POST", "/login", { email: "maya@sjsu.edu", password: "wrong-pass" })).status, 400);
  assert.equal((await call("POST", "/login", { email: "maya@sjsu.edu", password: "letmein123" })).status, 200);
  assert.equal((await call("GET", "/me")).status, 401);
  assert.equal((await call("GET", "/me", null, "forged.token.value")).status, 401);
  assert.equal((await call("POST", "/signup", profile("Maya"))).status, 409);
  assert.equal((await call("POST", "/signup", { ...profile("Zed"), password: "short" })).status, 400);
});

test("profile edits can't touch email or password", async () => {
  const { token } = (await call("POST", "/login", { email: "maya@sjsu.edu", password: "letmein123" })).body;
  const updated = await call("PUT", "/me", { ...profile("Maya"), email: "evil@x.com", password: "" , about: "hi" }, token);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.about, "hi");
  assert.equal((await call("POST", "/login", { email: "maya@sjsu.edu", password: "letmein123" })).status, 200);
});
