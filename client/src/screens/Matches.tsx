import type { Person } from '../api/types'
import { NameTag } from '../components/NameTag'
import { formatSlot } from '../lib/format'

export function Matches({ matches, onOpen }: { matches: Person[]; onOpen: (p: Person) => void }) {
  if (!matches.length) {
    return (
      <div className="empty">
        <p className="marker empty-title">No matches yet</p>
        <p>When someone you said hi to says hi back, their tag sticks here.</p>
      </div>
    )
  }
  return (
    <section>
      <h1 className="screen-title">Your people</h1>
      <ul className="board">
        {matches.map((m) => (
          <li key={m.user_id}>
            <button className="board-item" onClick={() => onOpen(m)} aria-label={`Chat with ${m.first_name}`}>
              <NameTag name={m.first_name} size="small" />
              <span className="board-note">{m.free[0] ? `Free ${formatSlot(m.free[0])}` : m.shared_classes[0]?.code || m.same_course[0]?.code || ''}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
