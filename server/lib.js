// Small pure helpers, kept apart from Express so they can be tested.

// Fields a user may see about someone else. Never the email or password hash.
const PUBLIC_FIELDS = ["user_id", "first_name", "major", "hobbies", "about", "url", "building", "hours"];

function publicProfile(user) {
  if (!user) return null;
  return Object.fromEntries(PUBLIC_FIELDS.filter((k) => k in user).map((k) => [k, user[k]]));
}

// hours is [startHour, endHour) on a 24h clock, e.g. [10, 14].
function validHours(hours) {
  return (
    Array.isArray(hours) &&
    hours.length === 2 &&
    hours.every((h) => Number.isInteger(h) && h >= 6 && h <= 23) &&
    hours[0] < hours[1]
  );
}

function hoursOverlap(a, b) {
  return Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
}

const BUILDINGS = ["engineering", "science"];

// Checks and normalises a profile from a request body. Returns { profile } or { error }.
function cleanProfile(body) {
  const first_name = String(body.first_name || "").trim().slice(0, 40);
  if (!first_name) return { error: "First name is required" };
  if (!BUILDINGS.includes(body.building)) return { error: "Pick a building" };
  const hours = (body.hours || []).map(Number);
  if (!validHours(hours)) return { error: "Pick when you're on campus" };
  const hobbies = (Array.isArray(body.hobbies) ? body.hobbies : String(body.hobbies || "").split(","))
    .map((h) => String(h).trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);
  return {
    profile: {
      first_name,
      major: String(body.major || "").trim().slice(0, 60),
      hobbies,
      about: String(body.about || "").trim().slice(0, 280),
      url: /^https:\/\//.test(body.url || "") ? body.url : "",
      building: body.building,
      hours,
    },
  };
}

module.exports = { publicProfile, validHours, hoursOverlap, cleanProfile, BUILDINGS };
