import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoApi } from '../api/demo'
import { SEED } from '../api/seed'

const me = { first_name: 'Achal', major: 'Software Engineering', hobbies: ['coffee'], about: '', building: 'engineering' as const, hours: [10, 14] as [number, number] }

describe('demo backend', () => {
  beforeEach(() => localStorage.clear())

  it('only shows people in your building with overlapping hours', async () => {
    const api = createDemoApi()
    await api.signup(me)
    const people = await api.people()
    expect(people.length).toBeGreaterThan(3)
    for (const p of people) {
      expect(p.building).toBe('engineering')
      expect(Math.min(p.hours[1], 14) - Math.max(p.hours[0], 10)).toBeGreaterThan(0)
      expect(p).not.toHaveProperty('likesYou')
    }
  })

  it('matches only when they already said hi, and chat is locked until then', async () => {
    const api = createDemoApi({ replyDelay: 0 })
    await api.signup(me)
    const fan = SEED.find((s) => s.likesYou && s.building === 'engineering')!
    const shy = SEED.find((s) => !s.likesYou && s.building === 'engineering')!

    expect((await api.swipe(shy.user_id, true)).matched).toBe(false)
    await expect(api.send(shy.user_id, 'hi')).rejects.toThrow()
    expect((await api.swipe(fan.user_id, true)).matched).toBe(true)
    expect((await api.matches()).map((m) => m.user_id)).toEqual([fan.user_id])

    await api.send(fan.user_id, 'hey!')
    await new Promise((r) => setTimeout(r, 10))
    const thread = await api.messages(fan.user_id)
    expect(thread.map((m) => m.from)).toEqual(['you', fan.user_id])

    // Swiped people leave the stack; passing never matches.
    const ids = (await api.people()).map((p) => p.user_id)
    expect(ids).not.toContain(fan.user_id)
    expect(ids).not.toContain(shy.user_id)
  })

  it('remembers you across reloads and can start over', async () => {
    await createDemoApi().signup(me)
    expect((await createDemoApi().me())?.first_name).toBe('Achal')
    const api = createDemoApi()
    api.logout()
    expect(await api.me()).toBeNull()
  })
})
