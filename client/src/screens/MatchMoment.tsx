import type { Me, Person } from '../api/types'
import { NameTag } from '../components/NameTag'
import { formatSlot } from '../lib/format'

// Two tags stuck side by side: both of you said hi.
export function MatchMoment({ me, person, onChat, onKeepGoing }: { me: Me; person: Person; onChat: () => void; onKeepGoing: () => void }) {
  const why = person.free[0]
    ? `You're both free ${formatSlot(person.free[0])}.`
    : person.shared_classes[0]
      ? `You're in the same ${person.shared_classes[0].code} section.`
      : person.same_course[0]
        ? `You're both taking ${person.same_course[0].code}.`
        : ''
  return (
    <div className="moment" role="dialog" aria-modal="true" aria-labelledby="moment-title">
      <div className="pair" aria-hidden="true">
        <div className="pair-a"><NameTag name={me.first_name} size="small" /></div>
        <div className="pair-b"><NameTag name={person.first_name} size="small" /></div>
      </div>
      <h2 id="moment-title" className="marker moment-title">You both said hi</h2>
      {why && <p className="moment-sub">{why}</p>}
      <button className="pill pill-dark wide" onClick={onChat} autoFocus>Message {person.first_name}</button>
      <button className="link" onClick={onKeepGoing}>Keep meeting people</button>
    </div>
  )
}
