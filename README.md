# Pith

An invisible, keyboard-first layer for untouched stock Firefox.

- Zero fork, zero `omni.ja` patching, zero UI rebuilds (`<= 1,000` lines total)
- Clean, zero-AI, ad-blocked defaults via `policies.json`
- Keyboard Workspaces (`Alt+1..9`, `Alt+Shift+1..9`), per-space Container binding (`Alt+Shift+C`; tabs keep the identity they were born with), and disposable Temp Containers (`Alt+Shift+T`, live until their last tab closes; not undo-restorable) via `AutoConfig`

## Custom Keys
Set `pith.key.bind`, `pith.key.temp`, `pith.key.compact`, `pith.key.switch`, or `pith.key.move` in `about:config` (as strings). Format: modifiers in the order `ctrl+alt+shift+meta`, then a `KeyboardEvent.code` name (e.g. `ctrl+shift+Digit6`). `switch` and `move` use the literal `Digit` for `1-9` (e.g. `ctrl+Digit`).

## Tab Unloading & Auto-Archive
Inactive tabs unload after `pith.unloadMinutes` (default `60`, `0` = off) and archive into the native **Pith Archive** folder under Other Bookmarks after `pith.archiveHours` (default `0` = off; set in `about:config`), skipping pinned, audio, Picture-in-Picture, WebRTC, and unsaved-form tabs.

## Non-Goals
No custom tab strips, no icon packs, no `<all_urls>` page scripts, no JS mod loader.

## Dev
Run `./scripts/dev.sh` to launch an isolated `pith-dev` Firefox profile.
