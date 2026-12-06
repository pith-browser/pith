# Pith Spec

Untouched stock Firefox turned into a fast, quiet, keyboard-first workspace browser in under 1,000 lines of code.

## Core Pillars
1. **Untouched Host:** Firefox draws Firefox. Zero C++ fork, zero `omni.ja` patching, zero custom tab bars or CSS layout wars.
2. **Zero-Noise Defaults:** No AI, telemetry, Pocket, or onboarding—just Vertical Tabs, Auto-PiP, HTTPS-Only, query stripping, session restore, and uBlock Origin (with cookie/annoyance lists), wrapped in a minimal Pith identity.
3. **Keyboard-First Contexts:** `Alt+1..9` window-scoped Workspaces, automatic Container isolation, disposable Temp Containers, and a centered `Ctrl+K` palette.
4. **Silent Hygiene:** Quietly sleeps idle tabs, archives stale clutter to Bookmarks, and enforces a hard `<= 1,000`-line `src/` ceiling.

## Stages

### Stage 1 — Host & Hygiene (Current)
- `policies.json`: telemetry/AI/Pocket/onboarding off, clean New Tab, uBlock Origin + cookie/annoyances lists, Auto-PiP, HTTPS-Only, query stripping, session restore.
- `AutoConfig`: `autoconfig.js` + `pith.cfg` (`sidebar.verticalTabs`, `resource://pith/` mapping, loading `src/main.sys.mjs`).
- `src/base.css` + `src/logo.svg`: subtle visual mute + minimal Pith identity.
- `scripts/`: `check-budget.sh` + `dev.sh` (`-P pith-dev --no-remote -purgecaches`).

### Stage 2 — Workspaces & Containers
- `Alt+1..9` window-scoped Workspaces, `Ctrl+Alt+1..9` move tab.
- Default Container per Space + `Ctrl+Alt+T` auto-reaping temp container.
- Protect from hidden-tab activation traps (`TabSelect`).

### Stage 3 — Ctrl+K Palette
- Centered modal overlay in `browser.xhtml`: jump tabs across Spaces + ~8 action verbs (`Move`, `Container`, `Clean Copy URL`, `Reader`, `Mute`, `Archive`).

### Stage 4 — Silent Hygiene & Optional CSS Mods
- Safe idle tab sleeper (`discardBrowser`), 7-day auto-archive to Bookmarks, Workspace snapshot recovery.
- Optional CSS + `@media -moz-pref()` mods only (never core bloat).

## Scope Filter
> Does this remove invisible daily friction without rebuilding Firefox's UI or threatening our `1,000`-line ceiling?

If it needs custom docks, `<all_urls>` page scripts, or fighting Firefox's layout CSS—cut it.
