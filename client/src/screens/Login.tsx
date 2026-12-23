import { useState } from 'react'

export function Login({ onLogin, onBack }: { onLogin: (email: string, password: string) => Promise<void>; onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  return (
    <form
      className="write"
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          await onLogin(email, password)
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not log in')
        }
      }}
    >
      <h1 className="screen-title">Welcome back</h1>
      <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      <label className="field"><span>Password</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="pill pill-dark wide">Log in</button>
      <button type="button" className="link" onClick={onBack}>Make a new tag instead</button>
    </form>
  )
}
