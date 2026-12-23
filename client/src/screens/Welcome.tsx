import { useState } from 'react'
import { NameTag } from '../components/NameTag'

interface Props {
  demo: boolean
  sampleEmails: string[]
  onSignup: (email: string, password: string) => Promise<void>
  onLogin: (email: string, password: string) => Promise<void>
}

// Logged out: what this is, then create an account or log in.
export function Welcome({ demo, sampleEmails, onSignup, onLogin }: Props) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await (mode === 'signup' ? onSignup : onLogin)(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="welcome">
      <section className="hero">
        <div className="hero-tags" aria-hidden="true">
          <div className="hero-a"><NameTag name="Priya" size="small" /></div>
          <div className="hero-b"><NameTag name="Diego" size="small" /></div>
          <p className="hero-note marker">both free Tue 11:45–1:30</p>
        </div>
        <h1 className="hero-title">Meet people who are on campus when you are.</h1>
        <p className="hero-sub">
          Most of us commute. Ice Breaker lines your class schedule up with other students', so you can hang out before, between or after class, not on an extra trip in.
        </p>
      </section>

      <form className="auth" onSubmit={submit} noValidate>
        <div className="seg" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Create account</button>
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Log in</button>
        </div>
        <label className="field">
          <span>Campus email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@sjsu.edu" required />
        </label>
        <label className="field">
          <span>Password{mode === 'signup' && ' (8+ characters)'}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="pill pill-dark wide" disabled={busy}>{busy ? 'One sec…' : mode === 'signup' ? 'Create account' : 'Log in'}</button>

        {demo && mode === 'signup' && (
          <div className="try">
            <p>These sample students are on the roster but haven't signed up yet. Use one and your classes fill in by themselves:</p>
            <div className="try-list">
              {sampleEmails.slice(0, 3).map((e) => (
                <button key={e} type="button" className="chip-btn" onClick={() => setEmail(e)}>{e}</button>
              ))}
            </div>
            <p>Any other email works too. You'll pick your classes yourself.</p>
          </div>
        )}
      </form>
    </div>
  )
}
