import { useState } from 'react'
import type { Me, ProfileInput, Section } from '../api/types'
import { NameTag } from '../components/NameTag'
import { ClassPicker } from '../components/ClassPicker'
import { WeekView } from '../components/WeekView'
import { ageFrom } from '../../../shared/schedule.mjs'

interface Props {
  me: Me
  catalog: Section[]
  term: string
  submitLabel: string
  onSave: (profile: ProfileInput) => Promise<void>
}

// Onboarding and "Your tag" are the same screen: your sticker, then your week.
export function Profile({ me, catalog, term, submitLabel, onSave }: Props) {
  const [p, setP] = useState<ProfileInput>({
    first_name: me.first_name, dob: me.dob, major: me.major, interests: me.interests, about: me.about,
    section_ids: me.classes.map((c) => c.id),
  })
  const [interestText, setInterestText] = useState(me.interests.join(', '))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (patch: Partial<ProfileInput>) => setP((prev) => ({ ...prev, ...patch }))
  const classes = p.section_ids.map((id) => catalog.find((s) => s.id === id)).filter((s): s is Section => Boolean(s))
  const age = p.dob ? ageFrom(p.dob) : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSave(p)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="profile" onSubmit={submit} noValidate>
      {!me.onboarded && (
        <p className="banner">
          {me.from_roster
            ? `Found you on the ${term} roster: ${me.classes.length} classes are already filled in. Check your tag and you're set.`
            : `That email isn't on the ${term} roster, so add the classes you're taking below.`}
        </p>
      )}

      <div className="profile-grid">
        <div className="profile-col">
          <NameTag name={p.first_name} age={age} major={p.major} interests={p.interests} about={p.about}
            nameSlot={
              <>
                <label className="sr-only" htmlFor="first_name">First name</label>
                <input id="first_name" className="marker name-input" value={p.first_name} placeholder="your name" autoComplete="given-name"
                  onChange={(e) => update({ first_name: e.target.value.slice(0, 20) })} />
              </>
            }
          />
          <div className="row-2">
            <label className="field">
              <span>Date of birth</span>
              <input type="date" value={p.dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => update({ dob: e.target.value })} />
            </label>
            <label className="field">
              <span>Major</span>
              <input value={p.major} onChange={(e) => update({ major: e.target.value })} placeholder="Software Engineering" />
            </label>
          </div>
          <label className="field">
            <span>What you're into, separated by commas</span>
            <input value={interestText} placeholder="climbing, coffee, board games"
              onChange={(e) => {
                setInterestText(e.target.value)
                update({ interests: e.target.value.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean).slice(0, 8) })
              }} />
          </label>
          <label className="field">
            <span>Where people can find you</span>
            <input value={p.about} maxLength={140} onChange={(e) => update({ about: e.target.value })} placeholder="Usually at the library between classes" />
          </label>
        </div>

        <div className="profile-col">
          <h2 className="section-title">Your classes <span>{term}</span></h2>
          <WeekView classes={classes} label="Your week" />
          <ClassPicker catalog={catalog} selected={p.section_ids} onChange={(ids) => update({ section_ids: ids })} />
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="pill pill-dark wide sticky-cta" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  )
}
