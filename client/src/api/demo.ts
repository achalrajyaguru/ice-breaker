import type { Api, Message, NewProfile, Profile, SwipeResult } from './types'
import { overlap } from '../lib/match'
import { SEED } from './seed'

// The whole app running in the browser with sample students, so the live demo
// needs no server. State lives in localStorage and can be reset.
const KEY = 'icebreaker-demo-v1'

interface State {
  me: Profile | null
  swiped: Record<string, boolean> // userId -> liked
  messages: Message[]
}

const empty = (): State => ({ me: null, swiped: {}, messages: [] })

function load(): State {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return empty()
  }
}

function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Private mode or storage blocked: the demo still works for this visit.
  }
}

const strip = ({ likesYou: _l, reply: _r, ...profile }: (typeof SEED)[number]): Profile => profile

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function createDemoApi({ replyDelay = 1400 } = {}): Api {
  let state = load()
  const set = (next: State) => {
    state = next
    save(state)
  }
  const isMatch = (id: string) => state.swiped[id] === true && SEED.some((s) => s.user_id === id && s.likesYou)
  const requireMe = () => {
    if (!state.me) throw new Error('Write your name tag first')
    return state.me
  }

  return {
    demo: true,
    async me() {
      return state.me
    },
    async signup(profile: NewProfile) {
      const me = { ...profile, user_id: 'you' }
      set({ ...empty(), me })
      return me
    },
    async login() {
      throw new Error('There are no accounts in the demo')
    },
    async updateMe(profile: NewProfile) {
      const me = { ...requireMe(), ...profile }
      set({ ...state, me })
      return me
    },
    async people() {
      const me = requireMe()
      return SEED.filter((s) => s.building === me.building && overlap(s.hours, me.hours) > 0 && !(s.user_id in state.swiped)).map(strip)
    },
    async swipe(userId: string, liked: boolean): Promise<SwipeResult> {
      set({ ...state, swiped: { ...state.swiped, [userId]: liked } })
      const seed = SEED.find((s) => s.user_id === userId)
      const matched = liked && Boolean(seed?.likesYou)
      return { matched, person: matched && seed ? strip(seed) : null }
    },
    async matches() {
      return SEED.filter((s) => isMatch(s.user_id)).map(strip)
    },
    async messages(userId: string) {
      return state.messages.filter((m) => m.from === userId || m.to === userId)
    },
    async send(userId: string, text: string) {
      if (!isMatch(userId)) throw new Error('You can only chat with matches')
      const mine: Message = { from: 'you', to: userId, text, at: new Date().toISOString() }
      set({ ...state, messages: [...state.messages, mine] })
      // Each sample student answers once, after a short pause.
      const seed = SEED.find((s) => s.user_id === userId)
      const answered = state.messages.some((m) => m.from === userId)
      if (seed && !answered) {
        wait(replyDelay).then(() => {
          const reply: Message = { from: userId, to: 'you', text: seed.reply, at: new Date().toISOString() }
          set({ ...state, messages: [...state.messages, reply] })
          window.dispatchEvent(new CustomEvent('icebreaker:message', { detail: reply }))
        })
      }
      return mine
    },
    logout() {
      set(empty())
    },
  }
}
