# TYPE ANYTHING! — Unlimited Reality
*Your imagination. Your reality.*

Type an idea in natural language (Portuguese, English or Spanish) and the world changes: giant cats, floating
castles guarded by dragons, rain of pizzas, lava floors, tornados, custom rules, obstacle courses…

This repository contains **two deliverables built from one design**:

| Part | Path | State |
|---|---|---|
| **Web edition (playable, verified)** — Next.js + PostgreSQL + Canvas. Runs the full RealityOS engine server-authoritatively. | `src/`, `tests/` | Built, type-checked, tested, smoke-tested over HTTP |
| **Roblox edition (Rojo + Luau)** — server/client scripts, procedural builders, DataStore + Marketplace services. | `roblox/` | Written, **never executed** (no Roblox Studio/Rojo/Luau in the authoring environment) |

> Read [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the honest list of what exists, what is verified and what is pending.

## Run the web edition
```bash
npm install
cp .env.example .env            # DATABASE_URL is required
npx drizzle-kit push            # creates tables
npm run build && npm run start  # or: npm run dev
npx tsx tests/run.ts            # corpus (399 requests) + 46 integration assertions -> TEST_REPORT.md
```
Open the app, pick a map, **Play now**, then type e.g.:
`Crie um gato gigante` → `Deixe ele gigante` → `Dê asas para ele` → `Faça ele me seguir` → `Agora transforme ele em um robô`.

Friends: choose *Friends world*, share the world code/link (`/?w=code`). Players see each other (presence polling) and share the world state.

## RealityOS in one paragraph
`moderation → language → semantic cache → local interpreter (→ optional AI) → schema validation → budget → transactional execution → report`.
The AI (optional, off by default) can only return a **versioned JSON plan** that is validated against a whitelist schema; **no generated code is ever executed**.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documents
`DEVELOPMENT_STATUS.md` · `TEST_REPORT.md` (generated) · `PERFORMANCE_REPORT.md` · `THIRD_PARTY_NOTICES.md` · `docs/ARCHITECTURE.md` (RealityOS + API reference + maps) · `docs/SECURITY.md` · `docs/ROBLOX_SETUP.md` (Windows/PowerShell install, Rojo import, gamepasses, products, publishing)
