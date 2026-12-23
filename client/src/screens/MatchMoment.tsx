import type { Profile } from '../api/types'
import { NameTag } from '../components/NameTag'
import { sharedHobbies } from '../lib/match'

// Two tags stuck side by side: both of you said hi.
export function MatchMoment({ me, person, onChat, onKeepGoing }: { me: Profile; person: Profile; onChat: () => void; onKeepGoing: () => void }) {
  const shared = sharedHobbies(me, person)
  return (
    <div className="moment" role="dialog" aria-modal="true" aria-labelledby="moment-title">
      <div className="pair" aria-hidden="true">
        <div className="pair-a"><NameTag person={me} size="small" /></div>
        <div className="pair-b"><NameTag person={person} size="small" /></div>
      </div>
      <h2 id="moment-title" className="marker moment-title">You both said hi</h2>
      <p className="moment-sub">
        {shared.length ? `You're both into ${shared.join(' and ')}.` : `You're both in the ${person.building} building around the same time.`}
      </p>
      <button className="pill pill-dark wide" onClick={onChat} autoFocus>Send {person.first_name} a message</button>
      <button className="link" onClick={onKeepGoing}>Keep meeting people</button>
    </div>
  )
}
