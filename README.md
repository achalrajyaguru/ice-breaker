# Ice Breaker

**Live demo:** https://achalrajyaguru.github.io/ice-breaker/

Ice Breaker helps students meet people who are in the same campus building as them, at the same time. You fill in a name tag, go through the tags of people who'll be around, and say hi or pass. If you both say hi, you can chat and go find each other.

It started as our master's project (CMPE 295B at San José State, 2023) by **Ealrada Piroyan**, **Achal Rajyaguru** and **Vanita Rani**. In 2026 I came back to it, fixed the security problems, and rebuilt the frontend.

<p>
  <img src="docs/write.png" width="200" alt="Writing your own name tag">
  <img src="docs/meet.png" width="200" alt="A stack of name tags, with shared hobbies circled">
  <img src="docs/match.png" width="200" alt="Two name tags stuck together after a mutual hi">
  <img src="docs/chat.png" width="200" alt="Chatting with a match">
</p>

> The live demo runs entirely in your browser. Everyone you meet there is a made-up sample student, and nothing you type leaves your device.

## The idea

Most "meet people" apps match you on looks, but you're never actually near each other. Our pitch was the reverse: only show people who are physically in your building during your hours, so a match can turn into a coffee ten minutes later. That's why the profile is a name tag (name, major, what you're into, where and when) and not a photo.

How matching works:

1. **Filter** to people in the same building whose hours overlap with yours, and whom you haven't seen yet.
2. **Rank** them: each shared hobby counts most, then the same major, then how long your hours overlap.
3. **Match** only when *both* people said hi. Chat stays locked until then.

```mermaid
sequenceDiagram
    participant A as You
    participant S as Server
    participant B as Them
    A->>S: GET /people (same building, overlapping hours)
    S-->>A: ranked name tags
    A->>S: POST /swipe {liked: true}
    S-->>A: matched: false (they haven't seen you yet)
    B->>S: POST /swipe {liked: true}
    S-->>B: matched: true
    A->>S: POST /messages/:them
    Note over A,B: only allowed once both swipes are likes
```

## How it's built

```mermaid
flowchart LR
    UI["React + TypeScript<br/>(Vite)"] --> API{"VITE_API_URL set?"}
    API -- no --> Demo["Demo backend<br/>localStorage + sample students"]
    API -- yes --> HTTP["HTTP client<br/>Bearer JWT"]
    HTTP --> Express["Express API"]
    Express --> Mongo[("MongoDB<br/>users · swipes · messages")]
```

- **client/**: React 18 + TypeScript on Vite. Both backends implement one `Api` interface, so the screens don't know which one they're talking to. The Pages build uses the demo backend.
- **server/**: Express + MongoDB. Passwords are hashed with bcrypt, sessions are JWTs, and every route except signup and login needs a token. Users only ever get other people's public fields (no email, no password hash).
- **Swiping** works by dragging the tag (mouse or touch), with the Pass / Say hi buttons, or with the arrow keys. It respects reduced-motion settings.

## What I fixed when I came back to it

The 2023 version worked for a demo but wasn't something I'd want anyone to run:

| Problem | Fix |
| --- | --- |
| The MongoDB connection string, password included, was committed in `server/index.js` | Moved to environment variables (`server/.env.example`). The old one is still in early commits, so it's treated as leaked and has to be rotated |
| Tokens were signed with the user's own email as the secret (so anyone could forge one) and carried the whole user record, password hash included | Tokens are signed with a server secret and carry only the user ID |
| No route checked the token. Any request could read or edit any user by passing their ID, and `/user` and `/gendered-users` returned full records with emails and password hashes | Every route except signup and login needs a token, the user ID comes from it, and only public profile fields are ever returned |
| Logging in with an unknown email crashed the handler and left the request hanging | Same 400 for an unknown email and a wrong password |
| You could message anyone, matched or not | Messages are only allowed between mutual matches (403 otherwise) |
| Hobbies never saved because the form wrote to `hoobies` | Fixed as part of the rewrite |
| Create React App + `react-tinder-card` locked the client to React 17, with Tinder branding | Rebuilt on Vite + React 18 with our own name-tag design |
| No tests, no CI | Server tests (including end-to-end runs against an in-memory MongoDB), client tests, and CI on every PR |

## Running it locally

You need Node 20 or newer.

**Just the frontend (demo mode):**

```bash
cd client
npm install
npm run dev        # http://localhost:5173/ice-breaker/
```

**With the real backend:**

```bash
cd server
cp .env.example .env    # fill in MONGODB_URI and JWT_SECRET
npm install
npm run dev             # http://localhost:8000

# in another terminal
cd client
VITE_API_URL=http://localhost:8000 npm run dev
```

**Tests:**

```bash
cd server && npm test    # downloads a MongoDB binary the first time
cd client && npm test
```

## If I kept going

- Real-time chat over WebSockets instead of polling every few seconds
- Let people mark "I'm here now" so the stack only shows who's actually in the building
- More buildings, read from config instead of hard-coded
- Report and block, which you'd need before letting real students use it
