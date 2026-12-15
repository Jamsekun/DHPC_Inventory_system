/* Both sheet pairs live here. Shared page files read this object and do not name a spreadsheet or a web app. */
window.DHPC_CONFIG = {
  defaultEnv: "live",
  targets: {
    test: {
      envLabel: "test spreadsheet",
      spreadsheetId: "1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU",
      webAppUrl: "https://script.google.com/macros/s/AKfycbxboKbDq07NMvgMrvUbQ6DQGgA88X1PRIKVC5N1RDtRI8D1nyE7ua8Z9CVs_IILhb9o7w/exec"
    },
    live: {
      envLabel: "live spreadsheet",
      spreadsheetId: "1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro",
      webAppUrl: "https://script.google.com/macros/s/AKfycbx-bYbLaUXbrlsI8MSbRfnMh1T1hq711BnJIZKm6lwA4UFxiWLWzZs2fvZe8uEPyGDPVQ/exec"
    }
  }
};

(function () {
  var KEY = "dhpc-sheet-target";

  function apply(name) {
    var targets = window.DHPC_CONFIG.targets || {};
    var env = targets[name] ? name : (window.DHPC_CONFIG.defaultEnv || "live");
    var target = targets[env] || {};
    window.DHPC_CONFIG.env = env;
    window.DHPC_CONFIG.envLabel = target.envLabel || "";
    window.DHPC_CONFIG.spreadsheetId = target.spreadsheetId || "";
    window.DHPC_CONFIG.webAppUrl = target.webAppUrl || "";
    return env;
  }

  window.DHPC_SHEET_TARGET = {
    current: function () { return window.DHPC_CONFIG.env; },
    apply: function (name) {
      var env = apply(name);
      try { localStorage.setItem(KEY, env); } catch (e) {}
      return env;
    }
  };

  var saved = "";
  try { saved = localStorage.getItem(KEY) || ""; } catch (e) {}
  apply(saved || window.DHPC_CONFIG.defaultEnv);
})();
