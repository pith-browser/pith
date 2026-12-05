# AGENTS.md

Stay small. Delete code before adding code.

## Stack & Hard Limits
- Stock Firefox (160+) via `policies.json` + `AutoConfig` (`sandbox_enabled = false`).
- Vanilla `.sys.mjs` ES modules + plain CSS + JSON only. Zero `npm`, TypeScript, bundlers, or frameworks.
- Use `ChromeUtils.importESModule` + `Services` + `IOUtils` + `PathUtils`. Never use `.jsm` or `Cu.import`.
- **Budget:** `src/` (`*.sys.mjs` + `*.css`) <= **1,000 lines**. `src/base.css` <= **40 lines**. `install/pith.cfg` <= **35 lines**. Run `./scripts/check-budget.sh` before finishing.

## Banned Forever
- No `omni.ja` patching or modifying Mozilla files.
- No custom docks, tab bars, icon packs, theme presets, shadow-DOM `<style>`, or `!important` layout/geometry overrides on `#nav-bar`, `#urlbar`, or `#sidebar-container`.
- No `nsIWebProgressListener` domain routers, no Places/frecency crawlers, no custom settings UI pages.
- No `<all_urls>` content scripts and no JS mod/plugin loaders.

## Rules
1. Prefer `policies.json` -> `defaultPref()` -> tiny CSS -> minimal JS (in that order).
2. `autoconfig.js` must use `LF` and start with a comment. `pith.cfg` must start with a comment and wrap logic in `try/catch`.
3. Scope `USER_SHEET` CSS inside `@-moz-document` (`browser.xhtml` and `about:newtab`/`about:home`/`about:preferences`/`about:settings` only).
4. Only implement the current requested stage in `SPEC.md`. Nothing extra.
