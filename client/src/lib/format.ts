import { formatSlot, formatTime } from '../../../shared/schedule.mjs'
import type { Section } from '../api/types'

export { formatSlot, formatTime }

export const sectionTime = (s: Section) => `${s.days.join('/')} ${formatTime(s.start)}–${formatTime(s.end)}`

export const nameWithAge = (name: string, age: number | null | undefined) => (age ? `${name}, ${age}` : name)
