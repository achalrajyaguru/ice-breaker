import type { Api, Me, Message, Person, ProfileInput, Section } from './types'
import catalog from '../../../shared/catalog.json'
import { makeStudents, UNCLAIMED } from '../../../shared/students.mjs'
import { ageFrom, formatSlot, personView, rankPeople } from '../../../shared/schedule.mjs'

// The whole app running in the browser, so the Pages demo needs no server.
// The 100 trial students come from the same seeded generator the local
// database uses; accounts you create live in localStorage.
const KEY = 'icebreaker-demo-v2'

export const SECTIONS = catalog.sections as Section[]
export const TERM = catalog.term
const byId = new Map(SECTIONS.map((s) => [s.id, s]))
const sectionsOf = (ids: string[]) => ids.map((id) => byId.get(id)).filter((s): s is Section => Boolean(s))

export const STUDENTS = makeStudents(catalog as { sections: Section[] })
const WITH_ACCOUNTS = STUDENTS.slice(0, -UNCLAIMED)
/** Roster emails with no account yet, offered as "try signing up as…". */
export const SAMPLE_EMAILS = STUDENTS.slice(-UNCLAIMED).map((s) => s.email)

interface Account {
  user_id: string
  email: string
  password_hash: string
  profile: Omit<Me, 'user_id' | 'email' | 'age' | 'classes'> & { section_ids: string[] }
}

interface State {
  accounts: Record<string, Account> // by email
  session: string | null
  swipes: Record<string, Record<string, boolean>> // visitor id -> other id -> liked
  messages: Message[]
}

const empty = (): State => ({ accounts: {}, session: null, swipes: {}, messages: [] })

function load(): State {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return empty()
  }
}

// shortcut: unsalted-ish SHA-256 is fine for a browser-only demo; the real server uses bcrypt.
async function hash(email: string, password: string) {
  const bytes = new TextEncoder().encode(`icebreaker:${email}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function createDemoApi({ replyDelay = 1500 } = {}): Api {
  let state = load()
  const save = (next: State) => {
    state = next
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // Storage blocked: the demo still works for this visit.
    }
  }

  const account = () => {
    const a = state.session ? state.accounts[state.session] : null
    if (!a) throw new Error('Please log in again')
    return a
  }
  const toMe = (a: Account): Me => ({
    ...a.profile,
    user_id: a.user_id,
    email: a.email,
    age: a.profile.dob ? ageFrom(a.profile.dob) : null,
    classes: sectionsOf(a.profile.section_ids),
  })
  const view = (a: Account, student: (typeof STUDENTS)[number]): Person =>
    personView(student, sectionsOf(student.section_ids), sectionsOf(a.profile.section_ids), a.profile.interests) as Person
  const swiped = (a: Account) => state.swipes[a.user_id] || {}
  const isMatch = (a: Account, id: string) => swiped(a)[id] === true && WITH_ACCOUNTS.some((s) => s.user_id === id && s.likes_you)

  return {
    demo: true,
    async me() {
      return state.session && state.accounts[state.session] ? toMe(state.accounts[state.session]) : null
    },
    async signup(rawEmail, password) {
      const email = rawEmail.trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email')
      if (password.length < 8) throw new Error('Use at least 8 characters for the password')
      if (state.accounts[email] || WITH_ACCOUNTS.some((s) => s.email === email)) throw new Error('That email already has an account')
      // Same as the server: if you're on the roster, your classes are already known.
      const enrolled = STUDENTS.find((s) => s.email === email)
      const a: Account = {
        user_id: `you-${Date.now().toString(36)}`,
        email,
        password_hash: await hash(email, password),
        profile: {
          first_name: enrolled?.first_name || '',
          dob: enrolled?.dob || '',
          major: enrolled?.major || '',
          interests: [],
          about: '',
          section_ids: enrolled?.section_ids || [],
          from_roster: Boolean(enrolled),
          onboarded: false,
        },
      }
      save({ ...state, accounts: { ...state.accounts, [email]: a }, session: email })
      return toMe(a)
    },
    async login(rawEmail, password) {
      const email = rawEmail.trim().toLowerCase()
      const a = state.accounts[email]
      // Same message for an unknown email and a wrong password.
      if (!a || a.password_hash !== (await hash(email, password))) {
        throw new Error(WITH_ACCOUNTS.some((s) => s.email === email)
          ? 'Sample students can\'t log in to the demo. Create your own account instead.'
          : 'Wrong email or password')
      }
      save({ ...state, session: email })
      return toMe(a)
    },
    logout() {
      save({ ...state, session: null })
    },
    async updateMe(input: ProfileInput) {
      const a = account()
      if (!input.first_name.trim()) throw new Error('First name is required')
      const age = ageFrom(input.dob)
      if (age === null || age < 16 || age > 100) throw new Error('Enter a real date of birth')
      if (!input.section_ids.length) throw new Error('Add at least one class')
      const next: Account = { ...a, profile: { ...a.profile, ...input, first_name: input.first_name.trim(), onboarded: true } }
      save({ ...state, accounts: { ...state.accounts, [a.email]: next } })
      return toMe(next)
    },
    async classes() {
      return SECTIONS
    },
    async people() {
      const a = account()
      const seen = swiped(a)
      return rankPeople(WITH_ACCOUNTS.filter((s) => !(s.user_id in seen)).map((s) => view(a, s))).slice(0, 50) as Person[]
    },
    async swipe(userId, liked) {
      const a = account()
      save({ ...state, swipes: { ...state.swipes, [a.user_id]: { ...swiped(a), [userId]: liked } } })
      const student = WITH_ACCOUNTS.find((s) => s.user_id === userId)
      const matched = Boolean(liked && student?.likes_you)
      return { matched, person: matched && student ? view(a, student) : null }
    },
    async matches() {
      const a = account()
      return WITH_ACCOUNTS.filter((s) => isMatch(a, s.user_id)).map((s) => view(a, s))
    },
    async messages(userId) {
      const a = account()
      return state.messages.filter((m) => (m.from === a.user_id && m.to === userId) || (m.from === userId && m.to === a.user_id))
    },
    async send(userId, text) {
      const a = account()
      if (!isMatch(a, userId)) throw new Error('You can only chat with matches')
      const mine: Message = { from: a.user_id, to: userId, text, at: new Date().toISOString() }
      const answered = state.messages.some((m) => m.from === userId && m.to === a.user_id)
      save({ ...state, messages: [...state.messages, mine] })
      // Each sample student answers once, suggesting your first free slot together.
      const student = WITH_ACCOUNTS.find((s) => s.user_id === userId)
      if (student && !answered) {
        const slot = view(a, student).free[0]
        const text = student.reply.replace('{slot}', slot ? formatSlot(slot) : 'after class')
        wait(replyDelay).then(() => {
          const reply: Message = { from: userId, to: a.user_id, text, at: new Date().toISOString() }
          save({ ...state, messages: [...state.messages, reply] })
          window.dispatchEvent(new CustomEvent('icebreaker:message', { detail: reply }))
        })
      }
      return mine
    },
  }
}
