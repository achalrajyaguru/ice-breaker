import { useEffect, useRef, useState } from 'react'
import type { Person } from '../api/types'
import { NameTag } from './NameTag'
import { Together } from './Together'

interface Props {
  people: Person[]
  onSwipe: (person: Person, liked: boolean) => void
}

const THRESHOLD = 110 // px of drag that counts as a decision
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// One tag on top, two peeking underneath. Drag it, use the buttons, or press
// the arrow keys: all three do the same thing.
export function SwipeDeck({ people, onSwipe }: Props) {
  const [dx, setDx] = useState(0)
  const [leaving, setLeaving] = useState<null | 'left' | 'right'>(null)
  const start = useRef<number | null>(null)
  const top = people[0]

  const decide = (liked: boolean) => {
    if (!top || leaving) return
    if (reducedMotion()) return onSwipe(top, liked)
    setLeaving(liked ? 'right' : 'left')
    window.setTimeout(() => {
      setLeaving(null)
      setDx(0)
      onSwipe(top, liked)
    }, 260)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowLeft') decide(false)
      if (e.key === 'ArrowRight') decide(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!top) return null

  const onPointerDown = (e: React.PointerEvent) => {
    if (leaving) return
    start.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (start.current !== null) setDx(e.clientX - start.current)
  }
  const onPointerUp = () => {
    if (start.current === null) return
    start.current = null
    if (Math.abs(dx) > THRESHOLD) decide(dx > 0)
    else setDx(0)
  }

  const x = leaving === 'right' ? 600 : leaving === 'left' ? -600 : dx
  const hint = dx > 40 ? 'hi' : dx < -40 ? 'pass' : null

  return (
    <div className="deck">
      <div className="stack" aria-live="polite">
        {people.slice(1, 3).map((p, i) => (
          <div key={p.user_id} className={`peek peek-${i + 1}`} aria-hidden="true">
            <NameTag name={p.first_name} age={p.age} major={p.major} interests={p.interests} />
          </div>
        ))}
        <div
          key={top.user_id}
          className={`top${start.current === null ? ' settle' : ''}`}
          style={{ transform: `translateX(${x}px) rotate(${x / 18}deg)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <NameTag name={top.first_name} age={top.age} major={top.major} interests={top.interests} circled={top.shared_interests} about={top.about}>
            <Together person={top} />
          </NameTag>
          {hint && <span className={`stamp stamp-${hint}`}>{hint === 'hi' ? 'say hi' : 'pass'}</span>}
        </div>
      </div>
      <div className="actions">
        <button type="button" className="pill pill-light" onClick={() => decide(false)}>
          Pass
        </button>
        <button type="button" className="pill pill-dark" onClick={() => decide(true)}>
          Say hi
        </button>
      </div>
      <p className="keys">or drag the tag, or use ← →</p>
    </div>
  )
}
