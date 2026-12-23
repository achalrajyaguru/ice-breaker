import { useMemo, useState } from 'react'
import type { Section } from '../api/types'
import { sectionTime } from '../lib/format'

const clash = (a: Section, b: Section) => a.days.some((d) => b.days.includes(d)) && a.start < b.end && b.start < a.end

// Your classes this term, with a search over the schedule to add more.
export function ClassPicker({ catalog, selected, onChange }: { catalog: Section[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState('')
  const chosen = selected.map((id) => catalog.find((s) => s.id === id)).filter((s): s is Section => Boolean(s))

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return catalog
      .filter((s) => words.every((w) => `${s.code} ${s.title} ${s.instructor}`.toLowerCase().includes(w)))
      .slice(0, 8)
  }, [q, catalog])

  return (
    <div className="picker">
      {chosen.length > 0 ? (
        <ul className="class-list">
          {chosen.map((s) => (
            <li key={s.id} className="class-row">
              <div>
                <p className="class-code">{s.code} <span>· Sec {s.section}</span></p>
                <p className="class-title">{s.title}</p>
                <p className="class-meta">{sectionTime(s)} · {s.room} · {s.instructor}</p>
              </div>
              <button type="button" className="icon-btn" aria-label={`Remove ${s.code}`} onClick={() => onChange(selected.filter((id) => id !== s.id))}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="picker-empty">No classes yet. Search for one below.</p>
      )}

      <label className="field">
        <span>Add a class</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Course, title or professor, e.g. CS 146" />
      </label>
      {results.length > 0 && (
        <ul className="results" aria-label="Matching sections">
          {results.map((s) => {
            const taken = chosen.some((c) => c.code === s.code)
            const conflict = chosen.find((c) => clash(c, s))
            const why = taken ? 'Already taking this course' : conflict ? `Clashes with ${conflict.code}` : ''
            return (
              <li key={s.id}>
                <button
                  type="button"
                  className="result"
                  disabled={Boolean(why)}
                  onClick={() => {
                    onChange([...selected, s.id])
                    setQ('')
                  }}
                >
                  <span className="class-code">{s.code} <span>· Sec {s.section}</span></span>
                  <span className="class-meta">{sectionTime(s)} · {s.instructor}</span>
                  {why && <span className="result-why">{why}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
