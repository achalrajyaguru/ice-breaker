import type { Api, Message, NewProfile, Profile, SwipeResult } from './types'

// Talks to the Express server in /server. Used when VITE_API_URL is set.
const TOKEN = 'icebreaker-token'

export function createHttpApi(base: string): Api {
  const token = () => {
    try {
      return localStorage.getItem(TOKEN)
    } catch {
      return null
    }
  }

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(base.replace(/\/$/, '') + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token() && { authorization: `Bearer ${token()}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
    return data as T
  }

  const keep = async (p: Promise<{ token: string }>) => {
    const { token: t } = await p
    localStorage.setItem(TOKEN, t)
    return call<Profile>('GET', '/me')
  }

  return {
    demo: false,
    async me() {
      if (!token()) return null
      try {
        return await call<Profile>('GET', '/me')
      } catch {
        return null
      }
    },
    signup: (profile: NewProfile, login) => keep(call('POST', '/signup', { ...profile, ...login })),
    login: (email, password) => keep(call('POST', '/login', { email, password })),
    updateMe: (profile) => call('PUT', '/me', profile),
    people: () => call('GET', '/people'),
    swipe: (userId, liked) => call<SwipeResult>('POST', '/swipe', { userId, liked }),
    matches: () => call('GET', '/matches'),
    messages: (userId) => call<Message[]>('GET', `/messages/${userId}`),
    send: (userId, text) => call<Message>('POST', `/messages/${userId}`, { text }),
    logout() {
      localStorage.removeItem(TOKEN)
    },
  }
}
