import { ContextualIdentityService } from "moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs";
import { PlacesUtils } from "resource://gre/modules/PlacesUtils.sys.mjs";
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
    (w) => w !== skip && !w.closed && w.gBrowser?.tabs.some((t) => t !== skip && Number(t.getAttribute("usercontextid")) === id)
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
export function sweepTemps(skip) {
  if (temps().size) reap((id) => !inUse(id, skip));
}

const ARCHIVE_PREF = "pith.archiveFolderGuid";
let archiveTask = null;
const archiveFolder = () => (archiveTask ??= (async () => {
  const { bookmarks } = PlacesUtils;
  const saved = Services.prefs.getStringPref(ARCHIVE_PREF, "");
  if (saved && (await bookmarks.fetch(saved).catch(() => null))?.type === bookmarks.TYPE_FOLDER) return saved;
  const hit = (await bookmarks.search({ title: "Pith Archive" })).find((b) => b.type === bookmarks.TYPE_FOLDER);
  const { guid } = hit || await bookmarks.insert({ parentGuid: bookmarks.unfiledGuid, type: bookmarks.TYPE_FOLDER, title: "Pith Archive" });
  Services.prefs.setStringPref(ARCHIVE_PREF, guid);
  return guid;
})().finally(() => { archiveTask = null; }));
const archiveUrl = (t) => {
  const uri = t.linkedBrowser?.currentURI;
  let s = uri?.spec || "";
  if (uri?.scheme === "about" && uri.filePath === "reader") {
    try { s = new URL(s).searchParams.get("url") || ""; } catch { return ""; }
  }
  return /^https?:\/\//i.test(s) ? s : "";
};
const unsaved = (t) => Boolean(t.linkedPanel && (t.linkedBrowser?.browsingContext?.getAllBrowsingContextsInSubtree?.() ?? [t.linkedBrowser?.browsingContext]).some((c) => c?.currentWindowGlobal?.hasBeforeUnload));
async function saveArchive(parentGuid, url, title) {
  let seen = false;
  await PlacesUtils.bookmarks.fetch({ url }, (b) => { if (b.parentGuid === parentGuid) seen = true; });
  if (!seen) await PlacesUtils.bookmarks.insert({ parentGuid, index: 0, url, title });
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

  const badge = document.createElementNS("http://www.w3.org/1999/xhtml", "span");
  badge.id = "pith-space";
  badge.setAttribute("overflows", "false");
  const placeBadge = () => {
    const anchor =
      document.getElementById("stop-reload-button") ||
      document.getElementById("forward-button") ||
      document.getElementById("back-button");
    if (anchor) anchor.after(badge);
    else document.getElementById("nav-bar")?.prepend(badge);
  };
  placeBadge();
  win.addEventListener("aftercustomization", placeBadge);

  function sync(target = activeSpace(SessionStore, win)) {
    for (const tab of gBrowser.tabs) {
      if (tab.pinned) continue;
      if (spaceOf(SessionStore, tab) === target) gBrowser.showTab(tab);
      else if (tab !== gBrowser.selectedTab) gBrowser.hideTab(tab);
    }
    document.documentElement.dataset.pithSpace = target;
    const uci = isPrivate ? 0 : boundContainer(target);
    const id = uci ? ContextualIdentityService.getPublicIdentityFromId(uci) : null;
    badge.className = id ? `identity-color-${id.color}` : "";
    badge.textContent = uci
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
    win.gURLBar.focus();
  }

  function pickTab(space, exclude) {
    return (
      gBrowser.tabs.find(
        (t) =>
          t !== exclude &&
          !t.pinned &&
          !t.group?.collapsed &&
          spaceOf(SessionStore, t) === space
      ) ||
      gBrowser.tabs.find(
        (t) => t !== exclude && !t.pinned && spaceOf(SessionStore, t) === space
      )
    );
  }

  function leaveSelected(tab, cur) {
    if (tab !== gBrowser.selectedTab) return;
    let fallback = pickTab(cur, tab);
    if (!fallback) {
      fallback = gBrowser.addTrustedTab("about:newtab");
      SessionStore.setCustomTabValue(fallback, KEY, cur);
    }
    gBrowser.showTab(fallback);
    gBrowser.selectedTab = fallback;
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
        next = pickTab(target);
      }

      SessionStore.setCustomWindowValue(win, KEY, target);
      const isNew = !next;
      if (isNew) {
        next = gBrowser.addTrustedTab("about:newtab");
        SessionStore.setCustomTabValue(next, KEY, target);
      }

      gBrowser.showTab(next);
      gBrowser.selectedTab = next;
      sync(target);
      if (isNew) win.gURLBar.focus();
    } finally {
      switching = false;
    }
  }

  function moveTabs(target) {
    const cur = activeSpace(SessionStore, win);
    const raw = gBrowser.selectedTabs?.length ? [...gBrowser.selectedTabs] : [gBrowser.selectedTab];
    const tabs = raw.filter((t) => t && !t.pinned && spaceOf(SessionStore, t) !== target);
    if (!tabs.length) return;
    for (const t of tabs) {
      if (t.group) gBrowser.ungroupTab(t);
      SessionStore.setCustomTabValue(t, KEY, target);
    }
    if (tabs.includes(gBrowser.selectedTab)) leaveSelected(gBrowser.selectedTab, cur);
    gBrowser.clearMultiSelectedTabs?.();
    if (target !== cur) for (const t of tabs) gBrowser.hideTab(t);
  }

  const tc = gBrowser.tabContainer;
  tc.addEventListener("TabOpen", (e) => {
    const tab = e.target;
    if (!tab.pinned && !SessionStore.getCustomTabValue(tab, KEY)) {
      SessionStore.setCustomTabValue(tab, KEY, activeSpace(SessionStore, win));
    }
  });

  tc.addEventListener("TabUnpinned", (e) => {
    SessionStore.setCustomTabValue(e.target, KEY, activeSpace(SessionStore, win));
  });

  tc.addEventListener("TabGrouped", (e) => {
    const tab = e.detail;
    const peer = e.target.tabs?.find((t) => t !== tab);
    if (!tab || tab.pinned || !peer) return;
    const target = spaceOf(SessionStore, peer);
    if (spaceOf(SessionStore, tab) === target) return;
    const cur = activeSpace(SessionStore, win);
    if (target !== cur) leaveSelected(tab, cur);
    SessionStore.setCustomTabValue(tab, KEY, target);
    if (target !== cur) gBrowser.hideTab(tab);
    else gBrowser.showTab(tab);
  });

  tc.addEventListener("TabClose", (e) => {
    if (e.detail?.adoptedBy) return;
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
  win.addEventListener("unload", () => {
    if (
      !Services.startup.shuttingDown &&
      [...Services.wm.getEnumerator("navigator:browser")].some((w) => w !== win && !w.closed)
    ) {
      sweepTemps(win);
    }
  });

  if (!isPrivate) {
    const onPref = () => sync();
    Services.prefs.addObserver(PREF, onPref);
    win.addEventListener("unload", () => Services.prefs.removeObserver(PREF, onPref));
  }

  const key = (name) => Services.prefs.getStringPref(`pith.key.${name}`, "");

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
      else if (exact === key("temp")) run = openTempTab;
      else if (exact === key("compact")) run = () => document.documentElement.toggleAttribute("pith-compact");
      else if (digit && generic === key("move")) {
        run = () => moveTabs(n);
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

  let ready = !SessionStore.promiseAllWindowsRestored, sweeping = false;
  SessionStore.promiseAllWindowsRestored?.then(() => { ready = true; });
  const sweepTimer = win.setInterval(async () => {
    const mins = Services.prefs.getIntPref("pith.unloadMinutes", 0);
    const hrs = isPrivate ? 0 : Services.prefs.getIntPref("pith.archiveHours", 0);
    if (!ready || sweeping || win.closed || (mins <= 0 && hrs <= 0)) return;
    sweeping = true;
    try {
      const now = Date.now(), uCut = mins > 0 ? now - mins * 60_000 : 0, aCut = hrs > 0 ? now - hrs * 3_600_000 : 0;
      const busy = (t) =>
        t.pinned || t.selected || t.multiselected || t.closing || !t.parentNode ||
        t.soundPlaying || t.hasAttribute("pictureinpicture") || t.hasAttribute("sharing");
      const ok = (t) => !win.closed && !busy(t);
      let folder = null;
      for (const t of [...gBrowser.tabs]) {
        if (win.closed) return;
        if (!ok(t) || !t.lastAccessed) continue;
        if (aCut && t.lastAccessed <= aCut) {
          const url = archiveUrl(t);
          if (url && !unsaved(t)) {
            try {
              folder ??= await archiveFolder();
              if (!ok(t) || archiveUrl(t) !== url || unsaved(t)) continue;
              await saveArchive(folder, url, (t.label || url).trim());
              if (ok(t) && archiveUrl(t) === url && !unsaved(t)) gBrowser.removeTab(t, { animate: false });
            } catch (err) { Cu.reportError(err); }
            continue;
          }
        }
        if (uCut && t.linkedPanel && !t.pending && t.lastAccessed <= uCut) {
          try {
            await gBrowser.prepareDiscardBrowser(t);
            if (ok(t) && t.linkedPanel && !t.pending) gBrowser.discardBrowser(t);
          } catch {}
        }
      }
    } finally { sweeping = false; }
  }, 60_000);
  win.addEventListener("unload", () => win.clearInterval(sweepTimer));

  sync();
}
