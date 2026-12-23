import type { Person } from '../api/types'
import { formatSlot } from '../lib/format'

// The "why you two" part of someone's tag: classes in common and free time.
// Last name is enough on a tag: "ECON 1A (Lang)".
const prof = (name: string) => (name === 'Staff' ? 'other section' : name.split(' ').pop())

export function Together({ person, limit = 2 }: { person: Person; limit?: number }) {
  const { shared_classes, same_course, free } = person
  if (!shared_classes.length && !same_course.length && !free.length) return null
  return (
    <dl className="together">
      {shared_classes.length > 0 && (
        <div>
          <dt>In your class</dt>
          <dd>{shared_classes.map((c) => c.code).join(', ')}</dd>
        </div>
      )}
      {same_course.length > 0 && (
        <div>
          <dt>Same course, other professor</dt>
          <dd>{same_course.map((c) => `${c.code} (${prof(c.instructor)})`).join(', ')}</dd>
        </div>
      )}
      {free.length > 0 && (
        <div>
          <dt>Free together</dt>
          <dd className="slots">
            {free.slice(0, limit).map((s) => (
              <span key={s.day + s.start} className="slot">{formatSlot(s)}</span>
            ))}
            {free.length > limit && <span className="slot more">+{free.length - limit} more</span>}
          </dd>
        </div>
      )}
    </dl>
  )
}
