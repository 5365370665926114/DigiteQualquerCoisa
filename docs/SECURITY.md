# SECURITY

## Threat model & controls (implemented)
| Risk | Control | Verified by |
|---|---|---|
| AI/LLM producing code | Plans are JSON only; strict whitelist schema; unknown actions/params/refs/NaN/∞ rejected | `tests/run.ts` validator assertions |
| Prompt injection | Input screened (`safety.ts`), user text wrapped as DATA in the AI prompt, AI output re-validated, internal rules never read from text | corpus "reject" category |
| Client trust | Server is authoritative: world state, cooldowns, scope permission, ownership, host-only resets, position clamped; client only sends text/position | HTTP smoke tests |
| Spam / flooding | Rate limit per IP+client (12 text / 30 other per 10 s), cooldowns per scope, input ≤ 240 chars | smoke tests (cooldown, rate) |
| Entity explosion / loops | caps (entities, quantity, rules, disasters), rule cooldowns, max fires, no rule-creating rules, no weather→weather recursion | tests (cap, recursion, rule limit) |
| Griefing | owner-only edits/removal/undo; map change & global reset host-only in shared worlds; rule/entity TTL | tests (ownership, undo, map) |
| PII / link sharing (bypassing chat rules) | links, emails, phone numbers, invite domains rejected; gallery only stores moderated game commands | corpus |
| Data privacy | telemetry stores a hashed client id, truncated text only for accepted requests, 14-day retention | `commandLogs`, `/api/stats` |
| Secrets | AI key only in server env (`.env`, never sent to clients/Roblox) | code review |
| Concurrency | optimistic locking (`version`), retry ×5 | code review (not load tested) |

## Roblox edition
Server validates every remote payload (type, length), rate-limits per player, **fails closed on `TextService:FilterStringAsync`**, never accepts asset/product IDs from the client, idempotent `ProcessReceipt`, DataStore session lock + read-only mode after failed loads. 🟡 Not executed in Studio.

## Known gaps
Moderation list is a baseline (not a replacement for Roblox moderation); no account system on web; rate limits/presence are in-memory (single instance); no automated ban logic by design (no irreversible punishments on uncertain signals); no admin UI besides `/api/stats` (protect it behind your reverse proxy in production).
