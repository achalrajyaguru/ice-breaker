import type { Profile } from '../api/types'
import { NameTag } from '../components/NameTag'

export function Matches({ matches, onOpen }: { matches: Profile[]; onOpen: (p: Profile) => void }) {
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
              <NameTag person={m} size="small" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
