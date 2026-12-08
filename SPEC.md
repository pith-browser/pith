# Pith Spec

Untouched stock Firefox, made fast, quiet, and keyboard-first, in as little code as possible.

## Principles
1. **Stock Firefox is the host.** Firefox draws Firefox. No fork, no `omni.ja` patching, no rebuilt UI. Extend only through policies, prefs, and AutoConfig. Never modify Mozilla's files.
2. **Small is the product.** Delete before adding. Build only what was explicitly requested. Size is a feature, not a side effect.
3. **Use the lightest mechanism that works.** `policies.json`, then `defaultPref()`, then tiny CSS, then minimal JS. JS is the last resort.
4. **Quiet by default.** No AI, telemetry, Pocket, onboarding, sponsored content, or weather. Defaults do the work, so there is no settings UI.
5. **Keyboard over chrome.** Interaction happens through keys. No tab strip, dock, or switcher UI. The interface stays Firefox's own.

## Scope Filter
> Does this remove invisible daily friction without rebuilding Firefox's UI or growing the codebase?

If it needs custom docks, `<all_urls>` page scripts, or fighting Firefox's layout CSS, cut it.
