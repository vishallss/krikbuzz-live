# Krikbuzz Live

Phase 1 foundation: a TypeScript monorepo with a Vite client shell, shared contracts, and an Express/Mongoose API. Later phases in the product brief (scoring, WebSockets, match centre, predictions, AI, Redis, PWA) remain to be implemented.

## Structure

```text
client/                 React + Vite + TypeScript app
  src/                  Accessible shell and entry point
server/                 Express + TypeScript API
  src/models/           Mongoose User and Match models
  src/routes/           Health and authentication routes
  src/middleware/       JWT role authentication
shared/src/             Shared API and domain types
```

## Data models

- **User**: normalized unique email, display name, bcrypt password hash (never serialized), role (`fan` or `admin`), created/updated timestamps.
- **Match**: stable string id, status, format, cycle and sequence counters, innings/score snapshot, and fictional teams/player rosters. This foundation model supports the later simulator and scoring phases.

## Setup

1. Copy `.env.example` to `.env` and set `MONGODB_URI` and `JWT_SECRET` (32+ characters). Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to seed the admin on startup. Admin is only seeded when both are set.
2. Install and run: `npm install`, `npm run dev`.
3. Client: `http://localhost:5173`; API: `http://localhost:4000`.

`GET /api/health` returns `{ "status": "ok" }` when the server is running. Auth routes are `POST /api/auth/signup` and `POST /api/auth/login`.

## Assumptions

- Phase 1 uses MongoDB as the required persistence layer. A missing MongoDB URI is reported at startup instead of silently using an in-memory store.
- Signup creates only fan users; the admin account is created from environment variables and its password is hashed with bcrypt.
- The client is a minimal accessible shell until the match centre phase.
