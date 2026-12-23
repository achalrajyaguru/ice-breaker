import { describe, expect, it } from 'vitest'
import { formatHours, overlap, rank, sharedHobbies } from '../lib/match'
import type { Profile } from '../api/types'

const person = (user_id: string, hobbies: string[], major = '', hours: [number, number] = [10, 14]): Profile => ({
  user_id, first_name: user_id, major, hobbies, about: '', building: 'engineering', hours,
})

describe('matching', () => {
  const me = person('me', ['climbing', 'Coffee'], 'Software Engineering')

  it('counts overlapping hours', () => {
    expect(overlap([9, 15], [10, 14])).toBe(4)
    expect(overlap([9, 12], [12, 16])).toBe(0)
  })

  it('finds shared hobbies regardless of case', () => {
    expect(sharedHobbies(me, person('a', ['coffee', 'chess']))).toEqual(['coffee'])
  })

  it('ranks shared hobbies over major over hours, keeping ties stable', () => {
    const order = rank(me, [
      person('none', ['chess']),
      person('major', ['chess'], 'software engineering'),
      person('two', ['climbing', 'coffee']),
      person('one', ['coffee']),
      person('none2', ['golf']),
    ]).map((p) => p.user_id)
    expect(order).toEqual(['two', 'one', 'major', 'none', 'none2'])
  })

  it('formats hours for people', () => {
    expect(formatHours([9, 13])).toBe('9am–1pm')
    expect(formatHours([12, 18])).toBe('12pm–6pm')
  })
})
