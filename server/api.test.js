// End-to-end check of the API against a throwaway in-memory MongoDB.
const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { MongoClient } = require("mongodb");
const { createApp, createIndexes } = require("./index");

let mongo, client, server, base;

const sec = (id, code, days, start, end, instructor) => ({
  id, code, section: id.split("-").pop(), title: code, instructor, building: "ENG", room: "ENG189", days, start, end,
});
const SECTIONS = [
  sec("CMPE-202-01", "CMPE 202", ["Mon", "Wed"], 600, 675, "Prof A"), // 10:00-11:15
  sec("CMPE-202-02", "CMPE 202", ["Tue", "Thu"], 600, 675, "Prof B"),
  sec("CS-146-01", "CS 146", ["Mon", "Wed"], 780, 855, "Prof C"), //      1:00-2:15
  sec("MATH-42-01", "MATH 42", ["Mon"], 720, 760, "Prof D"), //          12:00-12:40
  sec("KIN-1-01", "KIN 1", ["Fri"], 1080, 1155, "Prof E"), //            6:00-7:15pm
];
const ROSTER = [
  { email: "maya@example.edu", first_name: "Maya", dob: "2002-03-04", major: "Software Engineering", section_ids: ["CMPE-202-01", "CS-146-01"] },
  { email: "leo@example.edu", first_name: "Leo", dob: "2001-07-08", major: "Math", section_ids: ["MATH-42-01"] },
  { email: "sam@example.edu", first_name: "Sam", dob: "2003-01-02", major: "Kinesiology", section_ids: ["KIN-1-01"] },
  { email: "ivy@example.edu", first_name: "Ivy", dob: "2000-11-12", major: "Computer Engineering", section_ids: ["CMPE-202-02"] },
];

test.before(async () => {
  mongo = await MongoMemoryServer.create();
  client = await MongoClient.connect(mongo.getUri());
  const db = client.db("test");
  await createIndexes(db);
  await db.collection("sections").insertMany(SECTIONS.map((s) => ({ ...s })));
  await db.collection("roster").insertMany(ROSTER.map((r) => ({ ...r })));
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

// Sign up, then confirm the roster-filled profile like onboarding does.
async function join(name, extra = {}) {
  const { body } = await call("POST", "/signup", { email: `${name}@example.edu`, password: "letmein123" });
  const me = (await call("GET", "/me", null, body.token)).body;
  const saved = await call("PUT", "/me", { ...me, section_ids: me.classes.map((c) => c.id), interests: ["climbing"], ...extra }, body.token);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  return { ...body, me };
}

test("roster fills in classes, people are matched on schedules, chat needs a mutual hi", async () => {
  const maya = await join("maya");
  assert.equal(maya.me.from_roster, true);
  assert.equal(maya.me.onboarded, false);
  assert.equal((await call("GET", "/me", null, maya.token)).body.onboarded, true);
  assert.deepEqual(maya.me.classes.map((c) => c.code), ["CMPE 202", "CS 146"]);
  const leo = await join("leo");
  await join("sam");
  await join("ivy");

  // Leo has a 12:00 class, so he's around 11:30-1:10. Maya is out of class
  // at 11:15, so they're both free 11:30-12:00. Ivy takes CMPE 202 with another
  // professor. Sam is only on campus Friday evenings, so he's not shown.
  const people = (await call("GET", "/people", null, maya.token)).body;
  assert.deepEqual(people.map((p) => p.first_name).sort(), ["Ivy", "Leo"]);
  const ivy = people.find((p) => p.first_name === "Ivy");
  assert.deepEqual(ivy.same_course, [{ code: "CMPE 202", title: "CMPE 202", instructor: "Prof B" }]);
  const leoView = people.find((p) => p.first_name === "Leo");
  assert.deepEqual(leoView.free, [{ day: "Mon", start: 690, end: 720 }]);
  assert.deepEqual(leoView.shared_interests, ["climbing"]);
  for (const p of people) {
    assert.equal(p.email, undefined);
    assert.equal(p.password_hash, undefined);
    assert.equal(p.section_ids, undefined, "nobody's timetable is exposed");
    assert.equal(p.dob, undefined);
  }

  // One-sided like: no match yet, and no chatting.
  assert.equal((await call("POST", "/swipe", { userId: leo.userId, liked: true }, maya.token)).body.matched, false);
  assert.equal((await call("POST", `/messages/${leo.userId}`, { text: "hi" }, maya.token)).status, 403);
  assert.ok(!(await call("GET", "/people", null, maya.token)).body.some((p) => p.first_name === "Leo"), "swiped people leave the stack");

  const back = (await call("POST", "/swipe", { userId: maya.userId, liked: true }, leo.token)).body;
  assert.equal(back.matched, true);
  assert.equal(back.person.first_name, "Maya");
  assert.deepEqual((await call("GET", "/matches", null, maya.token)).body.map((p) => p.first_name), ["Leo"]);
  await call("POST", `/messages/${leo.userId}`, { text: "Coffee at 11:30?" }, maya.token);
  await call("POST", `/messages/${maya.userId}`, { text: "See you there" }, leo.token);
  const chat = (await call("GET", `/messages/${maya.userId}`, null, leo.token)).body;
  assert.deepEqual(chat.map((m) => m.text), ["Coffee at 11:30?", "See you there"]);
});

test("new emails start empty and pick classes from the schedule", async () => {
  const { body } = await call("POST", "/signup", { email: "new@sjsu.edu", password: "letmein123" });
  const me = (await call("GET", "/me", null, body.token)).body;
  assert.equal(me.from_roster, false);
  assert.deepEqual(me.classes, []);
  const classes = (await call("GET", "/classes")).body;
  assert.equal(classes.length, SECTIONS.length);
  const ok = await call("PUT", "/me", { first_name: "New", dob: "2003-04-05", section_ids: ["KIN-1-01"] }, body.token);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body.classes.map((c) => c.id), ["KIN-1-01"]);
  assert.equal((await call("PUT", "/me", { first_name: "New", dob: "2003-04-05", section_ids: ["NOPE-1"] }, body.token)).status, 400);
});

test("auth failures don't leak or crash", async () => {
  assert.equal((await call("POST", "/login", { email: "nobody@example.edu", password: "x" })).status, 400);
  assert.equal((await call("POST", "/login", { email: "maya@example.edu", password: "wrong-pass" })).status, 400);
  assert.equal((await call("POST", "/login", { email: "maya@example.edu", password: "letmein123" })).status, 200);
  assert.equal((await call("GET", "/me")).status, 401);
  assert.equal((await call("GET", "/me", null, "forged.token.value")).status, 401);
  assert.equal((await call("POST", "/signup", { email: "maya@example.edu", password: "letmein123" })).status, 409);
  assert.equal((await call("POST", "/signup", { email: "zed@example.edu", password: "short" })).status, 400);
});

test("profile edits can't touch email or password", async () => {
  const { token } = (await call("POST", "/login", { email: "maya@example.edu", password: "letmein123" })).body;
  const me = (await call("GET", "/me", null, token)).body;
  const updated = await call("PUT", "/me", { ...me, section_ids: me.classes.map((c) => c.id), email: "evil@x.com", password: "", about: "hi" }, token);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.about, "hi");
  assert.equal(updated.body.email, "maya@example.edu");
  assert.equal((await call("POST", "/login", { email: "maya@example.edu", password: "letmein123" })).status, 200);
});
