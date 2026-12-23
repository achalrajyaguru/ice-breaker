import { useState } from 'react'
import type { Building, NewProfile } from '../api/types'
import { BUILDINGS } from '../api/types'
import { NameTag } from '../components/NameTag'
import { formatHour } from '../lib/match'

interface Props {
  initial?: NewProfile
  demo: boolean
  submitLabel: string
  onSubmit: (profile: NewProfile, login?: { email: string; password: string }) => Promise<void>
  onLogin?: () => void
}

const HOURS = Array.from({ length: 15 }, (_, i) => i + 8) // 8am to 10pm

export const blankProfile: NewProfile = {
  first_name: '', major: '', hobbies: [], about: '', building: 'engineering', hours: [10, 14],
}

// Onboarding is filling out your own name tag; the tag updates as you type.
export function WriteTag({ initial = blankProfile, demo, submitLabel, onSubmit, onLogin }: Props) {
  const [p, setP] = useState<NewProfile>(initial)
  const [hobbyText, setHobbyText] = useState(initial.hobbies.join(', '))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (patch: Partial<NewProfile>) => setP((prev) => ({ ...prev, ...patch }))
  const setHobbies = (text: string) => {
    setHobbyText(text)
    update({ hobbies: text.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean).slice(0, 8) })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!p.first_name.trim()) return setError('Write your first name on the tag first.')
    if (p.hours[0] >= p.hours[1]) return setError('Your end time has to be after your start time.')
    setBusy(true)
    setError('')
    try {
      await onSubmit({ ...p, first_name: p.first_name.trim() }, demo ? undefined : { email, password })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="write" onSubmit={submit} noValidate>
      <NameTag person={p}>
        <label className="sr-only" htmlFor="first_name">First name</label>
        <input
          id="first_name"
          className="marker name-input"
          value={p.first_name}
          onChange={(e) => update({ first_name: e.target.value.slice(0, 20) })}
          placeholder="your name"
          autoComplete="given-name"
          autoFocus={!initial.first_name}
        />
      </NameTag>

      <fieldset className="field">
        <legend>Where are you on campus?</legend>
        <div className="chips">
          {(Object.keys(BUILDINGS) as Building[]).map((b) => (
            <label key={b} className={`chip${p.building === b ? ' on' : ''}`}>
              <input type="radio" name="building" checked={p.building === b} onChange={() => update({ building: b })} />
              {BUILDINGS[b]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="field hours">
        <legend>When?</legend>
        <label>
          <span className="sr-only">From</span>
          <select value={p.hours[0]} onChange={(e) => update({ hours: [Number(e.target.value), p.hours[1]] })}>
            {HOURS.slice(0, -1).map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
          </select>
        </label>
        <span aria-hidden="true">to</span>
        <label>
          <span className="sr-only">Until</span>
          <select value={p.hours[1]} onChange={(e) => update({ hours: [p.hours[0], Number(e.target.value)] })}>
            {HOURS.slice(1).map((h) => <option key={h} value={h}>{formatHour(h)}</option>)}
          </select>
        </label>
      </fieldset>

      <label className="field">
        <span>Major</span>
        <input value={p.major} onChange={(e) => update({ major: e.target.value })} placeholder="e.g. Software Engineering" />
      </label>
      <label className="field">
        <span>Things you're into, separated by commas</span>
        <input value={hobbyText} onChange={(e) => setHobbies(e.target.value)} placeholder="climbing, coffee, board games" />
      </label>
      <label className="field">
        <span>One line about you</span>
        <input value={p.about} maxLength={140} onChange={(e) => update({ about: e.target.value })} placeholder="Where people can find you" />
      </label>

      {!demo && (
        <>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label className="field">
            <span>Password (8+ characters)</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      <button className="pill pill-dark wide" disabled={busy}>{busy ? 'One sec…' : submitLabel}</button>
      {onLogin && (
        <button type="button" className="link" onClick={onLogin}>I already have a tag: log in</button>
      )}
    </form>
  )
}
