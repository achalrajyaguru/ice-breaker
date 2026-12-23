import type { ReactNode } from 'react'

interface Props {
  name: string
  age?: number | null
  major?: string
  interests?: string[]
  circled?: string[] // interests to circle in red marker
  about?: string
  size?: 'full' | 'small'
  nameSlot?: ReactNode // replaces the name, e.g. with an input
  children?: ReactNode // extra notes under the scrawl, e.g. free time together
}

// The red "HELLO my name is" sticker every student is drawn as.
export function NameTag({ name, age, major, interests = [], circled = [], about, size = 'full', nameSlot, children }: Props) {
  const isCircled = (h: string) => circled.some((c) => c.toLowerCase() === h.toLowerCase())
  return (
    <article className={`tag tag-${size}`} aria-label={`${name || 'Your'} name tag`}>
      <header className="tag-head">
        <span className="tag-hello">HELLO</span>
        <span className="tag-sub">my name is</span>
      </header>
      <div className="tag-name">
        {nameSlot ?? <span className="marker">{name}</span>}
        {size === 'full' && age ? <span className="tag-age">{age}</span> : null}
      </div>
      {size === 'full' && (
        <div className="tag-body">
          {(major || interests.length > 0) && (
            <div className="tag-notes marker">
              {major && <p>{major}</p>}
              {interests.length > 0 && (
                <p>
                  {interests.map((h, i) => (
                    <span key={h}>
                      {i > 0 && ' · '}
                      <span className={isCircled(h) ? 'circled' : undefined}>{h}</span>
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
          {children}
          {about && <p className="tag-about">{about}</p>}
        </div>
      )}
      <footer className="tag-foot" />
    </article>
  )
}
