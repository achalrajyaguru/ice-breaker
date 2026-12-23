import { useEffect, useRef, useState } from 'react'
import type { Message, Profile } from '../api/types'
import { api } from '../api'
import { formatHours } from '../lib/match'

export function Chat({ me, person, onBack }: { me: Profile; person: Profile; onBack: () => void }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const refresh = () => api.messages(person.user_id).then(setMessages).catch(() => {})
    refresh()
    // Demo replies arrive as an event; the real server is polled every few seconds.
    window.addEventListener('icebreaker:message', refresh)
    const timer = api.demo ? undefined : window.setInterval(refresh, 4000)
    return () => {
      window.removeEventListener('icebreaker:message', refresh)
      window.clearInterval(timer)
    }
  }, [person.user_id])

  // Block body on purpose: newer browsers return a Promise from scrollIntoView,
  // and React would try to call whatever an effect returns as its cleanup.
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [messages.length])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    setText('')
    try {
      const m = await api.send(person.user_id, t)
      setMessages((prev) => [...prev, m])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send')
    }
  }

  return (
    <section className="chat">
      <header className="chat-head">
        <button className="link back" onClick={onBack} aria-label="Back to your people">←</button>
        <div>
          <p className="marker chat-name">{person.first_name}</p>
          <p className="chat-meta">{person.major} · {formatHours(person.hours)}</p>
        </div>
      </header>
      <div className="thread" aria-live="polite">
        {messages.length === 0 && <p className="thread-hint">Say where you are. Ice breakers work best in person.</p>}
        {messages.map((m, i) => (
          <p key={i} className={`bubble ${m.from === me.user_id ? 'mine' : 'theirs'}`}>{m.text}</p>
        ))}
        <div ref={end} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="composer" onSubmit={send}>
        <label className="sr-only" htmlFor="msg">Message</label>
        <input id="msg" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${person.first_name}`} autoComplete="off" />
        <button className="pill pill-dark" disabled={!text.trim()}>Send</button>
      </form>
    </section>
  )
}
