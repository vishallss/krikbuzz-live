# Architecture

```text
React client -- HTTP --> Express API -- transactions --> MongoDB replica set
     |                       |
     +-- WebSocket ------> Hub <--- simulator
                            |
                     Redis pub/sub (optional)
                            |
                       Other hubs

API / background events --> optional AI provider
                          --> deterministic fallback
                          --> Web Push (opt-in)
```

## Data model

- Users store a bcrypt password hash and a server-assigned fan or admin role.
- Matches hold cycle, innings, score, result and sequence.
- Balls have a unique match/sequence key and delivery facts.
- Predictions are unique per match, cycle, innings, over and user.
- Chat messages store author, text and timestamp. Push subscriptions store opted-in browser endpoints.

## Delivery and replay

The simulator allocates the next sequence and persists the ball in one MongoDB transaction. The hub buffers live events during replay, sends stored balls in sequence order, then flushes the buffer. Clients reconnect with their last sequence. Redis distributes events between hubs when configured.

## AI and grounding

Fixed server functions calculate statistics. A provider can select an allowlisted Ask intent and generate commentary, moderation decisions and highlights. Validation and deterministic fallbacks keep provider output constrained.

## Trade-offs

MongoDB transactions require a replica set. The simulator should run on one instance when scaling hubs. Redis pub/sub is ephemeral, so MongoDB remains the replay source. Large audiences need bounded replay, connection limits and horizontal capacity planning. Push and external AI require credentials and reachable services.
