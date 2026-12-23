import type { Api, Me, Message, Person, Section } from './types'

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
    const t = token()
    const res = await fetch(base.replace(/\/$/, '') + path, {
      method,
      headers: { 'content-type': 'application/json', ...(t && { authorization: `Bearer ${t}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
    return data as T
  }

  const keep = async (p: Promise<{ token: string }>) => {
    localStorage.setItem(TOKEN, (await p).token)
    return call<Me>('GET', '/me')
  }

  return {
    demo: false,
    async me() {
      if (!token()) return null
      try {
        return await call<Me>('GET', '/me')
      } catch {
        return null
      }
    },
    signup: (email, password) => keep(call('POST', '/signup', { email, password })),
    login: (email, password) => keep(call('POST', '/login', { email, password })),
    logout: () => localStorage.removeItem(TOKEN),
    updateMe: (profile) => call<Me>('PUT', '/me', profile),
    classes: () => call<Section[]>('GET', '/classes'),
    people: () => call<Person[]>('GET', '/people'),
    swipe: (userId, liked) => call('POST', '/swipe', { userId, liked }),
    matches: () => call<Person[]>('GET', '/matches'),
    messages: (userId) => call<Message[]>('GET', `/messages/${userId}`),
    send: (userId, text) => call<Message>('POST', `/messages/${userId}`, { text }),
  }
}
