// Small pure helpers, kept apart from Express so they can be tested.
const { ageFrom } = require("../shared/schedule.mjs");

// What you see about yourself. Other people get personView() from the shared
// schedule module instead, which never includes your timetable.
function ownProfile(user, sections) {
  if (!user) return null;
  return {
    user_id: user.user_id,
    email: user.email,
    first_name: user.first_name || "",
    dob: user.dob || "",
    age: user.dob ? ageFrom(user.dob) : null,
    major: user.major || "",
    interests: user.interests || [],
    about: user.about || "",
    from_roster: Boolean(user.from_roster),
    // True once they've checked their tag and classes; until then the app shows onboarding.
    onboarded: Boolean(user.onboarded),
    classes: sections,
  };
}

// Checks and normalises a profile from a request body. `knownSections` is the
// set of section ids in the catalog. Returns { profile } or { error }.
function cleanProfile(body, knownSections) {
  const first_name = String(body.first_name || "").trim().slice(0, 40);
  if (!first_name) return { error: "First name is required" };
  const dob = String(body.dob || "");
  const age = /^\d{4}-\d\d-\d\d$/.test(dob) ? ageFrom(dob) : null;
  if (age === null || age < 16 || age > 100) return { error: "Enter a real date of birth" };
  const section_ids = [...new Set((Array.isArray(body.section_ids) ? body.section_ids : []).map(String))];
  if (!section_ids.length) return { error: "Add at least one class" };
  if (section_ids.length > 8 || !section_ids.every((id) => knownSections.has(id)))
    return { error: "One of those classes isn't in the schedule" };
  const interests = (Array.isArray(body.interests) ? body.interests : String(body.interests || "").split(","))
    .map((h) => String(h).trim().toLowerCase().slice(0, 30))
    .filter(Boolean)
    .slice(0, 8);
  return {
    profile: {
      first_name,
      dob,
      major: String(body.major || "").trim().slice(0, 60),
      interests,
      about: String(body.about || "").trim().slice(0, 280),
      section_ids,
      onboarded: true,
    },
  };
}

module.exports = { ownProfile, cleanProfile };
