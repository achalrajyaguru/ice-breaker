// node --test picks this up from the server's test run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { freeTogether, sameCourse, sharedClasses, rankPeople, personView, formatSlot, ageFrom } from './schedule.mjs'

const sec = (id, code, days, start, end, instructor = 'A') => ({ id, code, title: code, instructor, building: 'ENG', room: 'ENG1', days, start, end })

test('free time together skips both people\'s classes and counts the buffer', () => {
  const me = [sec('a', 'CMPE 202', ['Mon'], 600, 675), sec('b', 'CS 146', ['Mon'], 780, 855)] // 10:00-11:15, 1:00-2:15
  // They're in class 11:30-12:30 and around 11:00-1:00. The 15 minutes before
  // their class is too short; 12:30-1:00 is what's left.
  assert.deepEqual(freeTogether(me, [sec('c', 'MATH 42', ['Mon'], 690, 750)]).map(formatSlot), ['Mon 12:30pm–1pm'])
  // They arrive at 2:30 (30 min before a 3:00 class), I leave at 2:45: too short.
  assert.deepEqual(freeTogether(me, [sec('d', 'MATH 42', ['Mon'], 900, 975)]), [])
  // Different days never overlap.
  assert.deepEqual(freeTogether(me, [sec('e', 'PHYS 50', ['Tue'], 600, 675)]), [])
})

test('a long gap between classes is suggested as a hangout', () => {
  const me = [sec('a', 'CMPE 202', ['Tue', 'Thu'], 540, 615), sec('b', 'CS 146', ['Tue'], 840, 915)] // 9-10:15, 2-3:15
  const them = [sec('c', 'ENGL 1B', ['Tue'], 600, 675), sec('d', 'BIOL 10', ['Tue'], 900, 975)] // 10-11:15, 3-4:15
  assert.deepEqual(freeTogether(me, them).map(formatSlot), ['Tue 11:15am–2pm'])
})

test('same section vs same course with another professor', () => {
  const me = [sec('CMPE-202-01', 'CMPE 202', ['Mon'], 600, 675, 'Prof A')]
  const classmate = [sec('CMPE-202-01', 'CMPE 202', ['Mon'], 600, 675, 'Prof A')]
  const otherSection = [sec('CMPE-202-03', 'CMPE 202', ['Fri'], 600, 675, 'Prof B')]
  assert.equal(sharedClasses(me, classmate).length, 1)
  assert.equal(sameCourse(me, classmate).length, 0)
  assert.deepEqual(sameCourse(me, otherSection), [{ code: 'CMPE 202', title: 'CMPE 202', instructor: 'Prof B' }])
})

test('ranking: same class beats free time; people with nothing in common are dropped', () => {
  const mine = [sec('x', 'CMPE 202', ['Mon'], 600, 675), sec('y', 'CS 146', ['Mon'], 840, 915)]
  const user = (id) => ({ user_id: id, first_name: id })
  const freeOnly = personView(user('free'), [sec('z', 'ART 12', ['Mon'], 700, 760)], mine)
  const classmate = personView(user('classmate'), [sec('x', 'CMPE 202', ['Mon'], 600, 675)], mine)
  const nobody = personView(user('nobody'), [sec('q', 'KIN 1', ['Fri'], 600, 675)], mine)
  assert.deepEqual(rankPeople([freeOnly, nobody, classmate]).map((p) => p.user_id), ['classmate', 'free'])
  assert.equal(classmate.section_ids, undefined, 'no timetable leaks')
})

test('age from date of birth', () => {
  assert.equal(ageFrom('2000-06-15', new Date('2026-06-14T12:00:00')), 25)
  assert.equal(ageFrom('2000-06-15', new Date('2026-06-15T12:00:00')), 26)
})

test('the trial students are the same on every engine: no randomness inside sorts', async () => {
  const { makeStudents } = await import('./students.mjs')
  const { readFileSync } = await import('node:fs')
  const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url)))
  // Flip the comparator's argument order, as a different engine might.
  const realSort = Array.prototype.sort
  const a = makeStudents(catalog)
  Array.prototype.sort = function (cmp) { return realSort.call(this.reverse(), cmp) }
  try {
    const b = makeStudents(catalog)
    assert.deepEqual(b.map((s) => s.email), a.map((s) => s.email))
    assert.deepEqual(b.map((s) => s.section_ids), a.map((s) => s.section_ids))
  } finally {
    Array.prototype.sort = realSort
  }
})
