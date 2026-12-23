export type Building = 'engineering' | 'science'

export interface Profile {
  user_id: string
  first_name: string
  major: string
  hobbies: string[]
  about: string
  building: Building
  hours: [number, number] // [start, end) on a 24h clock
}

export type NewProfile = Omit<Profile, 'user_id'>

export interface Message {
  from: string
  to: string
  text: string
  at: string
}

export interface SwipeResult {
  matched: boolean
  person: Profile | null
}

// Both backends (the in-browser demo and the Express server) implement this.
export interface Api {
  readonly demo: boolean
  me(): Promise<Profile | null>
  signup(profile: NewProfile, login?: { email: string; password: string }): Promise<Profile>
  login(email: string, password: string): Promise<Profile>
  updateMe(profile: NewProfile): Promise<Profile>
  people(): Promise<Profile[]>
  swipe(userId: string, liked: boolean): Promise<SwipeResult>
  matches(): Promise<Profile[]>
  messages(userId: string): Promise<Message[]>
  send(userId: string, text: string): Promise<Message>
  logout(): void
}

export const BUILDINGS: Record<Building, string> = {
  engineering: 'Engineering Building',
  science: 'Science Building',
}
