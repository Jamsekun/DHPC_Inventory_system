var fs = require("fs");
var path = require("path");
var vm = require("vm");
var html = fs.readFileSync(path.join(__dirname, "..", "site", "index.html"), "utf8");
var repairs = html.slice(html.indexOf('id="repairs"'), html.indexOf('id="history"'));
var repairForm = html.slice(html.indexOf('id="tx-form-repair"'), html.indexOf('id="tx-result"'));
if (!html.includes("leanbot-table")) throw new Error("missing leanbot table");
if (!html.includes("leanbot-pager") || !html.includes("stock-pager") || !html.includes("repairs-pager")) throw new Error("missing pager");
if (repairs.includes("repair-template-btn")) throw new Error("template is still on the repairs list");
if (!repairForm.includes("repair-template-btn")) throw new Error("template is not on the repair form");
if (!repairForm.includes(".xlsx")) throw new Error("upload does not accept xlsx");

function el(tag) {
  var node = {
    tag: tag,
    className: "",
    children: [],
    hidden: false,
    textContent: "",
    style: {},
    attributes: {},
    appendChild: function (child) { this.children.push(child); return child; },
    setAttribute: function (name, value) { this.attributes[name] = value; },
    getAttribute: function (name) { return this.attributes[name]; },
    addEventListener: function () {},
    closest: function () { return null; },
    classList: {
      toggle: function () {},
      add: function () {},
      remove: function () {},
      contains: function () { return false; }
    },
    getBoundingClientRect: function () { return { top: 0, left: 0, width: 0, height: 0 }; },
    removeAttribute: function (name) { delete this.attributes[name]; }
  };
  Object.defineProperty(node, "textContent", {
    get: function () { return node._text || ""; },
    set: function (value) { node._text = value; node.children = []; }
  });
  return node;
}

var ids = {};
var document = {
  getElementById: function (id) { return ids[id] || (ids[id] = el("div")); },
  createElement: function (tag) { return el(tag); },
  createTextNode: function (text) { var node = el("text"); node.textContent = text; return node; },
  querySelector: function () { return el("meta"); },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  documentElement: { setAttribute: function () {}, getAttribute: function () { return "light"; } },
  body: el("body")
};
["notice", "overview-insight", "inventory-insight", "repairs-insight", "stats", "leanbot-table", "inventory-table", "repairs-table", "leanbot-pager", "stock-pager", "repairs-pager", "inventory-count", "repairs-count", "year-filter", "year-filter-field", "kit-filter", "version-filter", "leanbot-serial", "category-filter", "status-filter", "visit-filter", "repair-from", "repair-to", "history-kit", "history-version", "history-serial", "history-results", "history-timeline", "history-pager", "search", "theme-btn", "menu-btn", "backdrop", "repair-template-btn", "repair-upload", "repair-damage-ack", "monthly-download-btn", "monthly-notice", "chart-category", "chart-months", "chart-faults", "location-filter", "acquired-from", "acquired-to", "leanbot-advanced-filters", "leanbot-view-toggle"].forEach(function (id) {
  var node = el("div");
  node.id = id;
  node.appendChild = function (child) { this.children.push(child); return child; };
  if (id.indexOf("filter") !== -1 || id === "history-kit" || id === "status-filter" || id === "category-filter") {
    node.options = [];
    node.appendChild = function (child) { this.options.push(child); this.children.push(child); return child; };
  }
  ids[id] = node;
});
document.querySelectorAll = function (selector) {
  if (selector === ".chart-frame") return [];
  if (selector === ".section-nav a") return [];
  if (selector.indexOf("svg") !== -1) return [];
  return [];
};

var context = {
  window: {},
  document: document,
  localStorage: { getItem: function () { return null; }, setItem: function () {} },
  URL: { createObjectURL: function () { return "blob:test"; }, revokeObjectURL: function () {} },
  Blob: function () {},
  FileReader: function () {},
  fetch: function () {},
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  addEventListener: function () {},
  matchMedia: function () { return { matches: false, addEventListener: function () {} }; },
  getComputedStyle: function () { return {}; }
};
context.window = context;
context.global = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "site", "js", "data.js"), "utf8"), context, { filename: "data.js" });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "site", "js", "repair-bulk.js"), "utf8"), context, { filename: "repair-bulk.js" });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "site", "js", "monthly-report.js"), "utf8"), context, { filename: "monthly-report.js" });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "site", "js", "app.js"), "utf8"), context, { filename: "app.js" });

function textOf(node) {
  var own = node._text || "";
  return own + (node.children || []).map(textOf).join(" ");
}
var insight = textOf(ids["overview-insight"]);
if (insight.indexOf("5 Leanbots are deployable") === -1) throw new Error("overview insight: " + insight);
var serials = ids["leanbot-table"].children.filter(function (node) { return node.className === "data-row"; });
if (serials.length !== 10) throw new Error("expected first page of 10 leanbots, got " + serials.length);
var stock = ids["inventory-table"].children.filter(function (node) { return node.className === "data-row"; });
if (stock.length !== 10) throw new Error("expected first page of 10 stock rows, got " + stock.length);
var pager = textOf(ids["leanbot-pager"]);
if (pager.indexOf("1\u201310 of 16") === -1 && pager.indexOf("1-10 of 16") === -1) throw new Error("pager text: " + pager);
function pagerIcon(host, label) {
  var match = (host.children || []).filter(function (node) {
    return node.tag === "button" && node.getAttribute("aria-label") === label;
  })[0];
  if (!match) throw new Error("pager missing " + label);
  if (match._text) throw new Error(label + " still shows text");
  var glyph = (match.children || [])[0];
  return glyph && glyph.getAttribute("data-lucide");
}
["leanbot-pager", "stock-pager", "repairs-pager", "history-pager"].forEach(function (id) {
  var left = pagerIcon(ids[id], "Back");
  var right = pagerIcon(ids[id], "Next");
  if (left !== "chevron-left" || right !== "chevron-right") throw new Error(id + " icons: " + left + " " + right);
});
var historyPager = textOf(ids["history-pager"]);
if (historyPager.indexOf("1\u201310 of 16") === -1 && historyPager.indexOf("1-10 of 16") === -1) throw new Error("history pager: " + historyPager);
var reportInsight = textOf(ids["report-insight"]);
if (reportInsight.indexOf("available and complete") === -1) throw new Error("report insight: " + reportInsight);
var reportRows = ids["report-table"].children.filter(function (node) { return node.className === "data-row"; });
if (!reportRows.length) throw new Error("report preview table is empty");
var slices = context.DHPC_DEPLOYED_LOCATIONS();
var optimus = slices.labels.indexOf("Optimus Office");
if (optimus === -1 || slices.values[optimus] !== 3) throw new Error("location pie: " + JSON.stringify(slices));
if (slices.labels.indexOf("No location") !== -1) throw new Error("units without a school were counted");
console.log("page checks passed");
console.log(insight);
console.log(reportInsight);
