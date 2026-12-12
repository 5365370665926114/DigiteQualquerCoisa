# ROBLOX SETUP (Windows / PowerShell) — 🟡 untested path

## 1. Tools
```powershell
winget install --id Rojo.Rojo -e         # or use Rokit: https://github.com/rojo-rbx/rokit
cd roblox
rokit install                              # reads rokit.toml (verify/pin versions first!)
rojo plugin install                        # installs the Studio plugin
stylua src ; selene src                    # format + lint
```
## 2. Build / sync
```powershell
rojo build -o TypeAnything.rbxlx           # creates a place file
rojo serve                                 # then click "Connect" in the Studio Rojo plugin
```
Open Studio → Game Settings → Security: enable **Studio Access to API Services** (DataStores in Studio) and verify `StreamingEnabled`.

## 3. Gamepasses & Developer Products (do this in the Creator Hub, **after publishing the experience**)
1. Create each pass/product with the names in `roblox/src/shared/Config/GameConfig.luau` (prices are suggestions).
2. Paste the real numeric IDs into `GameConfig.Gamepasses.*.id` / `DeveloperProducts.*.id`. `0` = disabled (button does nothing, nothing is granted).
3. Test with a secondary account / Studio test purchases. Receipts are idempotent (`PurchaseId` stored in the profile before granting).

## 4. Publish checklist
- Complete the experience questionnaire (age rating, AI-generated content disclosure if you enable the AI tier).
- Keep `TextService:FilterStringAsync` in `Main.server.luau`; do not display raw player text to others without filtering.
- Run the manual 2-player checklist: spawn/modify/undo, weather, gravity, flight attribute, rate limit, cooldown, leave/rejoin (data persists), receipt replay.
- **Never** put AI keys in Roblox: if you want the AI tier on Roblox, call the web backend (`HttpService`, server only) which holds the key.
