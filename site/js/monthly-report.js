/* Sample monthly report as CSV. Counts only figures already on the page.
   It does not write MONTHLY_REPORT and it does not invent a delivery total. */
(function (root) {
  var COLUMNS = ["Month", "Report Kind", "Generated At", "Section", "Label", "Detail", "Value", "Unit"];

  function csvEscape(value) {
    var text = String(value == null ? "" : value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function pad(value) {
    var text = String(value);
    return text.length < 2 ? "0" + text : text;
  }

  function monthKey(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1);
  }

  function previewMonthlyReport(data) {
    var units = (data && data.leanbots) || [];
    var groups = {};
    var summary = {
      total: units.length,
      functional: 0,
      defective: 0,
      incomplete: 0,
      unrecorded: 0,
      deployableComplete: 0,
      rows: []
    };
    units.forEach(function (unit) {
      var condition = unit.overallCondition || "";
      if (condition === "Functional") summary.functional += 1;
      else if (condition === "Defective") summary.defective += 1;
      else if (condition === "Incomplete") summary.incomplete += 1;
      else summary.unrecorded += 1;
      if (condition !== "Functional") return;
      if (unit.deployability === "Deployable") summary.deployableComplete += 1;
      var version = unit.version || "Unrecorded version";
      var kit = unit.kitType || "Unrecorded kit type";
      var key = version + "\n" + kit;
      if (!groups[key]) groups[key] = { version: version, kit: kit, count: 0 };
      groups[key].count += 1;
    });
    summary.rows = Object.keys(groups).sort().map(function (key) { return groups[key]; });
    return summary;
  }

  function buildMonthlyReportCsv(data, generatedAt) {
    var source = data || {};
    var date = generatedAt || new Date();
    var month = monthKey(date);
    var stamp = date.toISOString();
    var lines = [COLUMNS.map(csvEscape).join(",")];

    function add(section, label, detail, value, unit) {
      lines.push([month, "Sample", stamp, section, label, detail, value, unit || ""].map(csvEscape).join(","));
    }

    add("Note", "Source", "Labeled sample on the page. This file does not write MONTHLY_REPORT.", "", "");

    var byKit = {};
    (source.leanbots || []).forEach(function (unit) {
      var kit = unit.kitType || "Unrecorded kit type";
      var version = unit.version || "Unrecorded version";
      var key = kit + "\n" + version;
      byKit[key] = (byKit[key] || 0) + 1;
    });
    Object.keys(byKit).sort().forEach(function (key) {
      var parts = key.split("\n");
      add("Leanbots", "Total by kit type and version", parts[0] + " " + parts[1], byKit[key], "Leanbots");
    });
    if (!Object.keys(byKit).length) {
      add("Leanbots", "Total by kit type and version", "No sample Leanbots on the page", 0, "Leanbots");
    }

    var preview = previewMonthlyReport(source);
    preview.rows.forEach(function (row) {
      add("Leanbots", "Available and complete", row.kit + " " + row.version, row.count, "Leanbots");
    });
    add("Leanbots", "Available and complete", "Functional units", preview.functional, "Leanbots");
    add("Leanbots", "Left out", "Defective", preview.defective, "Leanbots");
    add("Leanbots", "Left out", "Incomplete", preview.incomplete, "Leanbots");
    if (preview.unrecorded) {
      add("Leanbots", "Left out", "Condition unrecorded", preview.unrecorded, "Leanbots");
    }

    var repairCounts = { "Pending": 0, "In progress": 0, "Fixed": 0, "Unrepairable": 0 };
    (source.repairs || []).forEach(function (row) {
      if (Object.prototype.hasOwnProperty.call(repairCounts, row.status)) repairCounts[row.status] += 1;
    });
    add("Repairs", "Still under maintenance", "Pending or in progress", repairCounts.Pending + repairCounts["In progress"], "repairs");
    add("Repairs", "Repaired", "Fixed in the sample", repairCounts.Fixed, "repairs");
    add("Repairs", "Unrepairable", "Marked unrepairable in the sample", repairCounts.Unrepairable, "repairs");

    var categories = {};
    (source.inventory || []).forEach(function (item) {
      var name = item.category || "Uncategorized";
      if (!categories[name]) categories[name] = { qty: 0, low: 0, out: 0 };
      var qty = Number(item.qty) || 0;
      categories[name].qty += qty;
      if (qty === 0) categories[name].out += 1;
      else if (qty <= (Number(item.reorder) || 0)) categories[name].low += 1;
    });
    Object.keys(categories).sort().forEach(function (name) {
      add("Materials", "Quantity on hand", name, categories[name].qty, "units");
      add("Materials", "Low stock", name, categories[name].low, "items");
      add("Materials", "Out of stock", name, categories[name].out, "items");
    });

    return lines.join("\n") + "\n";
  }

  function filename(generatedAt) {
    var date = generatedAt || new Date();
    return "dhpc-monthly-report-" + monthKey(date) + ".csv";
  }

  var api = {
    columns: COLUMNS,
    previewMonthlyReport: previewMonthlyReport,
    buildMonthlyReportCsv: buildMonthlyReportCsv,
    filename: filename
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DHPC_MONTHLY = api;
})(typeof window !== "undefined" ? window : global);
