// 100 made-up students enrolled in real SJSU sections from catalog.json.
// Generated from a fixed seed, so the local trial database and the Pages
// demo get exactly the same people without a student data file in git.
// Nobody here is a real person; emails use the reserved example.edu domain.

const FIRST = ['Maya', 'Leo', 'Priya', 'Diego', 'Hana', 'Omar', 'Jun', 'Sofia', 'Ava', 'Noah', 'Lina', 'Kai', 'Zara', 'Ben', 'Aria', 'Mateo', 'Nia', 'Ethan', 'Isha', 'Lucas', 'Mei', 'Samir', 'Elena', 'Tariq', 'Chloe', 'Ravi', 'Grace', 'Andre', 'Yuna', 'Marco', 'Amara', 'Felix', 'Rosa', 'Kenji', 'Leila', 'Owen', 'Dara', 'Ivan', 'Tessa', 'Arjun', 'Bianca', 'Hugo', 'Sana', 'Theo', 'Ines', 'Rohan', 'Clara', 'Malik', 'Vivian', 'Nico']
const LAST = ['Nguyen', 'Patel', 'Garcia', 'Kim', 'Chen', 'Hernandez', 'Singh', 'Lopez', 'Tran', 'Okafor', 'Rossi', 'Haddad', 'Silva', 'Novak', 'Ito', 'Reyes', 'Sharma', 'Morales', 'Park', 'Ali', 'Wong', 'Cruz', 'Mehta', 'Diaz', 'Le', 'Fischer', 'Baker', 'Shah', 'Ortiz', 'Yamamoto']
const MAJORS = {
  'Computer Engineering': ['CMPE', 'MATH', 'PHYS', 'ENGL'],
  'Computer Science': ['CS', 'MATH', 'PHYS', 'COMM'],
  'Software Engineering': ['CMPE', 'CS', 'MATH', 'COMM'],
  'Mechanical Engineering': ['ME', 'MATH', 'PHYS', 'CHEM'],
  'Electrical Engineering': ['EE', 'MATH', 'PHYS', 'CMPE'],
  Biology: ['BIOL', 'CHEM', 'MATH', 'ENGL'],
  Chemistry: ['CHEM', 'MATH', 'PHYS', 'BIOL'],
  Psychology: ['PSYC', 'BIOL', 'ENGL', 'COMM'],
  Economics: ['ECON', 'MATH', 'COMM', 'ENGL'],
  Design: ['DSGN', 'ART', 'ENGL', 'PSYC'],
  Kinesiology: ['KIN', 'BIOL', 'PSYC', 'COMM'],
}
const INTERESTS = ['climbing', 'coffee', 'board games', 'chess', 'basketball', 'soccer', 'hiking', 'film photography', 'anime', 'cooking', 'baking', 'guitar', 'gaming', 'running', 'volleyball', 'k-pop', 'podcasts', 'thrifting', 'sketching', 'gym', 'boba', 'hackathons', 'reading', 'music production']
const ABOUT = [
  'Usually at the library between classes.',
  'I commute from Fremont, so I make the most of campus days.',
  'Always down for food after class.',
  'Looking for a study buddy who actually studies.',
  'Ask me for a good boba place near campus.',
  'Driving in from the East Bay, so I come early to beat traffic.',
  'I take Caltrain in, so I hang around between classes.',
  'New transfer, trying to meet people.',
  'Will trade notes for snacks.',
  'Usually by the SU with headphones on.',
]
const REPLIES = [
  'Hey! Free {slot}, want to grab coffee?',
  'Hi! I\'m around {slot}. Study at the library?',
  'Hey hey! {slot} works for me, food?',
  'Oh nice! Let\'s meet up {slot}.',
]

// Small seeded PRNG (mulberry32), so every run produces the same people.
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clash = (a, b) => a.days.some((d) => b.days.includes(d)) && a.start < b.end && b.start < a.end

/**
 * @param {{ sections: import('./schedule.mjs').Section[] }} catalog
 * @param {{ count?: number, seed?: number }} [opts]
 */
export function makeStudents(catalog, { count = 100, seed = 295 } = {}) {
  const r = rng(seed)
  const pick = (list) => list[Math.floor(r() * list.length)]
  const shuffle = (list) => list.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1])
  const emails = new Set()
  const students = []

  for (let i = 0; i < count; i++) {
    const first = pick(FIRST)
    const last = pick(LAST)
    let email = `${first}.${last}`.toLowerCase() + '@example.edu'
    for (let n = 2; emails.has(email); n++) email = `${first}.${last}${n}`.toLowerCase() + '@example.edu'
    emails.add(email)

    const major = pick(Object.keys(MAJORS))
    // Mostly classes in their own subjects, plus the odd general-ed one.
    const subjects = MAJORS[major]
    // Random numbers are drawn before sorting: how often a sort calls its
    // comparator differs between JS engines, so calling r() in there would give
    // Chrome and Node different students.
    const rank = (sec) => { const k = subjects.indexOf(sec.code.split(' ')[0]); return k < 0 ? 9 : k }
    const pool = catalog.sections
      .map((sec) => ({ sec, key: rank(sec) + r() * 2.5 }))
      .sort((a, b) => a.key - b.key || (a.sec.id < b.sec.id ? -1 : 1))
      .map((x) => x.sec)
    const want = 3 + Math.floor(r() * 3)
    const classes = []
    for (const s of pool) {
      if (classes.length >= want) break
      if (classes.some((c) => c.code === s.code || clash(c, s))) continue
      classes.push(s)
    }

    const year = 1999 + Math.floor(r() * 8)
    const dob = `${year}-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`
    students.push({
      user_id: `trial-${String(i + 1).padStart(3, '0')}`,
      email,
      first_name: first,
      last_name: last,
      dob,
      major,
      interests: shuffle(INTERESTS).slice(0, 2 + Math.floor(r() * 3)),
      about: pick(ABOUT),
      section_ids: classes.map((c) => c.id),
      // Demo only: whether they've already said hi to whoever is visiting.
      likes_you: r() < 0.45,
      reply: pick(REPLIES),
    })
  }
  return students
}

// The last few roster entries have no account yet: visitors can sign up as
// them and see their classes already filled in.
export const UNCLAIMED = 5
