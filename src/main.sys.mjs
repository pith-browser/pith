let sheetLoaded = false;

export function initApp() {
  const locales = Services.locale.appLocalesAsBCP47;
  const source = new L10nFileSource(
    "pith",
    "app",
    locales,
    "resource://pith/l10n/{locale}/"
  );
  L10nRegistry.getInstance().registerSources([source]);
}

export function initWindow(_win) {
  if (!sheetLoaded) {
    const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(
      Ci.nsIStyleSheetService
    );
    const uri = Services.io.newURI("resource://pith/base.css");
    if (!sss.sheetRegistered(uri, sss.USER_SHEET)) {
      sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
    }
    sheetLoaded = true;
    console.log("[Pith] ready");
  }
}
