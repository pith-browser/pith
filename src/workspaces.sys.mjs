import { ContextualIdentityService } from "moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs";
import { PrivateBrowsingUtils } from "resource://gre/modules/PrivateBrowsingUtils.sys.mjs";

const KEY = "pith.space";
const PREF = "pith.spaceContainers";
const TEMP_PREF = "pith.tempContainers";

const temps = () => {
  try { return new Set(JSON.parse(Services.prefs.getStringPref(TEMP_PREF, "[]"))); }
  catch { return new Set(); }
};
const saveTemps = (s) => Services.prefs.setStringPref(TEMP_PREF, JSON.stringify([...s]));
const inUse = (id, skip) =>
  [...Services.wm.getEnumerator("navigator:browser")].some(
    (w) => !w.closed && w.gBrowser?.tabs.some((t) => t !== skip && Number(t.getAttribute("usercontextid")) === id)
  );
const reap = (pred) => {
  const s = temps();
  for (const id of [...s]) {
    if (!pred(id)) continue;
    if (ContextualIdentityService.getPublicIdentityFromId(id)) ContextualIdentityService.remove(id);
    s.delete(id);
  }
  saveTemps(s);
};
export function sweepTemps() {
  const s = temps();
  if (!s.size) return;
  for (const w of Services.wm.getEnumerator("navigator:browser")) {
    for (const t of [...(w.gBrowser?.tabs ?? [])]) {
      if (!s.has(Number(t.getAttribute("usercontextid")))) continue;
      if (w.gBrowser.tabs.length === 1) w.gBrowser.addTrustedTab("about:newtab");
      w.gBrowser.removeTab(t);
    }
  }
  reap(() => true);
}

function spaceOf(SessionStore, tab) {
  return SessionStore.getCustomTabValue(tab, KEY) || "1";
}

function activeSpace(SessionStore, win) {
  return SessionStore.getCustomWindowValue(win, KEY) || "1";
}

function getBindings() {
  try {
    return JSON.parse(Services.prefs.getStringPref(PREF, "{}"));
  } catch {
    return {};
  }
}

function boundContainer(space) {
  const id = Number(getBindings()[space]);
  return id && ContextualIdentityService.getPublicIdentityFromId(id) ? id : 0;
}

