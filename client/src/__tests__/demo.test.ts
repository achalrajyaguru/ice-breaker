import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoApi, SAMPLE_EMAILS, STUDENTS } from '../api/demo'

const PASSWORD = 'letmein123'

async function onboarded(api = createDemoApi({ replyDelay: 0 }), email = SAMPLE_EMAILS[0]) {
  const me = await api.signup(email, PASSWORD)
  await api.updateMe({ first_name: me.first_name, dob: me.dob, major: me.major, interests: ['coffee'], about: '', section_ids: me.classes.map((c) => c.id) })
  return api
}

describe('demo backend', () => {
  beforeEach(() => localStorage.clear())

  it('fills in classes for roster emails and starts empty for others', async () => {
    const api = createDemoApi()
    const rostered = await api.signup(SAMPLE_EMAILS[0], PASSWORD)
    expect(rostered.from_roster).toBe(true)
    expect(rostered.classes.length).toBeGreaterThanOrEqual(3)
    expect(rostered.onboarded).toBe(false)
    api.logout()
    const fresh = await api.signup('someone.new@sjsu.edu', PASSWORD)
    expect(fresh.from_roster).toBe(false)
    expect(fresh.classes).toEqual([])
  })

  it('logs out and back in, and rejects a wrong password', async () => {
    const api = await onboarded()
    api.logout()
    expect(await api.me()).toBeNull()
    await expect(api.login(SAMPLE_EMAILS[0], 'wrong-password')).rejects.toThrow('Wrong email or password')
    const me = await api.login(SAMPLE_EMAILS[0], PASSWORD)
    expect(me.onboarded).toBe(true)
    // A fresh page load keeps you signed in.
    expect((await createDemoApi().me())?.email).toBe(SAMPLE_EMAILS[0])
  })

  it('only shows people you overlap with, without their timetable, best first', async () => {
    const api = await onboarded()
    const people = await api.people()
    expect(people.length).toBeGreaterThan(10)
    for (const p of people) {
      expect(p.free.length + p.shared_classes.length + p.same_course.length).toBeGreaterThan(0)
      expect(p).not.toHaveProperty('section_ids')
      expect(p).not.toHaveProperty('email')
      expect(p).not.toHaveProperty('likes_you')
    }
  })

  it('matches only when they already said hi, and chat is locked until then', async () => {
    const api = await onboarded()
    const people = await api.people()
    const fan = people.find((p) => STUDENTS.find((s) => s.user_id === p.user_id)?.likes_you)!
    const shy = people.find((p) => !STUDENTS.find((s) => s.user_id === p.user_id)?.likes_you)!

    expect((await api.swipe(shy.user_id, true)).matched).toBe(false)
    await expect(api.send(shy.user_id, 'hi')).rejects.toThrow()
    expect((await api.swipe(fan.user_id, true)).matched).toBe(true)
    expect((await api.matches()).map((m) => m.user_id)).toEqual([fan.user_id])

    await api.send(fan.user_id, 'hey!')
    await new Promise((r) => setTimeout(r, 10))
    const thread = await api.messages(fan.user_id)
    expect(thread).toHaveLength(2)
    expect(thread[1].from).toBe(fan.user_id)
    expect(thread[1].text).not.toContain('{slot}')

    const ids = (await api.people()).map((p) => p.user_id)
    expect(ids).not.toContain(fan.user_id)
    expect(ids).not.toContain(shy.user_id)
  })

  it('validates the profile like the server does', async () => {
    const api = createDemoApi()
    await api.signup('x@sjsu.edu', PASSWORD)
    const base = { first_name: 'X', dob: '2002-01-01', major: '', interests: [], about: '', section_ids: [] as string[] }
    await expect(api.updateMe(base)).rejects.toThrow('Add at least one class')
    await expect(api.updateMe({ ...base, section_ids: ['CS-146-02'], dob: '2020-01-01' })).rejects.toThrow('date of birth')
  })
})
