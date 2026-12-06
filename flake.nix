{
  inputs.nixpkgs.url = "nixpkgs";
  outputs = { nixpkgs, ... }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAllSystems = nixpkgs.lib.genAttrs systems;
    in {
      packages = forAllSystems (system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          desktop = pkgs.makeDesktopItem {
            name = "pith";
            desktopName = "Pith";
            exec = "pith %U";
            icon = "pith";
            startupWMClass = "pith";
            categories = [ "Network" "WebBrowser" ];
          };
          ff = pkgs.wrapFirefox pkgs.firefox-unwrapped {
            wmClass = "pith";
            extraAutoConfig = ''pref("general.config.sandbox_enabled", false);'';
            extraPolicies = (builtins.fromJSON (builtins.readFile ./install/distribution/policies.json)).policies;
            extraPrefs = builtins.readFile ./install/pith.cfg;
          };
        in {
          default = ff.overrideAttrs (old: {
            buildCommand = old.buildCommand + ''
              ln -s ${./src} $out/lib/firefox/pith
              ln -s $out/bin/firefox $out/bin/pith
              cp ${desktop}/share/applications/pith.desktop $out/share/applications/
              install -Dm644 ${./src/logo.svg} $out/share/icons/hicolor/scalable/apps/pith.svg
            '';
          });
        });
    };
}
