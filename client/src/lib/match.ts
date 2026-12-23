import type { Profile } from '../api/types'

export const overlap = (a: [number, number], b: [number, number]) =>
  Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]))

export const sharedHobbies = (a: Profile, b: Profile) => {
  const mine = new Set(a.hobbies.map((h) => h.toLowerCase()))
  return b.hobbies.filter((h) => mine.has(h.toLowerCase()))
}

const sameMajor = (a: Profile, b: Profile) =>
  a.major.trim() !== '' && a.major.trim().toLowerCase() === b.major.trim().toLowerCase()

// Who shows up first in your stack. Everyone here is already in your building
// with overlapping hours; shared hobbies count most, then major, then how long
// you're both around. Ties keep their original order.
export function rank(me: Profile, people: Profile[]): Profile[] {
  const score = (p: Profile) => sharedHobbies(me, p).length * 3 + (sameMajor(me, p) ? 2 : 0) + overlap(me.hours, p.hours) * 0.5
  return people
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map(({ p }) => p)
}

export const formatHour = (h: number) => {
  const suffix = h >= 12 ? 'pm' : 'am'
  return `${((h + 11) % 12) + 1}${suffix}`
}

export const formatHours = ([a, b]: [number, number]) => `${formatHour(a)}–${formatHour(b)}`
