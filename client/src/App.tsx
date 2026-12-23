import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import type { NewProfile, Profile } from './api/types'
import { BUILDINGS } from './api/types'
import { rank, formatHours } from './lib/match'
import { SwipeDeck } from './components/SwipeDeck'
import { WriteTag } from './screens/WriteTag'
import { Login } from './screens/Login'
import { MatchMoment } from './screens/MatchMoment'
import { Matches } from './screens/Matches'
import { Chat } from './screens/Chat'

type View = { name: 'meet' } | { name: 'people' } | { name: 'chat'; with: Profile } | { name: 'you' }

export default function App() {
  const [me, setMe] = useState<Profile | null | undefined>(undefined) // undefined = still loading
  const [loggingIn, setLoggingIn] = useState(false)
  const [view, setView] = useState<View>({ name: 'meet' })
  const [people, setPeople] = useState<Profile[]>([])
  const [matches, setMatches] = useState<Profile[]>([])
  const [moment, setMoment] = useState<Profile | null>(null)
  const [error, setError] = useState('')

  const refresh = useCallback(async (who: Profile) => {
    try {
      const [p, m] = await Promise.all([api.people(), api.matches()])
      setPeople(rank(who, p))
      setMatches(m)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load people')
    }
  }, [])

  useEffect(() => {
    api.me().then((m) => {
      setMe(m)
      if (m) refresh(m)
    })
  }, [refresh])

  const start = async (profile: NewProfile, login?: { email: string; password: string }) => {
    const m = await api.signup(profile, login)
    setMe(m)
    setView({ name: 'meet' })
    await refresh(m)
  }

  const swipe = async (person: Profile, liked: boolean) => {
    setPeople((prev) => prev.filter((p) => p.user_id !== person.user_id))
    try {
      const result = await api.swipe(person.user_id, liked)
      if (result.matched && result.person) {
        setMatches((prev) => [...prev, result.person!])
        setMoment(result.person)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that')
    }
  }

  if (me === undefined) return <div className="page" />

  if (!me) {
    return (
      <div className="page">
        <Masthead />
        {loggingIn ? (
          <Login
            onBack={() => setLoggingIn(false)}
            onLogin={async (email, password) => {
              const m = await api.login(email, password)
              setMe(m)
              await refresh(m)
            }}
          />
        ) : (
          <>
            <p className="pitch">Meet people who are in the same building as you, at the same time.</p>
            <WriteTag demo={api.demo} submitLabel="Start meeting people" onSubmit={start} onLogin={api.demo ? undefined : () => setLoggingIn(true)} />
          </>
        )}
        <DemoNote />
      </div>
    )
  }

  return (
    <div className="page app">
      <Masthead where={`${BUILDINGS[me.building].replace(' Building', '')} · ${formatHours(me.hours)}`} />
      {error && <p className="error" role="alert" onClick={() => setError('')}>{error}</p>}

      <main className="main">
        {view.name === 'meet' &&
          (people.length ? (
            <SwipeDeck me={me} people={people} onSwipe={swipe} />
          ) : (
            <div className="empty">
              <p className="marker empty-title">That's everyone for now</p>
              <p>Everyone in the {BUILDINGS[me.building]} during your hours has seen your tag. Try different hours on your tag, or check your people.</p>
              <button className="pill pill-dark" onClick={() => setView({ name: 'people' })}>See your people ({matches.length})</button>
            </div>
          ))}
        {view.name === 'people' && <Matches matches={matches} onOpen={(p) => setView({ name: 'chat', with: p })} />}
        {view.name === 'chat' && <Chat me={me} person={view.with} onBack={() => setView({ name: 'people' })} />}
        {view.name === 'you' && (
          <section>
            <h1 className="screen-title">Your tag</h1>
            <WriteTag
              initial={me}
              demo
              submitLabel="Save my tag"
              onSubmit={async (p) => {
                const m = await api.updateMe(p)
                setMe(m)
                await refresh(m)
                setView({ name: 'meet' })
              }}
            />
            <button
              className="link"
              onClick={() => {
                api.logout()
                setMe(null)
                setPeople([])
                setMatches([])
              }}
            >
              {api.demo ? 'Start the demo over' : 'Log out'}
            </button>
          </section>
        )}
      </main>

      {view.name !== 'chat' && (
        <nav className="tabs" aria-label="Sections">
          {(
            [
              ['meet', 'Meet'],
              ['people', `Your people${matches.length ? ` (${matches.length})` : ''}`],
              ['you', 'Your tag'],
            ] as const
          ).map(([name, label]) => (
            <button key={name} className={view.name === name ? 'on' : undefined} aria-current={view.name === name ? 'page' : undefined} onClick={() => setView({ name } as View)}>
              {label}
            </button>
          ))}
        </nav>
      )}

      {moment && (
        <MatchMoment
          me={me}
          person={moment}
          onChat={() => {
            setView({ name: 'chat', with: moment })
            setMoment(null)
          }}
          onKeepGoing={() => setMoment(null)}
        />
      )}
      <DemoNote />
    </div>
  )
}

function Masthead({ where }: { where?: string }) {
  return (
    <header className="masthead">
      <span className="brand">Ice Breaker</span>
      {where && <span className="where">{where}</span>}
    </header>
  )
}

function DemoNote() {
  if (!api.demo) return null
  return (
    <p className="demo-note">
      Demo: everyone here is a made-up sample student, and nothing leaves your browser.{' '}
      <a href="https://github.com/achalrajyaguru/ice-breaker">Source</a>
    </p>
  )
}