export function initWorkspaces(win) {
  const { gBrowser, SessionStore, document } = win;
  const isPrivate = PrivateBrowsingUtils.isWindowPrivate(win);
  const lastTab = new Map();
  let switching = false;

  if (!isPrivate) {
    const origAddTab = gBrowser.addTab.bind(gBrowser);
    gBrowser.addTab = (uri, params = {}) => {
      if (
        params.userContextId === undefined &&
        !params.openerBrowser &&
        !params.skipLoad
      ) {
        const uci = boundContainer(activeSpace(SessionStore, win));
        if (uci) params = { ...params, userContextId: uci };
      }
      return origAddTab(uri, params);
    };
  }

  const badge = document.createXULElement("label");
  badge.id = "pith-space";
  const navBar = document.getElementById("nav-bar");
  if (navBar) navBar.prepend(badge);

  function sync(target = activeSpace(SessionStore, win)) {
    for (const tab of gBrowser.tabs) {
      if (tab.pinned) continue;
      if (spaceOf(SessionStore, tab) === target) gBrowser.showTab(tab);
      else if (tab !== gBrowser.selectedTab) gBrowser.hideTab(tab);
    }
    document.documentElement.dataset.pithSpace = target;
    const uci = isPrivate ? 0 : boundContainer(target);
    badge.value = uci
      ? `${target} · ${ContextualIdentityService.getUserContextLabel(uci)}`
      : target;
  }

  function toggleBind() {
    if (isPrivate) return;
    const space = activeSpace(SessionStore, win);
    const tabUci =
      Number(gBrowser.selectedTab.getAttribute("usercontextid")) || 0;
    if (tabUci && temps().has(tabUci)) return;
    const map = getBindings();
    if (!tabUci || Number(map[space]) === tabUci) delete map[space];
    else map[space] = tabUci;
    Services.prefs.setStringPref(PREF, JSON.stringify(map));
    sync(space);
  }

  function openTempTab() {
    if (isPrivate) return;
    const { userContextId } = ContextualIdentityService.create("Temp", "circle", "purple");
    const s = temps();
    s.add(userContextId);
    saveTemps(s);
    gBrowser.selectedTab = gBrowser.addTrustedTab("about:newtab", { userContextId });
  }

  function switchSpace(target) {
    const cur = activeSpace(SessionStore, win);
    if (cur === target && !gBrowser.selectedTab.hidden) return;
    switching = true;
    try {
      if (!gBrowser.selectedTab.pinned) lastTab.set(cur, gBrowser.selectedTab);

      let next = lastTab.get(target);
      if (
        !next ||
        next.closing ||
        !next.parentNode ||
        spaceOf(SessionStore, next) !== target
      ) {
        next = gBrowser.tabs.find(
          (t) => !t.pinned && spaceOf(SessionStore, t) === target
        );
      }

      SessionStore.setCustomWindowValue(win, KEY, target);
      if (!next) {
        next = gBrowser.addTrustedTab("about:newtab");
        SessionStore.setCustomTabValue(next, KEY, target);
      }

      gBrowser.showTab(next);
      gBrowser.selectedTab = next;
      sync(target);
    } finally {
      switching = false;
    }
  }

  function moveTab(tab, target) {
    if (!tab || tab.pinned || spaceOf(SessionStore, tab) === target) return;
    const cur = activeSpace(SessionStore, win);
    if (tab === gBrowser.selectedTab) {
      let fallback = gBrowser.tabs.find(
        (t) => t !== tab && !t.pinned && spaceOf(SessionStore, t) === cur
      );
      if (!fallback) {
        fallback = gBrowser.addTrustedTab("about:newtab");
        SessionStore.setCustomTabValue(fallback, KEY, cur);
      }
      gBrowser.showTab(fallback);
      gBrowser.selectedTab = fallback;
    }
    SessionStore.setCustomTabValue(tab, KEY, target);
    if (target !== cur) gBrowser.hideTab(tab);
  }

  const tc = gBrowser.tabContainer;
  tc.addEventListener("TabOpen", (e) => {
    const tab = e.target;
    if (!tab.pinned && !SessionStore.getCustomTabValue(tab, KEY)) {
      SessionStore.setCustomTabValue(tab, KEY, activeSpace(SessionStore, win));
    }
  });

  tc.addEventListener("TabClose", (e) => {
    const id = Number(e.target.getAttribute("usercontextid"));
    if (id && temps().has(id) && !inUse(id, e.target)) reap((x) => x === id);
  });

  tc.addEventListener("SSTabRestoring", (e) => {
    const tab = e.target;
    if (tab.pinned) return;
    const cur = activeSpace(SessionStore, win);
    if (spaceOf(SessionStore, tab) === cur) gBrowser.showTab(tab);
    else if (tab !== gBrowser.selectedTab) gBrowser.hideTab(tab);
    else switchSpace(spaceOf(SessionStore, tab));
  });

  tc.addEventListener("TabSelect", (e) => {
    if (switching || e.target.pinned) return;
    const space = spaceOf(SessionStore, e.target);
    if (e.target.hidden || space !== activeSpace(SessionStore, win)) {
      switchSpace(space);
    }
  });

  win.addEventListener("SSWindowRestored", () => sync());

  if (!isPrivate) {
    const onPref = () => sync();
    Services.prefs.addObserver(PREF, onPref);
    win.addEventListener("unload", () => Services.prefs.removeObserver(PREF, onPref));
  }

  const key = (name, def = "") =>
    Services.prefs.getStringPref(`pith.key.${name}`, def);

  win.addEventListener(
    "keydown",
    (e) => {
      const mods = ["ctrl", "alt", "shift", "meta"].filter((m) => e[`${m}Key`]);
      if (!mods.length) return;
      const digit = /^Digit[1-9]$/.test(e.code);
      const exact = [...mods, e.code].join("+");
      const generic = [...mods, "Digit"].join("+");
      const n = e.code.slice(-1);

      let run;
      if (exact === key("bind")) run = toggleBind;
      else if (exact === key("temp", "alt+shift+KeyT")) run = openTempTab;
      else if (digit && generic === key("move")) {
        run = () => moveTab(gBrowser.selectedTab, n);
      } else if (digit && generic === key("switch")) {
        run = () => switchSpace(n);
      }
      if (!run) return;

      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) run();
    },
    true
  );

  let unloading = false;
  const unloadTimer = win.setInterval(async () => {
    const mins = Services.prefs.getIntPref("pith.unloadMinutes", 0);
    if (mins <= 0 || unloading) return;
    unloading = true;
    try {
      const cur = activeSpace(SessionStore, win);
      const cutoff = Date.now() - mins * 60_000;
      const busy = (t) =>
        t.pinned || t.selected || t.pending || t.closing || !t.parentNode ||
        t.soundPlaying || t.hasAttribute("pictureinpicture") || t.hasAttribute("sharing");
      for (const t of [...gBrowser.tabs]) {
        if (win.closed) return;
        if (busy(t) || spaceOf(SessionStore, t) === cur || t.lastAccessed > cutoff) continue;
        try {
          await gBrowser.prepareDiscardBrowser(t);
          if (!win.closed && !busy(t)) gBrowser.discardBrowser(t);
        } catch {}
      }
    } finally { unloading = false; }
  }, 60_000);
  win.addEventListener("unload", () => win.clearInterval(unloadTimer));

  sync();
}
