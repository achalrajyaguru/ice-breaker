const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanProfile, ownProfile } = require("./lib");

const known = new Set(["CMPE-202-01", "CS-146-02"]);
const body = { first_name: " Maya ", dob: "2002-05-04", section_ids: ["CMPE-202-01"], interests: "Climbing, coffee" };

test("cleanProfile accepts a normal profile and tidies it", () => {
  const { profile, error } = cleanProfile(body, known);
  assert.equal(error, undefined);
  assert.equal(profile.first_name, "Maya");
  assert.deepEqual(profile.interests, ["climbing", "coffee"]);
});

test("cleanProfile rejects missing names, bad dates and unknown classes", () => {
  assert.ok(cleanProfile({ ...body, first_name: "" }, known).error);
  assert.ok(cleanProfile({ ...body, dob: "2020-01-01" }, known).error, "too young");
  assert.ok(cleanProfile({ ...body, dob: "not a date" }, known).error);
  assert.ok(cleanProfile({ ...body, section_ids: [] }, known).error);
  assert.ok(cleanProfile({ ...body, section_ids: ["FAKE-1-01"] }, known).error);
});

test("ownProfile never includes the password hash", () => {
  const p = ownProfile({ user_id: "u", email: "a@b.c", password_hash: "x", first_name: "A", dob: "2000-01-01" }, []);
  assert.equal(p.password_hash, undefined);
  assert.equal(typeof p.age, "number");
});
