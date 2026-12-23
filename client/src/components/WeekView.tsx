import type { Day, Section, Slot } from '../api/types'
import { formatTime } from '../lib/format'

const DAYS: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

// A Mon–Fri timetable: your classes in ink, free time with someone in red.
export function WeekView({ classes, free = [], label }: { classes: Section[]; free?: Slot[]; label: string }) {
  const times = [...classes.flatMap((c) => [c.start, c.end]), ...free.flatMap((f) => [f.start, f.end])]
  const from = Math.floor((times.length ? Math.min(...times, 9 * 60) : 9 * 60) / 60) * 60
  const to = Math.ceil((times.length ? Math.max(...times, 15 * 60) : 17 * 60) / 60) * 60
  const pos = (start: number, end: number) => ({
    top: `${((start - from) / (to - from)) * 100}%`,
    height: `${((end - start) / (to - from)) * 100}%`,
  })
  const hours: number[] = []
  for (let h = from; h <= to; h += 120) hours.push(h)

  return (
    <figure className="week" aria-label={label}>
      <div className="week-grid">
        <div className="week-hours" aria-hidden="true">
          {hours.map((h) => (
            <span key={h} style={{ top: `${((h - from) / (to - from)) * 100}%` }}>{formatTime(h)}</span>
          ))}
        </div>
        {DAYS.map((day) => (
          <div key={day} className="week-day">
            <span className="week-label">{day}</span>
            <div className="week-col">
              {free.filter((f) => f.day === day).map((f) => (
                <span key={'f' + f.start} className="week-free" style={pos(f.start, f.end)} title={`Free together ${formatTime(f.start)}–${formatTime(f.end)}`} />
              ))}
              {classes.filter((c) => c.days.includes(day)).map((c) => (
                <span key={c.id} className="week-class" style={pos(c.start, c.end)} title={`${c.code} ${formatTime(c.start)}–${formatTime(c.end)}`}>
                  {c.code}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      {free.length > 0 && (
        <figcaption className="week-key"><span className="key-class" /> your classes <span className="key-free" /> free together</figcaption>
      )}
    </figure>
  )
}
