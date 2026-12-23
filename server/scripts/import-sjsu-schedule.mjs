// Turns a saved copy of SJSU's public class schedule page
// (https://www.sjsu.edu/classes/schedules/) into shared/catalog.json.
//
//   curl -sL https://www.sjsu.edu/classes/schedules/fall-2026.php -o fall-2026.html
//   node scripts/import-sjsu-schedule.mjs fall-2026.html "Fall 2026"
//
// Keeps in-person lectures with set days and times for a handful of subjects,
// picks each subject's busiest courses, and only ones with 2+ sections, so "same course, different professor"
// can actually happen. Instructor emails on the page are left out.
import { readFileSync, writeFileSync } from 'node:fs'

const [file, term = ''] = process.argv.slice(2)
if (!file) throw new Error('usage: import-sjsu-schedule.mjs <schedule.html> [term]')

const SUBJECTS = ['CMPE', 'CS', 'MATH', 'PHYS', 'CHEM', 'BIOL', 'ENGL', 'COMM', 'ME', 'EE', 'PSYC', 'ECON', 'ART', 'DSGN', 'KIN']
const MAX_COURSES_PER_SUBJECT = 4
const MAX_SECTIONS_PER_COURSE = 3
const DAY = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri' }

const text = (cell) => cell.replace(/<[^>]+>/g, '').replace(/&nbsp;|&amp;/g, (m) => (m === '&amp;' ? '&' : ' ')).trim()
const minutes = (t) => {
  const [, h, m, ap] = t.match(/(\d\d):(\d\d)(AM|PM)/)
  return ((+h % 12) + (ap === 'PM' ? 12 : 0)) * 60 + +m
}

const html = readFileSync(file, 'utf8')
const rows = html.split('<tr>').slice(1).map((r) => [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1])))

const byCourse = new Map()
for (const [section, , mode, title, , , type, days, times, instructor, room] of rows) {
  const m = section?.match(/^([A-Z]+) (\w+) \(Section (\w+)\)$/)
  if (!m || !SUBJECTS.includes(m[1]) || mode !== 'In Person' || type !== 'LEC') continue
  if (!/^[MTWRF]+$/.test(days) || !/\d\d:\d\d[AP]M-\d\d:\d\d[AP]M/.test(times) || !room || room === 'TBA') continue
  const [start, end] = times.split('-').map(minutes)
  const code = `${m[1]} ${m[2]}`
  const list = byCourse.get(code) || []
  list.push({
    id: `${m[1]}-${m[2]}-${m[3]}`, code, section: m[3], title,
    instructor: instructor && instructor !== 'Staff' ? instructor : 'Staff',
    building: room.replace(/\d.*$/, ''), room,
    days: [...days].map((d) => DAY[d]), start, end,
  })
  byCourse.set(code, list)
}

const sections = []
const perSubject = {}
// Busiest courses first: more sections means more students to meet.
for (const [code, list] of [...byCourse].sort((a, b) => b[1].length - a[1].length)) {
  const subject = code.split(' ')[0]
  if (list.length < 2 || (perSubject[subject] ||= 0) >= MAX_COURSES_PER_SUBJECT) continue
  perSubject[subject]++
  // Prefer sections with different instructors at different times.
  const picked = []
  for (const s of list) {
    if (picked.length >= MAX_SECTIONS_PER_COURSE) break
    if (!picked.some((p) => p.instructor === s.instructor && p.instructor !== 'Staff')) picked.push(s)
  }
  for (const s of list) if (picked.length < 2 && !picked.includes(s)) picked.push(s)
  sections.push(...picked)
}

writeFileSync(new URL('../../shared/catalog.json', import.meta.url), JSON.stringify({ term, source: 'https://www.sjsu.edu/classes/schedules/', sections }, null, 1) + '\n')
console.log(`${sections.length} sections across ${Object.keys(perSubject).length} subjects`)
