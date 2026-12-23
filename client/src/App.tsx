import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { SAMPLE_EMAILS, TERM } from './api/demo'
import type { Me, Person, Section } from './api/types'
import { SwipeDeck } from './components/SwipeDeck'
import { WeekView } from './components/WeekView'
import { Welcome } from './screens/Welcome'
import { Profile } from './screens/Profile'
import { MatchMoment } from './screens/MatchMoment'
import { Matches } from './screens/Matches'
import { Chat } from './screens/Chat'

type View = { name: 'meet' } | { name: 'people' } | { name: 'chat'; with: Person } | { name: 'you' }
const TABS = [
  ['meet', 'Meet'],
  ['people', 'Your people'],
  ['you', 'Your tag'],
] as const

export default function App() {
  const [me, setMe] = useState<Me | null | undefined>(undefined) // undefined = still loading
  const [catalog, setCatalog] = useState<Section[]>([])
  const [view, setView] = useState<View>({ name: 'meet' })
  const [people, setPeople] = useState<Person[] | null>(null) // null = loading
  const [matches, setMatches] = useState<Person[]>([])
  const [moment, setMoment] = useState<Person | null>(null)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([api.people(), api.matches()])
      setPeople(p)
      setMatches(m)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load people')
    }
  }, [])

  // Every screen change starts at the top, like a page change would.
  useEffect(() => {
    window.scrollTo?.(0, 0)
  }, [view.name, me?.onboarded])

  useEffect(() => {
    api.me().then((m) => {
      setMe(m)
      if (m?.onboarded) refresh()
    })
    api.classes().then(setCatalog).catch(() => setError('Could not load the class schedule'))
  }, [refresh])

  const signedIn = (m: Me) => {
    setMe(m)
    setView({ name: 'meet' })
    if (m.onboarded) refresh()
  }

  const swipe = async (person: Person, liked: boolean) => {
    setPeople((prev) => prev?.filter((p) => p.user_id !== person.user_id) ?? null)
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

  const logout = () => {
    api.logout()
    setMe(null)
    setPeople(null)
    setMatches([])
    setView({ name: 'meet' })
  }

  if (me === undefined) return <div className="page"><Masthead /></div>

  if (!me) {
    return (
      <div className="page page-wide">
        <Masthead />
        <Welcome
          demo={api.demo}
          sampleEmails={SAMPLE_EMAILS}
          onSignup={async (e, p) => signedIn(await api.signup(e, p))}
          onLogin={async (e, p) => signedIn(await api.login(e, p))}
        />
        <DemoNote />
      </div>
    )
  }

  const saveProfile = async (input: Parameters<typeof api.updateMe>[0]) => {
    const m = await api.updateMe(input)
    setMe(m)
    setPeople(null)
    setView({ name: 'meet' })
    await refresh()
  }

  if (!me.onboarded) {
    return (
      <div className="page page-wide">
        <Masthead action={<button className="link" onClick={logout}>Log out</button>} />
        <h1 className="screen-title">Check your tag</h1>
        <Profile me={me} catalog={catalog} term={TERM} submitLabel="Start meeting people" onSave={saveProfile} />
        <DemoNote />
      </div>
    )
  }

  const top = people?.[0]

  return (
    <div className={`page app${view.name === 'you' ? ' page-wide' : ''}`}>
      <Masthead where={<>{me.classes.length} classes<span className="where-term"> · {TERM}</span></>} />
      {error && (
        <p className="error" role="alert">
          {error} <button className="link" onClick={() => setError('')}>Dismiss</button>
        </p>
      )}

      <main className="main">
        {view.name === 'meet' && (
          <div className="meet">
            <div className="meet-deck">
              {people === null ? (
                <p className="loading">Lining up schedules…</p>
              ) : people.length ? (
                <SwipeDeck people={people} onSwipe={swipe} />
              ) : (
                <div className="empty">
                  <p className="marker empty-title">That's everyone for now</p>
                  <p>You've seen everyone who's on campus when you are. Add a class to meet more people, or check your matches.</p>
                  <button className="pill pill-dark" onClick={() => setView({ name: 'people' })}>Your people ({matches.length})</button>
                </div>
              )}
            </div>
            {/* Wide screens: your week next to the deck, with free time shared with the top tag in red. */}
            <aside className="meet-aside">
              <h2 className="section-title">Your week{top && <span> · free with {top.first_name}</span>}</h2>
              <WeekView classes={me.classes} free={top?.free} label={top ? `Your week, with free time shared with ${top.first_name}` : 'Your week'} />
            </aside>
          </div>
        )}
        {view.name === 'people' && <Matches matches={matches} onOpen={(p) => setView({ name: 'chat', with: p })} />}
        {view.name === 'chat' && <Chat me={me} person={view.with} onBack={() => setView({ name: 'people' })} />}
        {view.name === 'you' && (
          <section>
            <div className="title-row">
              <h1 className="screen-title">Your tag</h1>
              <button className="pill pill-light small" onClick={logout}>Log out</button>
            </div>
            <Profile me={me} catalog={catalog} term={TERM} submitLabel="Save" onSave={saveProfile} />
          </section>
        )}
      </main>

      {view.name !== 'chat' && (
        <nav className="tabs" aria-label="Sections">
          {TABS.map(([name, label]) => (
            <button
              key={name}
              className={view.name === name ? 'on' : undefined}
              aria-current={view.name === name ? 'page' : undefined}
              onClick={() => setView({ name } as View)}
            >
              {label}
              {name === 'people' && matches.length > 0 && <span className="badge">{matches.length}</span>}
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

function Masthead({ where, action }: { where?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="masthead">
      {/* The logo is a tiny name tag: the app wearing its own sticker. */}
      <span className="logo" role="img" aria-label="Ice Breaker">
        <span className="logo-band" aria-hidden="true">HELLO</span>
        <span className="logo-name marker" aria-hidden="true">Ice Breaker</span>
      </span>
      {where && <span className="where">{where}</span>}
      {action}
    </header>
  )
}

function DemoNote() {
  if (!api.demo) return null
  return (
    <p className="demo-note">
      Demo: real SJSU {TERM} classes, made-up students. Your account stays in this browser.{' '}
      <a href="https://github.com/achalrajyaguru/ice-breaker">Source</a>
    </p>
  )
}
