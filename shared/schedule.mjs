// Schedule maths shared by the server and the in-browser demo.
// Times are minutes after midnight (630 = 10:30am).

/** @typedef {'Mon'|'Tue'|'Wed'|'Thu'|'Fri'} Day */
/** @typedef {{ id: string, code: string, title: string, building: string, room: string, days: Day[], start: number, end: number }} Section */
/** @typedef {{ day: Day, start: number, end: number }} Slot */

/** @type {Day[]} */
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

// Students tend to arrive a bit before their first class and leave a bit after
// the last one, so that time counts as "around campus" too.
export const BUFFER = 30
// Gaps shorter than this aren't worth suggesting as a hangout.
export const MIN_GAP = 30

/**
 * When someone is on campus on a given day, and when they're stuck in class.
 * @param {Section[]} sections
 * @param {Day} day
 */
export function campusDay(sections, day) {
  const busy = sections.filter((s) => s.days.includes(day)).map((s) => [s.start, s.end]).sort((a, b) => a[0] - b[0])
  if (!busy.length) return null
  return { arrive: busy[0][0] - BUFFER, leave: Math.max(...busy.map((b) => b[1])) + BUFFER, busy }
}

/**
 * Time when both people are on campus and neither is in class, per day.
 * This is the whole pitch: hang out before, between or after class instead of
 * making an extra trip in.
 * @param {Section[]} mine
 * @param {Section[]} theirs
 * @returns {Slot[]}
 */
export function freeTogether(mine, theirs) {
  /** @type {Slot[]} */
  const slots = []
  for (const day of DAYS) {
    const a = campusDay(mine, day)
    const b = campusDay(theirs, day)
    if (!a || !b) continue
    const from = Math.max(a.arrive, b.arrive)
    const to = Math.min(a.leave, b.leave)
    if (to - from < MIN_GAP) continue
    // Walk the shared window, skipping over anyone's class.
    const busy = [...a.busy, ...b.busy].sort((x, y) => x[0] - y[0])
    let cursor = from
    for (const [s, e] of busy) {
      if (e <= cursor) continue
      if (s > cursor) pushSlot(slots, day, cursor, Math.min(s, to))
      cursor = Math.max(cursor, e)
      if (cursor >= to) break
    }
    pushSlot(slots, day, cursor, to)
  }
  return slots
}

/** @param {Slot[]} slots @param {Day} day @param {number} start @param {number} end */
function pushSlot(slots, day, start, end) {
  if (end - start >= MIN_GAP) slots.push({ day, start, end })
}

/** @param {Section[]} mine @param {Section[]} theirs */
export const sharedClasses = (mine, theirs) =>
  theirs.filter((t) => mine.some((m) => m.id === t.id)).map(({ code, title }) => ({ code, title }))

/**
 * Same course, different section, e.g. CMPE 202 with another professor.
 * Good for comparing notes even if you're never in the room together.
 * @param {Section[]} mine
 * @param {Section[]} theirs
 */
export const sameCourse = (mine, theirs) =>
  theirs
    .filter((t) => mine.some((m) => m.code === t.code && m.id !== t.id))
    .map(({ code, title, instructor }) => ({ code, title, instructor }))

/** @param {Slot[]} slots */
export const minutesFree = (slots) => slots.reduce((sum, s) => sum + s.end - s.start, 0)

/** @param {string} dob ISO date @param {Date} [today] */
export function ageFrom(dob, today = new Date()) {
  const d = new Date(dob + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return null
  let age = today.getFullYear() - d.getFullYear()
  const m = today.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--
  return age
}

/**
 * What another student gets to see about someone: never their timetable,
 * only how it lines up with yours.
 * @param {{ user_id: string, first_name: string, dob?: string, major?: string, interests?: string[], about?: string }} user
 * @param {Section[]} theirSections
 * @param {Section[]} mySections
 * @param {string[]} [myInterests]
 */
export function personView(user, theirSections, mySections, myInterests = []) {
  const interests = user.interests || []
  const mine = new Set(myInterests.map((i) => i.toLowerCase()))
  return {
    user_id: user.user_id,
    first_name: user.first_name,
    age: user.dob ? ageFrom(user.dob) : null,
    major: user.major || '',
    interests,
    about: user.about || '',
    free: freeTogether(mySections, theirSections),
    shared_classes: sharedClasses(mySections, theirSections),
    same_course: sameCourse(mySections, theirSections),
    shared_interests: interests.filter((i) => mine.has(i.toLowerCase())),
  }
}

/**
 * Who shows up first. Being in the same section counts most, then the same
 * course with a different professor, then shared interests, then how much
 * free time you have together (an hour is worth one interest).
 * @param {ReturnType<typeof personView>} p
 */
export const score = (p) =>
  p.shared_classes.length * 4 + p.same_course.length * 3 + p.shared_interests.length * 2 + minutesFree(p.free) / 60

/**
 * People worth showing: you're on campus together with time to meet, or you
 * share a course. Best first; ties keep their order.
 * @param {ReturnType<typeof personView>[]} people
 */
export const rankPeople = (people) =>
  people
    .filter((p) => p.free.length || p.shared_classes.length || p.same_course.length)
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(({ p }) => p)

/** @param {number} m minutes after midnight */
export function formatTime(m) {
  const h = Math.floor(m / 60)
  const min = m % 60
  return `${((h + 11) % 12) + 1}${min ? ':' + String(min).padStart(2, '0') : ''}${h >= 12 ? 'pm' : 'am'}`
}

/** @param {Slot} s */
export const formatSlot = (s) => `${s.day} ${formatTime(s.start)}–${formatTime(s.end)}`
