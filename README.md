# Krikbuzz Live

Mobile-first live cricket match centre built with React, Express, JavaScript, MongoDB and native WebSockets.

## Run locally

1. Run `npm ci` to install the locked dependencies. Copy `.env.example` to `.env`; set a MongoDB replica-set URI and a random JWT secret of at least 32 characters. Optional `ADMIN_EMAIL` / `ADMIN_PASSWORD` creates the admin user at startup if the email is unused. Existing accounts and passwords are never overwritten. Use a unique email and a password of 8–128 characters, then restart the server. Check startup logs for configuration warnings.
2. Start MongoDB as a replica set. The supplied compose file provides a local container on port 27018 (`docker compose up mongo mongo-init redis`).
3. Run `npm run dev`. Vite is on 5173 and the API/WebSocket server is on 4000. The Vite `/api` proxy forwards to port 4000.
4. Open `/`, create a fan account, then open the demo match. Admin credentials are set through the optional environment variables.

JavaScript source lives in `client/src` (JSX), `server/src` and `shared/src`. The build copies server and shared source into their `dist` folders and builds the client with Vite.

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
- `GET /api/matches` → match summaries with innings totals and a final result when complete
- `GET /api/matches/:id/balls?since=N` → `{balls}` ordered by increasing sequence
- `POST /api/matches/:id/predictions` `{innings,over,bucket}`; bucket `0-5`, `6-10`, `11+`; one per user/over, locked at first ball
- `GET /api/matches/:id/leaderboard` → `{leaderboard:[rank,name,points,accuracy]}`
- `GET /api/matches/:id/chat` → last 50; `POST .../chat` `{text}` requires bearer token
- `POST /api/matches/:id/ask` `{question}` → `{answer}`. Optional `AI_PROVIDER=gemini|groq` plus a matching API key enables generated ball commentary, chat moderation, and allowlisted Ask intent selection. Commentary is validated against delivery facts; Ask numbers always come from stored match records. Deterministic fallbacks run when provider calls fail or credentials are absent.
- `GET /api/push/config` returns VAPID availability and the public key. `POST /api/push/:matchId/subscribe` with a bearer token and browser `PushSubscription.toJSON()` opts in; `DELETE /api/push/:matchId/subscribe` with `{endpoint}` opts out. Wicket events are encrypted and sent with VAPID. Push needs valid VAPID environment values and a browser push service.
- `GET /api/matches/:id/summary` → innings summary
- `POST /api/matches/:id/simulate` requires admin bearer token
- `ws://host/ws?matchId=demo&since=N` streams `{type:"ball",...}`; commentary/chat use their own types.

## Design decisions and assumptions

- Demo is fictional T20 with two innings. Each cycle completes when the chase passes the first innings total or the second innings reaches 20 overs or 10 wickets, stores both innings and the winner or tie, then starts a new live cycle after a 15-second result pause. Each completed innings stores and broadcasts three grounded highlights; sequence never resets. Set `REDIS_URL` on every API instance to fan out WebSocket balls, chat, commentary, and result events across instances. The Compose setup includes two API instances on ports 4000 and 4001; only the first runs the simulator. Mongo transaction combines allocation and ball persistence, which requires replica-set MongoDB.
- Reconnecting fans provide their last sequence; hub subscribes first, replays stored later balls, buffers concurrent live deliveries, then flushes unique ascending sequences.
- Ask uses fixed server-side query branches and formats answers from computed database stats; user text cannot request arbitrary database execution. Optional Gemini/Groq only selects an allowlisted query label. Numeric output is composed by the server, never accepted from the model. Provider credentials are not required; deterministic routing is always available.
- Chat uses AI moderation when a provider key is configured, with a local English/Hindi blocklist fallback and a five-message-per-ten-second limit in Mongo. The WebSocket hub uses Redis pub/sub when `REDIS_URL` is configured; without it, the hub runs in single-instance mode.
- Scorecard ball cache is available offline after a successful fetch. Push is opt-in and sends wicket events through native Web Push encryption and VAPID; configure the VAPID keys and use HTTPS in production (localhost is accepted by browsers for development). Generate a key pair after build with `node server/scripts/generate-vapid.mjs`.
- 100,000 fans would first pressure per-process WebSocket memory and Mongo replay reads. Add Redis pub/sub, shared limits, indexed replay pagination and horizontally scaled WebSocket workers.

## Verification

`npm run build` compiles all workspaces. `npm test` runs the unit, provider-mock and push-crypto tests. Set `MONGODB_URI` to run the Mongo/WebSocket replay integration test rather than skip it. Gemini/Groq are mocked in tests; live provider calls require their respective API key. Web Push encryption/VAPID request creation is mocked; live delivery requires VAPID keys and a reachable browser push service. The 50-client load script accepts `ws://host/ws?matchId=demo&since=latest`, compares delivery sequences and measures cross-client fan-out spread; it requires a running server.

## Test accounts

Create a fan account through Sign up using your own test email and password. For admin testing, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the server environment before starting it. Use a new email. Admin credentials are never committed. The admin-only simulate endpoint requires the admin's bearer token.

## Feature status

- Implemented: fan/admin authentication, simulated live scores, ordered WebSocket replay, predictions and leaderboard, moderated chat, grounded Ask, commentary and innings highlights.
- Optional configuration: Redis for multiple WebSocket instances, Gemini/Groq for provider-assisted features, and VAPID for browser push.
- Offline scorecard requires a prior successful load. Voice input and push depend on browser support.
- Real provider responses, push delivery and production availability depend on your environment.

## AI usage log

The application uses optional Gemini or Groq for commentary, moderation, Ask intent selection and innings highlights. Ask answers and validated highlights use stored facts. Provider failures use deterministic fallbacks. Automated tests use mocked provider responses. Live provider calls require credentials.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the system diagram, data model and trade-offs.
