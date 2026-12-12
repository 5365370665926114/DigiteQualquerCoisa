# DEVELOPMENT STATUS

Legend: ✅ implemented **and verified here** · 🟡 implemented, not verified at runtime · ⬜ not implemented.
Verification means: TypeScript strict compile, production build, `tests/run.ts`, and HTTP smoke tests against the running server.

## Environment reality (important)
The authoring environment is a Next.js + PostgreSQL sandbox. There is **no Roblox Studio, Rojo, Luau analyzer, StyLua or Selene**, no GitHub/Marketplace access for audits, and no way to publish.
Therefore the playable, verified product is the **web edition**; the Roblox project is a faithful but **unexecuted** port.

## RealityOS (TypeScript reference engine) — `src/reality/`
| Component | State | Where |
|---|---|---|
| LanguageInterpreter / IntentClassifier / EntityResolver (pt/en/es, typos, plurals, pronouns, quantities, sequences) | ✅ | `interpreter.ts`, `text.ts`, `catalog.ts` |
| SemanticRegistry / CapabilityRegistry (71 spawnable entries, 21 structures, 19 actions) | ✅ | `catalog.ts`, `validator.ts` |
| WorldMemory / WorldStateRegistry (per-player refs, TTL, snapshots, ownership) | ✅ | `executor.ts`, `world.ts` |
| ActionPlanner (plans, composite entities, guard/anchor relations) | ✅ | `interpreter.ts` |
| Schema validation / ConstraintSolver (strict whitelist) | ✅ | `validator.ts` |
| SafetyValidator (moderation baseline, prompt-injection, PII/links) | ✅ baseline only | `safety.ts` |
| PermissionValidator (scope, ownership, host-only resets) | ✅ | `command/route.ts`, `executor.ts` |
| ResourceBudgetManager (cost cap, entity cap + eviction, per-rule caps) | ✅ | `pipeline.ts`, `executor.ts` |
| ExecutionEngine / TransactionManager / RollbackManager (all-fail rollback, undo snapshots) | ✅ | `executor.ts` |
| RuleEngine (jump / interval / weather / disaster triggers, cooldowns, max fires, no recursion) | ✅ | `interpreter.ts`, `executor.ts` |
| SemanticCache (key = engine version + map + normalized text) | ✅ | `pipeline.ts` |
| AIProviderManager (timeout, retry, circuit breaker, daily budget) | 🟡 needs `AI_API_KEY`; sanitiser + validator tested | `ai.ts` |
| TelemetryManager (privacy-minimal DB log + `/api/stats`) | ✅ | `command/route.ts`, `stats/route.ts` |
| ResultReporter (pt/en/es messages with real stage timings) | ✅ | `messages.ts`, `pipeline.ts` |

## Gameplay in the web edition
✅ 5 maps with unique procedural scenery (Reality City, Paradise Island, Magic Kingdom, Outer Space, Blank Reality) — **not** the 4 "complete" high-detail maps requested: they are themed procedural environments, not hand-authored levels (no interiors, tunnels, hospitals, etc.).
✅ Entity engine (creatures, food, vehicles, props; scale/colour/material/behaviour/components/abilities), Building engine (houses, towers, castles with towers, bridges, planets with rings, islands, parks, cities…), Weather (rain/snow/fog/storm/rainbow + object rain), Disasters (tornado, tsunami, flood, earthquake, meteors, volcano, black hole — visual + mild push, always auto-rebuilt), Gravity, Time-of-day, Ground/world transformation, Abilities (flight, speed, invisibility, teleport, shield, super-jump…), Player transformation, custom rules, Reality-Studio-style courses (platforms, spinners, lava, trophy, win reward), secrets (Golden Universe, Giant Reality, Inverted World, The Nothing, Reality Error), undo, presence/multiplayer, profiles/XP/levels/titles, Discovery Book, Trending Ideas (moderated, 1 like/profile), settings (reduce motion/flashes/shake, quality incl. auto, UI size, volume), 3 UI languages, touch controls.
🟡 Visuals/gameplay were verified by build + HTTP; the canvas rendering has **not** been visually inspected in a browser by the author.

## Not implemented (honest list)
⬜ Vehicles with driving physics, NPC AI (pathfinding/professions), minigame engine beyond the course, combat, quests, farming, cinematic cameras, audio engine beyond UI blips, portals/dimensions beyond the 5 secrets, democracy/mystery/battle modes, Idea Battle/Remix/Replay, matchmaking, private-server settings, voting, paid priority, save slots, 11 additional maps, 500 modular components (catalogue has 71 entries), 30 secrets (5), 15 minigames (1), animations/music assets, thumbnails/icons, .rbxl build.
⬜ Roblox runtime features: Fusion UI, ProfileStore, ZonePlus, etc. (not vendored — see THIRD_PARTY_NOTICES.md).
⬜ Monetization is Roblox-only: `roblox/src/server/Services/Monetization.luau` is written, IDs are 0 (disabled) until you create them.

## Known limitations
- Local interpreter ≠ general AI: it composes from the catalog. Unknown nouns become a *procedural creature* with the typed name and the player is told it is an approximation. Words ≤ 4 letters only tolerate transposition typos (e.g. `csa` is not recognised).
- "Disappearing bridge", "touch the red floor" style conditions are reported as unsupported instead of faked.
- In-memory rate limits/cooldowns/presence are per server instance (fine for a single instance; use Redis/MemoryStore to scale).
- Moderation is a baseline list. In Roblox, `TextService:FilterStringAsync` is mandatory (implemented in `Main.server.luau`).
- World/profile identity is an anonymous client id in localStorage (no accounts): vote/like manipulation is only mitigated (one like per profile, must have played).

## Next exact task
1. Open `roblox/` with Rojo in Studio, fix whatever Luau analyzer reports, run the manual 2-player checklist.
2. Port NPC/vehicle/minigame engines from the catalogue into the TypeScript reference first (with tests), then to Luau.
3. Visual QA of the canvas on desktop + mobile; tune performance (see PERFORMANCE_REPORT.md).

## Commands to continue
```bash
npm install && npx drizzle-kit push
npx tsx tests/run.ts        # regenerates TEST_REPORT.md
npm run build && npm run start
```
