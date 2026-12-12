# THIRD-PARTY NOTICES

## Actually used (npm, web edition)
| Package | Version | License | Purpose |
|---|---|---|---|
| next, react, react-dom | 16.4.6 / 19.2.6 | MIT | app framework |
| drizzle-orm, drizzle-kit | 0.45.2 / 0.31.10 | Apache-2.0 | PostgreSQL ORM & schema push |
| pg | 8.20.0 | MIT | PostgreSQL driver |
| tailwindcss, @tailwindcss/postcss | 4.1.17 | MIT | styling |
| tsx (dev) | latest at install | MIT | run the TypeScript test runner |

No third-party code, models, textures or audio are bundled in the game client or in `roblox/`. All art is procedural (Canvas / Parts).

## Roblox ecosystem candidates — NOT vendored, NOT audited
Web access to GitHub/Marketplace was **not used in this session**, so the table below is **unverified background knowledge** and must be re-checked (license file, latest release, maintenance, security) before adding anything.

| Candidate | URL | License (to verify) | Intended purpose | Decision |
|---|---|---|---|---|
| Rojo | github.com/rojo-rbx/rojo | MPL-2.0 | project sync/build | required tool, pinned in `rokit.toml` (version unverified) |
| Wally | github.com/UpliftGames/wally | MPL-2.0 | package manager | `wally.toml` present, no deps |
| Rokit | github.com/rojo-rbx/rokit | MIT | toolchain manager | `rokit.toml` |
| StyLua / Selene | JohnnyMorganz/StyLua, Kampfkarren/selene | MPL-2.0 | format / lint | configs present |
| luau-lsp, Lune | JohnnyMorganz/luau-lsp, lune-org/lune | MIT | analysis / scripting | recommended for CI |
| ProfileStore | MadStudioRoblox/ProfileStore | MIT | session-locked data | recommended replacement for `DataService.luau` |
| Fusion | dphfox/Fusion | MIT | UI | evaluated as preferred UI lib; **not adopted** until runtime tested (client uses plain Instances) |
| Promise, Cmdr, ByteNet, jecs, TopbarPlus, ZonePlus, simplepath, RbxUtil, Nevermore, charm, vide, react-luau | various | mostly MIT | future | not adopted |

Obligations: MIT/Apache/MPL require keeping license notices when code is copied; MPL-2.0 is file-level copyleft for modified MPL files. Nothing is copied today, so no attribution is currently owed.
