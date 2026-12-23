import type { ReactNode } from 'react'
import type { Profile } from '../api/types'
import { BUILDINGS } from '../api/types'
import { formatHours } from '../lib/match'

interface Props {
  person: Pick<Profile, 'first_name' | 'major' | 'hobbies' | 'building' | 'hours' | 'about'>
  shared?: string[] // hobbies to circle in red marker
  size?: 'full' | 'small'
  children?: ReactNode // replaces the name line, e.g. with an input
}

// The red "HELLO my name is" sticker every profile is drawn as.
export function NameTag({ person, shared = [], size = 'full', children }: Props) {
  const isShared = (h: string) => shared.some((s) => s.toLowerCase() === h.toLowerCase())
  return (
    <article className={`tag tag-${size}`} aria-label={`${person.first_name || 'Your'} name tag`}>
      <header className="tag-head">
        <span className="tag-hello">HELLO</span>
        <span className="tag-sub">my name is</span>
      </header>
      <div className="tag-name">{children ?? <span className="marker">{person.first_name}</span>}</div>
      {size === 'full' && (
        <div className="tag-notes marker">
          {person.major && <p>{person.major}</p>}
          {person.hobbies.length > 0 && (
            <p>
              {person.hobbies.map((h, i) => (
                <span key={h}>
                  {i > 0 && ' · '}
                  <span className={isShared(h) ? 'circled' : undefined}>{h}</span>
                </span>
              ))}
            </p>
          )}
          <p>
            {BUILDINGS[person.building].replace(' Building', '')}, {formatHours(person.hours)}
          </p>
        </div>
      )}
      {size === 'full' && person.about && <p className="tag-about">{person.about}</p>}
      <footer className="tag-foot" />
    </article>
  )
}
