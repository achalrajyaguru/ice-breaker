# Ice Breaker

**Live demo:** https://achalrajyaguru.github.io/ice-breaker/

Most students at San José State commute. Meeting people usually means an extra trip to campus, or staying late with nothing planned. Ice Breaker uses your class schedule to find other students who'll be on campus at the same time as you, and tells you when you're both free. That way you can grab coffee before class, study between classes, or hang out after, without changing your plans.

It started as our master's project (CMPE 295B at San José State, 2023) by **Ealrada Piroyan**, **Achal Rajyaguru** and **Vanita Rani**. In 2026 I came back to it, fixed the security problems, and rebuilt it around the original idea.

<p>
  <img src="docs/welcome.png" width="200" alt="Welcome screen with create account and log in">
  <img src="docs/meet.png" width="200" alt="A name tag showing the same course with another professor and free time together">
  <img src="docs/match.png" width="200" alt="Two name tags stuck together after a mutual hi">
  <img src="docs/chat.png" width="200" alt="Chat suggesting coffee in a shared free slot">
</p>

<img src="docs/desktop.png" alt="Desktop view: the top name tag next to your week, with shared free time in red">

> The demo runs in your browser. The classes are real SJSU Fall 2026 sections from the public schedule. The students are made up, and your account stays on your device.

## How it works

**Your classes are already known.** The database has a roster of students and the sections they're enrolled in. When you create an account with an email on the roster, your name, major and classes fill in by themselves. You add your interests and a line about where people can find you. If your email isn't on the roster, you pick your classes from the schedule.

**You only see people you can actually meet.** For each day, you count as "around campus" from 30 minutes before your first class until 30 minutes after your last. Your free time together is the part where you're both around and neither of you is in class, in gaps of at least 30 minutes.

**The best matches come first:**

1. Same class (same course *and* section): you're already in the room together
2. Same course with a different professor: compare notes, study together
3. Shared interests (circled in red on their tag)
4. How much free time you have together

**Matching is mutual.** Say hi or pass, by dragging the tag, using the buttons, or pressing the arrow keys. If you both say hi, you can chat. The chat suggests a first message for a time you're both already on campus.

**Your timetable stays private.** Other students never see your schedule, email or date of birth. They only see how it overlaps with theirs ("free Tue 11:45am–1:30pm", "same course: CS 146").

```mermaid
sequenceDiagram
    participant A as You
    participant S as Server
    participant B as Them
    A->>S: POST /signup (email on the roster)
    S-->>A: your classes, already filled in
    A->>S: GET /people
    Note over S: overlap both schedules,<br/>rank by class, course, interests, free time
    S-->>A: name tags with free slots, never timetables
    A->>S: POST /swipe {liked: true}
    B->>S: POST /swipe {liked: true}
    S-->>B: matched: true
    A->>S: POST /messages/:them
```

## How it's built

```mermaid
flowchart LR
    UI["React + TypeScript<br/>(Vite)"] --> API{"VITE_API_URL set?"}
    API -- no --> Demo["Demo backend<br/>in the browser"]
    API -- yes --> Express["Express API<br/>JWT + bcrypt"]
    Shared["shared/<br/>schedule maths · SJSU sections · trial students"] --> Demo
    Shared --> Express
    Express --> Mongo[("MongoDB<br/>sections · roster · users<br/>swipes · messages")]
```

- **shared/**: `schedule.mjs` (free time together, same course, ranking), `catalog.json` (the SJSU sections) and `students.mjs` (the trial students). The server and the browser demo run the same code, so they can't disagree.
- **server/**: Express + MongoDB. Passwords are hashed with bcrypt, sessions are JWTs, and every route except signup, login and the class list needs a token.
- **client/**: React 18 + TypeScript on Vite. One `Api` interface, with two backends: the in-browser demo and the HTTP client.

### The data

- **Classes**: 119 in-person sections across 14 subjects (CMPE, CS, MATH, PHYS, ECON, PSYC and more), imported from [SJSU's class schedule](https://www.sjsu.edu/classes/schedules/) with `server/scripts/import-sjsu-schedule.mjs`. It picks each subject's busiest courses, with sections taught by different professors.
- **Students**: 100 made-up students, each enrolled in 3–5 of those sections with no time clashes. They're generated from a fixed seed, so the demo and the local database have the same people, and there's no student data file in the repo.

## What I fixed when I came back to it

The 2023 version worked for a demo but wasn't something I'd want anyone to run:

| Problem | Fix |
| --- | --- |
| The MongoDB connection string, password included, was committed in `server/index.js` | Moved to environment variables (`server/.env.example`). The old one is still in early commits, so it's treated as leaked and has to be rotated |
| Tokens were signed with the user's own email as the secret (so anyone could forge one) and carried the whole user record, password hash included | Tokens are signed with a server secret and carry only the user ID |
| No route checked the token. Any request could read or edit any user by passing their ID, and `/user` and `/gendered-users` returned full records with emails and password hashes | Every route except signup and login needs a token, the user ID comes from it, and only public profile fields are ever returned |
| Logging in with an unknown email crashed the handler and left the request hanging | Same 400 for an unknown email and a wrong password |
| You could message anyone, matched or not | Messages are only allowed between mutual matches (403 otherwise) |
| Hobbies never saved because the form wrote to `hoobies` | Fixed as part of the rewrite (they're "interests" now) |
| Create React App + `react-tinder-card` locked the client to React 17, with Tinder branding | Rebuilt on Vite + React 18 with our own name-tag design |
| No tests, no CI | Server tests (including end-to-end runs against an in-memory MongoDB), client tests, and CI on every PR |

## Running locally

You need Node 22.12 or newer.

**Just the frontend (demo mode):**

```bash
cd client
npm install
npm run dev        # http://localhost:5173/ice-breaker/
```

**With the real backend and the trial database:**

```bash
cd server
npm install
cp .env.example .env   # set MONGODB_URI=mongodb://127.0.0.1:27017 and a JWT_SECRET
npm run db             # local MongoDB, data in server/.local-db (keep this running)
npm run seed           # in a second terminal: sections, roster, 95 trial accounts
npm run dev            # API on http://localhost:8000

# in a third terminal
cd client
VITE_API_URL=http://localhost:8000 npm run dev
```

Every trial student can log in with the password `trial-password`, so you can open two browsers and match two students with each other. `npm run seed` prints a few roster emails that don't have accounts yet, to try signing up.

**Tests:**

```bash
cd server && npm test    # API, schedule maths, generator. Downloads a MongoDB binary the first time
cd client && npm test
```

## If I kept going

- Email verification. Right now anyone can sign up with a roster email and see that student's classes, which is fine for trial data but not for real students
- Read enrollments from the university instead of a roster we load ourselves
- Real-time chat over WebSockets instead of polling every few seconds
- Report and block, which you'd need before letting real students use it
