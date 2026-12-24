# Krikbuzz Live

Mobile-first live cricket match centre built with React, Express, TypeScript, MongoDB and native WebSockets.

## Run locally

1. Copy `.env.example` to `.env`; set a MongoDB replica-set URI and a random JWT secret of at least 32 characters. Optional `ADMIN_EMAIL` / `ADMIN_PASSWORD` creates the admin user at startup.
2. Start MongoDB as a replica set. The supplied compose file provides a local container on port 27018 (`docker compose up mongo mongo-init`).
3. Run `npm run dev`. Vite is on 5173 and the API/WebSocket server is on 4000. The Vite `/api` proxy forwards to port 4000.
4. Open `/`, create a fan account, then open the demo match. Admin credentials are set through the optional environment variables.

Production build: `npm run build`; production start: `npm start`. WebSocket load check: `node server/scripts/ws-load.mjs 'ws://localhost:4000/ws?matchId=demo&since=0'`.

## Layout and models

```text
client/ React/Vite mobile-first UI, PWA shell and offline ball cache
server/ Express API, JWT auth, simulator, Mongo models and native ws hub
shared/ Ball contracts and pure score derivation
```

Mongo models: users (bcrypt hash excluded from JSON), matches (monotonic sequence, cycle, innings and snapshots), balls (unique match/sequence index), predictions (unique match/cycle/innings/over/user), chats and commentary.

## API contracts

- `GET /api/health` → `{status:"ok"}`
- `POST /api/auth/signup` `{email,password,name}` and `POST /api/auth/login` `{email,password}` → `{token,user}`
- `GET /api/matches` → match summaries
- `GET /api/matches/:id/balls?since=N` → `{balls}` ordered by increasing sequence
- `POST /api/matches/:id/predictions` `{innings,over,bucket}`; bucket `0-5`, `6-10`, `11+`; one per user/over, locked at first ball
- `GET /api/matches/:id/leaderboard` → `{leaderboard:[rank,name,points,accuracy]}`
- `GET /api/matches/:id/chat` → last 50; `POST .../chat` `{text}` requires bearer token
- `POST /api/matches/:id/ask` `{question}` → `{answer}`
- `GET /api/matches/:id/summary` → innings summary
- `POST /api/matches/:id/simulate` requires admin bearer token
- `ws://host/ws?matchId=demo&since=N` streams `{type:"ball",...}`; commentary/chat use their own types.

## Design decisions and assumptions

- Demo is fictional T20, two innings per cycle, sequence never resets. Mongo transaction combines allocation and ball persistence, which requires replica-set MongoDB.
- Reconnecting fans provide their last sequence; hub subscribes first, replays stored later balls, buffers concurrent live deliveries, then flushes unique ascending sequences.
- Ask uses fixed server-side query branches and formats answers from computed database stats; user text cannot request arbitrary database execution. No configured LLM provider is required for grounded answers; the deterministic path is always available.
- Chat uses a local English/Hindi blocklist fallback and sliding-window count in Mongo. Redis sharing and model-backed moderation require an external Redis/LLM configuration and are not active in this local setup.
- Scorecard ball cache is available offline after a successful fetch. Push notifications require browser subscription/VAPID delivery configuration; this build registers notification display but does not include a push sender.
- 100,000 fans would first pressure per-process WebSocket memory and Mongo replay reads. Add Redis pub/sub, shared limits, indexed replay pagination and horizontally scaled WebSocket workers.

## Verification

`npm run build` compiles all workspaces. `node --test server/test/*.test.mjs` runs pure scoring, strike, replay, prediction and grounding tests. Mongo integration tests need a reachable replica set. The 50-client load script accepts a WebSocket URL and requires a running server.
