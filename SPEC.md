# Pith Spec

## Stage 1 — Host & Hygiene (Current)
- `policies.json`: telemetry/AI/Pocket/onboarding off, clean New Tab, uBlock Origin + cookie/annoyances lists, Vertical Tabs, Compact Mode, Auto-PiP, HTTPS-Only, query stripping, session restore.
- `AutoConfig`: `autoconfig.js` + `pith.cfg` mapping `resource://pith/` and loading `src/main.sys.mjs`.
- `src/base.css`: subtle visual mute only.
- `scripts/`: `check-budget.sh` + `dev.sh` (`-P pith-dev --no-remote -purgecaches`).

## Stage 2 — Workspaces & Containers
- `Alt+1..9` window-scoped Workspaces, `Ctrl+Alt+1..9` move tab, `Alt+Q` MRU ping-pong.
- Default Container per Space + `Ctrl+Alt+T` auto-reaping temp container.
- Protect from hidden-tab activation traps (`TabSelect`).

## Stage 3 — Ctrl+K Palette
- Centered modal overlay in `browser.xhtml`: jump tabs across Spaces + ~8 action verbs (`Move`, `Container`, `Clean Copy URL`, `Reader`, `Mute`, `Archive`).

## Stage 4 — Silent Hygiene & Optional CSS Mods
- Safe idle tab sleeper (`discardBrowser`), 7-day auto-archive to Bookmarks, Workspace snapshot recovery.
- Optional CSS + `@media -moz-pref()` mods only (never core bloat).
