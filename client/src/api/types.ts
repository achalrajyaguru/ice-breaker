export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri'

export interface Section {
  id: string
  code: string
  section: string
  title: string
  instructor: string
  building: string
  room: string
  days: Day[]
  start: number // minutes after midnight
  end: number
}

export interface Slot {
  day: Day
  start: number
  end: number
}

// You, as you see yourself.
export interface Me {
  user_id: string
  email: string
  first_name: string
  dob: string
  age: number | null
  major: string
  interests: string[]
  about: string
  from_roster: boolean
  onboarded: boolean
  classes: Section[]
}

// Someone else. Their timetable never reaches you, only how it lines up with yours.
export interface Person {
  user_id: string
  first_name: string
  age: number | null
  major: string
  interests: string[]
  about: string
  free: Slot[]
  shared_classes: { code: string; title: string }[]
  same_course: { code: string; title: string; instructor: string }[]
  shared_interests: string[]
}

export interface ProfileInput {
  first_name: string
  dob: string
  major: string
  interests: string[]
  about: string
  section_ids: string[]
}

export interface Message {
  from: string
  to: string
  text: string
  at: string
}

export interface Api {
  readonly demo: boolean
  me(): Promise<Me | null>
  signup(email: string, password: string): Promise<Me>
  login(email: string, password: string): Promise<Me>
  logout(): void
  updateMe(profile: ProfileInput): Promise<Me>
  classes(): Promise<Section[]>
  people(): Promise<Person[]>
  swipe(userId: string, liked: boolean): Promise<{ matched: boolean; person: Person | null }>
  matches(): Promise<Person[]>
  messages(userId: string): Promise<Message[]>
  send(userId: string, text: string): Promise<Message>
}
