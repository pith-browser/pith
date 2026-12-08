import { initWorkspaces, sweepTemps } from "resource://pith/workspaces.sys.mjs";

function loadSheets() {
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(
    Ci.nsIStyleSheetService
  );
  for (const path of [
    "resource://pith/base.css",
    "resource://pith/workspaces.css",
  ]) {
    const uri = Services.io.newURI(path);
    if (!sss.sheetRegistered(uri, sss.USER_SHEET)) {
      sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
    }
  }
}

export function initApp() {
  const locales = Services.locale.appLocalesAsBCP47;
  const source = new L10nFileSource(
    "pith",
    "app",
    locales,
    "resource://pith/l10n/{locale}/"
  );
  L10nRegistry.getInstance().registerSources([source]);
  loadSheets();
  Services.obs.addObserver(function sweep() {
    Services.obs.removeObserver(sweep, "sessionstore-windows-restored");
    sweepTemps();
  }, "sessionstore-windows-restored");
}

export function initWindow(win) {
  if (!win.toolbar?.visible || !win.gBrowser) return;
  initWorkspaces(win);
}
