const test = require("node:test");
const assert = require("node:assert/strict");
const { publicProfile, hoursOverlap, validHours, cleanProfile } = require("./lib");

test("publicProfile drops email and password hash", () => {
  const p = publicProfile({ user_id: "1", first_name: "Maya", email: "m@x.edu", password_hash: "h", hours: [10, 14] });
  assert.deepEqual(p, { user_id: "1", first_name: "Maya", hours: [10, 14] });
  assert.equal(publicProfile(null), null);
});

test("hoursOverlap counts shared hours", () => {
  assert.equal(hoursOverlap([9, 15], [10, 14]), 4);
  assert.equal(hoursOverlap([9, 12], [12, 16]), 0);
  assert.equal(hoursOverlap([8, 10], [14, 18]), 0);
});

test("validHours rejects nonsense", () => {
  assert.ok(validHours([10, 14]));
  assert.ok(!validHours([14, 10]));
  assert.ok(!validHours([9]));
  assert.ok(!validHours([2, 30]));
  assert.ok(!validHours(["9", "12"]));
});

test("cleanProfile validates and normalises", () => {
  assert.equal(cleanProfile({}).error, "First name is required");
  assert.equal(cleanProfile({ first_name: "A", building: "gym" }).error, "Pick a building");
  const { profile } = cleanProfile({
    first_name: "  Maya ", building: "engineering", hours: ["10", "14"],
    hobbies: "Climbing, Film Photography,", url: "javascript:alert(1)",
  });
  assert.deepEqual(profile.hobbies, ["climbing", "film photography"]);
  assert.deepEqual(profile.hours, [10, 14]);
  assert.equal(profile.first_name, "Maya");
  assert.equal(profile.url, "", "only https photo links are kept");
});
