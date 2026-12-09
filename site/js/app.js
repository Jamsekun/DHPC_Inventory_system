/* Renders cards, tables, and chart data from window.DHPC_DATA. */
(function () {
  var data = window.DHPC_DATA || { inventory: [], repairs: [], notice: "No data file loaded." };
  var STOCK_RANK = { "Out": 0, "Low": 1, "In stock": 2 };
  var REPAIR_RANK = { "Pending": 0, "In progress": 1, "Fixed": 2, "Unrepairable": 3 };
  var PILL = {
    "In stock": "pill-ok",
    "Low": "pill-warn",
    "Out": "pill-bad",
    "Pending": "pill-warn",
    "In progress": "pill-info",
    "Fixed": "pill-ok",
    "Unrepairable": "pill-bad"
  };
  var state = {
    query: "",
    category: "",
    repairStatus: "",
    inventorySort: { key: "name", dir: 1 },
    repairSort: { key: "dateIn", dir: -1 }
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function parseDate(iso) {
    if (!iso) return null;
    var parts = String(iso).split("-");
    if (parts.length < 3) return null;
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function inMonth(iso, monthDate) {
    var date = parseDate(iso);
    if (!date) return false;
    return date.getFullYear() === monthDate.getFullYear() && date.getMonth() === monthDate.getMonth();
  }

  function formatDate(iso) {
    var date = parseDate(iso);
    if (!date) return "—";
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function stockStatus(item) {
    var qty = Number(item.qty) || 0;
    var reorder = Number(item.reorder) || 0;
    if (qty <= 0) return "Out";
    if (qty <= reorder) return "Low";
    return "In stock";
  }

  function trendLine(current, previous) {
    if (!previous) {
      return current ? "No prior month to compare" : "Same as last month";
    }
    var pct = Math.round(((current - previous) / previous) * 100);
    if (pct === 0) return "Same as last month";
    return (pct > 0 ? "+" : "") + pct + "% vs last month";
  }

  function countPhrase(count, singular, plural) {
    return count + " " + (count === 1 ? singular : plural);
  }

  function summarize(now) {
    var total = 0;
    var prior = 0;
    var low = 0;
    var priorLow = 0;
    var out = 0;
    (data.inventory || []).forEach(function (item) {
      var qty = Number(item.qty) || 0;
      var reorder = Number(item.reorder) || 0;
      var prev = Number(item.priorQty) || 0;
      total += qty;
      prior += prev;
      if (qty <= 0) out += 1;
      else if (qty <= reorder) low += 1;
      if (prev > 0 && prev <= reorder) priorLow += 1;
    });
    var openRepairs = 0;
    var fixedThis = 0;
    var fixedLast = 0;
    var openedThis = 0;
    var lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    (data.repairs || []).forEach(function (row) {
      if (row.status === "Pending" || row.status === "In progress") openRepairs += 1;
      if (row.status === "Fixed" && inMonth(row.dateClosed, now)) fixedThis += 1;
      if (row.status === "Fixed" && inMonth(row.dateClosed, lastMonth)) fixedLast += 1;
      if (inMonth(row.dateIn, now)) openedThis += 1;
    });
    return {
      total: total,
      prior: prior,
      low: low,
      priorLow: priorLow,
      out: out,
      openRepairs: openRepairs,
      fixedThis: fixedThis,
      fixedLast: fixedLast,
      openedThis: openedThis
    };
  }

  function stockSentence(summary) {
    if (summary.out === 0 && summary.low === 0) {
      return "No items are below reorder level.";
    }
    if (summary.out > 0 && summary.low > 0) {
      return countPhrase(summary.out, "item is", "items are") + " out of stock and " +
        countPhrase(summary.low, "item is", "items are") + " below reorder level.";
    }
    if (summary.out > 0) {
      return countPhrase(summary.out, "item is", "items are") + " out of stock.";
    }
    return countPhrase(summary.low, "item is", "items are") + " below reorder level.";
  }

  function repairSentence(summary) {
    var openText = summary.openRepairs === 0
      ? "No Leanbots are still open."
      : countPhrase(summary.openRepairs, "Leanbot is", "Leanbots are") + " still open.";
    var fixedText = summary.fixedThis === 0
      ? " None were fixed this month."
      : " " + countPhrase(summary.fixedThis, "was", "were") + " fixed this month.";
    return openText + fixedText;
  }

  function matchesQuery(values) {
    if (!state.query) return true;
    var haystack = values.join(" ").toLowerCase();
    return haystack.indexOf(state.query) !== -1;
  }

  function byRank(rank, dir, a, b) {
    return ((rank[a] == null ? 99 : rank[a]) - (rank[b] == null ? 99 : rank[b])) * dir;
  }

  function sortRows(rows, sort, valueOf) {
    var copy = rows.slice();
    copy.sort(function (a, b) {
      var av = valueOf(a);
      var bv = valueOf(b);
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * sort.dir;
      return String(av).localeCompare(String(bv)) * sort.dir;
    });
    return copy;
  }

  function pill(status) {
    return el("span", "pill " + (PILL[status] || "pill-neutral"), status || "—");
  }

  function cell(label, node) {
    var wrap = el("span", "cell");
    wrap.setAttribute("role", "cell");
    wrap.setAttribute("data-label", label);
    wrap.appendChild(node);
    return wrap;
  }

  function textStack(primary, secondary) {
    var stack = el("span", "stack");
    stack.appendChild(el("span", "primary", primary));
    if (secondary) stack.appendChild(el("span", "secondary", secondary));
    return stack;
  }

  function headerButton(label, key, sort, onSort) {
    var button = el("button", "", label);
    button.type = "button";
    button.setAttribute("role", "columnheader");
    var active = sort.key === key;
    button.setAttribute("aria-sort", active ? (sort.dir > 0 ? "ascending" : "descending") : "none");
    if (active) button.appendChild(document.createTextNode(sort.dir > 0 ? " ↑" : " ↓"));
    button.addEventListener("click", function () { onSort(key); });
    return button;
  }

  function renderInsights(summary) {
    document.getElementById("notice").textContent = data.notice || "";
    document.getElementById("overview-insight").textContent =
      stockSentence(summary) + " " +
      (summary.openRepairs === 0
        ? "No Leanbots are in repair."
        : countPhrase(summary.openRepairs, "Leanbot is", "Leanbots are") + " in repair.");
    document.getElementById("inventory-insight").textContent = stockSentence(summary);
    document.getElementById("repairs-insight").textContent = repairSentence(summary);
  }

  function renderStats(summary) {
    var specs = [
      { icon: "package", value: summary.total, label: "Total items", trend: trendLine(summary.total, summary.prior) },
      { icon: "triangle-alert", value: summary.low, label: "Low stock", trend: trendLine(summary.low, summary.priorLow) },
      { icon: "wrench", value: summary.openRepairs, label: "Leanbots in repair", trend: summary.openedThis === 0 ? "None opened this month" : countPhrase(summary.openedThis, "opened this month", "opened this month") },
      { icon: "circle-check", value: summary.fixedThis, label: "Repaired this month", trend: trendLine(summary.fixedThis, summary.fixedLast) }
    ];
    var host = document.getElementById("stats");
    host.textContent = "";
    specs.forEach(function (spec) {
      var card = el("article", "stat");
      var icon = el("span", "stat-icon");
      icon.setAttribute("aria-hidden", "true");
      var glyph = el("i");
      glyph.setAttribute("data-lucide", spec.icon);
      icon.appendChild(glyph);
      card.appendChild(icon);
      card.appendChild(el("p", "stat-value", String(spec.value)));
      card.appendChild(el("p", "stat-label", spec.label));
      card.appendChild(el("p", "stat-trend", spec.trend));
      host.appendChild(card);
    });
  }

  function inventoryRows() {
    return (data.inventory || []).filter(function (item) {
      if (state.category && item.category !== state.category) return false;
      return matchesQuery([item.id, item.name, item.category, stockStatus(item)]);
    });
  }

  function repairRows() {
    return (data.repairs || []).filter(function (row) {
      if (state.repairStatus && row.status !== state.repairStatus) return false;
      return matchesQuery([row.unitId, row.issue, row.status, row.technician, row.notes]);
    });
  }

  function renderInventory() {
    var rows = sortRows(inventoryRows(), state.inventorySort, function (item) {
      var key = state.inventorySort.key;
      if (key === "qty") return Number(item.qty) || 0;
      if (key === "status") return STOCK_RANK[stockStatus(item)];
      if (key === "category") return item.category || "";
      return item.name || "";
    });
    var table = document.getElementById("inventory-table");
    table.textContent = "";
    var head = el("div", "data-head");
    head.setAttribute("role", "row");
    [
      ["Item", "name"],
      ["Category", "category"],
      ["On hand", "qty"],
      ["Status", "status"]
    ].forEach(function (pair) {
      head.appendChild(headerButton(pair[0], pair[1], state.inventorySort, function (key) {
        toggleSort(state.inventorySort, key, key === "qty" ? -1 : 1);
        renderInventory();
      }));
    });
    table.appendChild(head);
    if (!rows.length) {
      table.appendChild(el("p", "empty", "No items match."));
      document.getElementById("inventory-count").textContent = "Showing 0 of " + (data.inventory || []).length;
      return;
    }
    rows.forEach(function (item) {
      var status = stockStatus(item);
      var row = el("div", "data-row");
      row.setAttribute("role", "row");
      row.appendChild(cell("Item", textStack(item.name, item.id)));
      row.appendChild(cell("Category", el("span", "", item.category)));
      var qty = el("span", "num", String(Number(item.qty) || 0));
      var holder = el("span", "stack");
      holder.appendChild(qty);
      holder.appendChild(el("span", "secondary", "Reorder " + (Number(item.reorder) || 0)));
      row.appendChild(cell("On hand", holder));
      row.appendChild(cell("Status", pill(status)));
      table.appendChild(row);
    });
    document.getElementById("inventory-count").textContent =
      "Showing " + rows.length + " of " + (data.inventory || []).length;
  }

  function renderRepairs() {
    var rows = sortRows(repairRows(), state.repairSort, function (row) {
      var key = state.repairSort.key;
      if (key === "dateIn") return parseDate(row.dateIn) ? parseDate(row.dateIn).getTime() : 0;
      if (key === "status") return REPAIR_RANK[row.status];
      if (key === "unitId") return row.unitId || "";
      if (key === "technician") return row.technician || "";
      return row.issue || "";
    });
    var table = document.getElementById("repairs-table");
    table.textContent = "";
    var head = el("div", "data-head");
    head.setAttribute("role", "row");
    [
      ["Unit", "unitId"],
      ["Issue", "issue"],
      ["Date in", "dateIn"],
      ["Status", "status"],
      ["Technician", "technician"]
    ].forEach(function (pair) {
      head.appendChild(headerButton(pair[0], pair[1], state.repairSort, function (key) {
        toggleSort(state.repairSort, key, key === "dateIn" ? -1 : 1);
        renderRepairs();
      }));
    });
    table.appendChild(head);
    if (!rows.length) {
      table.appendChild(el("p", "empty", "No repairs match."));
      document.getElementById("repairs-count").textContent = "Showing 0 of " + (data.repairs || []).length;
      return;
    }
    rows.forEach(function (row) {
      var line = el("div", "data-row");
      line.setAttribute("role", "row");
      line.appendChild(cell("Unit", el("span", "primary", row.unitId)));
      line.appendChild(cell("Issue", textStack(row.issue, row.notes)));
      line.appendChild(cell("Date in", el("span", "num", formatDate(row.dateIn))));
      line.appendChild(cell("Status", pill(row.status)));
      line.appendChild(cell("Technician", el("span", "", row.technician || "—")));
      table.appendChild(line);
    });
    document.getElementById("repairs-count").textContent =
      "Showing " + rows.length + " of " + (data.repairs || []).length;
  }

  function toggleSort(sort, key, firstDir) {
    if (sort.key === key) sort.dir = sort.dir * -1;
    else {
      sort.key = key;
      sort.dir = firstDir;
    }
  }

  function chartPayload(now) {
    var totals = {};
    (data.inventory || []).forEach(function (item) {
      var name = item.category || "Other";
      totals[name] = (totals[name] || 0) + (Number(item.qty) || 0);
    });
    var categories = Object.keys(totals).sort();
    var months = [];
    for (var i = 5; i >= 0; i -= 1) {
      months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    }
    var faults = {};
    (data.repairs || []).forEach(function (row) {
      var name = row.issue || "Other";
      faults[name] = (faults[name] || 0) + 1;
    });
    var faultNames = Object.keys(faults).sort(function (a, b) { return faults[b] - faults[a]; }).slice(0, 5);
    return {
      categories: {
        labels: categories,
        values: categories.map(function (name) { return totals[name]; })
      },
      months: {
        labels: months.map(function (month) {
          return month.toLocaleDateString("en-GB", { month: "short" });
        }),
        values: months.map(function (month) {
          return (data.repairs || []).filter(function (row) { return inMonth(row.dateIn, month); }).length;
        })
      },
      faults: {
        labels: faultNames,
        values: faultNames.map(function (name) { return faults[name]; })
      }
    };
  }

  function describeCharts(payload) {
    var category = document.getElementById("chart-category");
    var months = document.getElementById("chart-months");
    var faults = document.getElementById("chart-faults");
    if (category) {
      category.setAttribute("aria-label", payload.categories.labels.map(function (label, index) {
        return label + " " + payload.categories.values[index];
      }).join(", ") || "No category totals");
    }
    if (months) {
      months.setAttribute("aria-label", payload.months.labels.map(function (label, index) {
        return label + " " + payload.months.values[index];
      }).join(", "));
    }
    if (faults) {
      faults.setAttribute("aria-label", payload.faults.labels.map(function (label, index) {
        return label + " " + payload.faults.values[index];
      }).join(", ") || "No faults");
    }
  }

  function showChartFallback() {
    document.querySelectorAll(".chart-frame").forEach(function (frame) {
      if (frame.querySelector(".chart-fallback")) return;
      frame.appendChild(el("p", "chart-fallback", "Chart library did not load."));
    });
  }

  function fillFilters() {
    var categories = [];
    (data.inventory || []).forEach(function (item) {
      if (item.category && categories.indexOf(item.category) === -1) categories.push(item.category);
    });
    categories.sort();
    var categorySelect = document.getElementById("category-filter");
    categories.forEach(function (name) {
      var option = el("option", "", name);
      option.value = name;
      categorySelect.appendChild(option);
    });
    var statuses = ["Pending", "In progress", "Fixed", "Unrepairable"];
    (data.repairs || []).forEach(function (row) {
      if (row.status && statuses.indexOf(row.status) === -1) statuses.push(row.status);
    });
    var statusSelect = document.getElementById("status-filter");
    statuses.forEach(function (name) {
      var option = el("option", "", name);
      option.value = name;
      statusSelect.appendChild(option);
    });
  }

  function refreshIcons() {
    if (window.lucide && typeof lucide.createIcons === "function") lucide.createIcons();
    document.querySelectorAll(".search svg, .section-nav svg, .stat-icon svg, .icon-btn svg").forEach(function (svg) {
      svg.setAttribute("aria-hidden", "true");
    });
  }

  function referenceDate() {
    if (!data.sample) return new Date();
    var latest = null;
    (data.repairs || []).forEach(function (row) {
      [row.dateIn, row.dateClosed].forEach(function (iso) {
        var date = parseDate(iso);
        if (date && (!latest || date > latest)) latest = date;
      });
    });
    return latest || new Date();
  }

  function themeName() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function paintCharts(payload) {
    describeCharts(payload);
    if (!window.DHPCCharts || !DHPCCharts.render(payload, themeName())) showChartFallback();
  }

  function syncThemeButton() {
    var dark = themeName() === "dark";
    var button = document.getElementById("theme-btn");
    button.setAttribute("aria-pressed", dark ? "true" : "false");
    button.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    button.textContent = "";
    var glyph = el("i");
    glyph.setAttribute("data-lucide", dark ? "sun" : "moon");
    button.appendChild(glyph);
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", dark ? "#0f172a" : "#f6f8fb");
    refreshIcons();
  }

  function setMenu(open, keepFocus) {
    var nav = document.getElementById("section-nav");
    var button = document.getElementById("menu-btn");
    var backdrop = document.getElementById("backdrop");
    nav.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.setAttribute("aria-label", open ? "Close sections" : "Open sections");
    backdrop.hidden = !open;
    if (open) {
      var first = nav.querySelector("a");
      if (first) first.focus();
    } else if (!keepFocus && button.offsetParent !== null && nav.contains(document.activeElement)) {
      button.focus();
    }
  }

  function spy() {
    var current = "overview";
    ["overview", "inventory", "repairs"].forEach(function (id) {
      var node = document.getElementById(id);
      if (node && node.getBoundingClientRect().top <= 140) current = id;
    });
    document.querySelectorAll(".section-nav a").forEach(function (link) {
      if (link.getAttribute("href") === "#" + current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  function bind(payload) {
    document.getElementById("search").addEventListener("input", function (event) {
      state.query = String(event.target.value || "").trim().toLowerCase();
      renderInventory();
      renderRepairs();
    });
    document.getElementById("category-filter").addEventListener("change", function (event) {
      state.category = event.target.value;
      renderInventory();
    });
    document.getElementById("status-filter").addEventListener("change", function (event) {
      state.repairStatus = event.target.value;
      renderRepairs();
    });
    document.getElementById("theme-btn").addEventListener("click", function () {
      var next = themeName() === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("dhpc-theme", next);
      syncThemeButton();
      paintCharts(payload);
    });
    document.getElementById("menu-btn").addEventListener("click", function () {
      var open = document.getElementById("menu-btn").getAttribute("aria-expanded") !== "true";
      setMenu(open);
    });
    document.getElementById("backdrop").addEventListener("click", function () { setMenu(false); });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setMenu(false);
    });
    document.querySelectorAll(".section-nav a").forEach(function (link) {
      link.addEventListener("click", function () { setMenu(false, true); });
    });
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 900 && window.innerHeight >= 520) setMenu(false);
    });
    spy();
  }

  var now = referenceDate();
  var summary = summarize(now);
  var payload = chartPayload(now);
  fillFilters();
  renderInsights(summary);
  renderStats(summary);
  renderInventory();
  renderRepairs();
  syncThemeButton();
  paintCharts(payload);
  bind(payload);
})();
