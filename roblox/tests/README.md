# Roblox-side tests

Status: **not executed**. No Roblox Studio / Rojo / Luau CLI was available in the authoring environment.

Plan (see docs/ROBLOX_SETUP.md): run `rojo build -o TypeAnything.rbxl`, open it in Studio, run the
server in a Test > Local Server session with 2 players, then execute the manual checklist in
`docs/MANUAL_TEST_CHECKLIST.md`. The behaviour of the interpreter/validator/executor is specified and tested
by the TypeScript reference implementation in `/tests/run.ts` (see TEST_REPORT.md).
