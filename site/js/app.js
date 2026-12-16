/* Renders cards, tables, and chart data from window.DHPC_DATA. */
(function () {
  var data = window.DHPC_DATA || { inventory: [], repairs: [], notice: "No data file loaded." };
  var STOCK_RANK = { "Out": 0, "Low": 1, "In stock": 2 };
  var REPAIR_RANK = { "Pending": 0, "In progress": 1, "Fixed": 2, "Unrepairable": 3, "Taken out": 4 };
  var OUTCOME_LABEL = {
    succeeded: "Repaired (Functional)",
    failed: "Failed visit (stays Under Repair / Defective)",
    stopTrying: "Repair will not be attempted again (Sold only)",
    leasedTakeOut: "Take defective serial out (Leased only)",
    inspected: "Inspected"
  };
  var PILL = {
    "In stock": "pill-ok",
    "Low": "pill-warn",
    "Out": "pill-bad",
    "Pending": "pill-warn",
    "In progress": "pill-info",
    "Fixed": "pill-ok",
    "Unrepairable": "pill-bad",
    "Taken out": "pill-bad",
    "Deployable": "pill-ok",
    "Not Deployable": "pill-bad",
    "Already Deployed": "pill-info",
    "In Storage": "pill-neutral",
    "Deployed": "pill-info",
    "Borrowed": "pill-warn",
    "Under Repair": "pill-warn",
    "Retired": "pill-bad",
    "Functional": "pill-ok",
    "Defective": "pill-bad",
    "Incomplete": "pill-warn"
  };
  var state = {
    query: "",
    category: "",
    repairStatus: "",
    repairFrom: "",
    repairTo: "",
    repairVisit: "",
    repairOpen: "",
    year: "",
    kit: "",
    version: "",
    leanbotSerial: "",
    leanbotView: "simple",
    acquiredFrom: "",
    acquiredTo: "",
    location: "",
    remarkOpen: {},
    inventorySort: { key: "name", dir: 1 },
    leanbotSort: { key: "serialNumber", dir: 1 },
    repairSort: { key: "dateIn", dir: -1 },
    historyKit: "",
    historySerial: "",
    historyVersion: "",
    historySelected: "",
    leanbotPage: 1,
    stockPage: 1,
    stockKey: "",
    repairPage: 1,
    historyPage: 1,
    leanbotPageSize: 10,
    stockPageSize: 10,
    repairPageSize: 10,
    historyPageSize: 10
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
    if (item.active === "Inactive") return "Inactive";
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
    var fleet = { deployable: 0, deployed: 0, notDeployable: 0, underRepair: 0, borrowed: 0, functional: 0, defective: 0, incomplete: 0, total: 0 };
    (data.leanbots || []).forEach(function (unit) {
      fleet.total += 1;
      if (unit.deployability === "Deployable") fleet.deployable += 1;
      else if (unit.deployability === "Already Deployed") fleet.deployed += 1;
      else if (unit.deployability === "Not Deployable") fleet.notDeployable += 1;
      if (unit.currentStatus === "Under Repair") fleet.underRepair += 1;
      if (unit.currentStatus === "Borrowed") fleet.borrowed += 1;
      if (unit.overallCondition === "Functional") fleet.functional += 1;
      else if (unit.overallCondition === "Defective") fleet.defective += 1;
      else if (unit.overallCondition === "Incomplete") fleet.incomplete += 1;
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
      openedThis: openedThis,
      fleet: fleet
    };
  }

  function fleetSentence(fleet) {
    return countPhrase(fleet.deployable, "Leanbot is", "Leanbots are") + " deployable and ready to assign. " +
      countPhrase(fleet.deployed, "Leanbot is", "Leanbots are") + " already deployed. " +
      countPhrase(fleet.notDeployable, "Leanbot is", "Leanbots are") + " not deployable. " +
      countPhrase(fleet.underRepair, "Leanbot is", "Leanbots are") + " under repair.";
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
      fleetSentence(summary.fleet) + " " + stockSentence(summary);
    document.getElementById("inventory-insight").textContent =
      fleetSentence(summary.fleet) + " Components have no unit. Materials are office stock and keep a unit.";
    document.getElementById("repairs-insight").textContent = repairSentence(summary);
  }

  function renderStats(summary) {
    var specs = [
      { icon: "package", value: summary.fleet.deployable, label: "Deployable Leanbots", trend: "Ready to assign" },
      { icon: "school", value: summary.fleet.deployed, label: "Already deployed", trend: "A school is assigned" },
      { icon: "triangle-alert", value: summary.fleet.notDeployable, label: "Not deployable", trend: summary.fleet.defective + " defective" },
      { icon: "wrench", value: summary.fleet.underRepair, label: "Under repair", trend: summary.openRepairs === 0 ? "No open repair rows" : countPhrase(summary.openRepairs, "open repair row", "open repair rows") }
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

  function pageSlice(rows, page, size) {
    var total = rows.length;
    var pages = Math.max(1, Math.ceil(total / size) || 1);
    var current = Math.min(Math.max(1, page), pages);
    var start = (current - 1) * size;
    return { rows: rows.slice(start, start + size), page: current, pages: pages, start: start, total: total, size: size };
  }

  function renderPager(hostId, slice, onSize, onMove) {
    var host = document.getElementById(hostId);
    if (!host) return;
    host.textContent = "";
    var sizeLabel = el("label", "pager-size", "Rows");
    var select = document.createElement("select");
    select.setAttribute("aria-label", "Rows per page");
    [10, 25, 50].forEach(function (size) {
      var option = el("option", "", String(size));
      option.value = String(size);
      if (size === slice.size) option.selected = true;
      select.appendChild(option);
    });
    select.addEventListener("change", function () { onSize(Number(select.value)); });
    sizeLabel.appendChild(select);
    var back = pagerStep("Back", "chevron-left", slice.page <= 1, function () { onMove(slice.page - 1); });
    var next = pagerStep("Next", "chevron-right", slice.page >= slice.pages, function () { onMove(slice.page + 1); });
    var from = slice.total === 0 ? 0 : slice.start + 1;
    var to = slice.total === 0 ? 0 : slice.start + slice.rows.length;
    host.appendChild(sizeLabel);
    host.appendChild(back);
    host.appendChild(el("span", "result-count", from + "\u2013" + to + " of " + slice.total));
    host.appendChild(next);
    refreshIcons();
  }

  function pagerStep(label, icon, disabled, onClick) {
    var button = el("button", "tx-btn tx-btn-secondary pager-step");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.disabled = disabled;
    var glyph = el("i");
    glyph.setAttribute("data-lucide", icon);
    glyph.setAttribute("aria-hidden", "true");
    button.appendChild(glyph);
    button.addEventListener("click", onClick);
    return button;
  }

  function dateKey(value) {
    var text = String(value || "").trim();
    var match = /^(\d{4}-\d{2}-\d{2})/.exec(text);
    return match ? match[1] : "";
  }

  function inAcquisitionRange(unit) {
    var day = dateKey(unit.acquisitionDate);
    if (state.acquiredFrom && (!day || day < state.acquiredFrom)) return false;
    if (state.acquiredTo && (!day || day > state.acquiredTo)) return false;
    return true;
  }

  function leanbotRows() {
    var advanced = state.leanbotView === "advanced";
    return (data.leanbots || []).filter(function (unit) {
      if (state.leanbotSerial && String(unit.serialNumber).toLowerCase().indexOf(state.leanbotSerial.toLowerCase()) === -1) return false;
      if (!advanced && state.year && String(unit.yearArrived) !== state.year) return false;
      if (advanced && !inAcquisitionRange(unit)) return false;
      if (advanced && state.location) {
        var place = String(unit.currentPhysicalLocationId || "").trim();
        if (state.location === "__none__") {
          if (place) return false;
        } else if (place !== state.location) return false;
      }
      if (state.kit && unit.kitType !== state.kit) return false;
      if (state.version && unit.version !== state.version) return false;
      return matchesQuery([unit.serialNumber, unit.kitType, unit.version, unit.yearArrived, unit.deployability, unit.currentStatus, unit.overallCondition, unit.currentPhysicalLocationId, unit.acquisitionDate]);
    });
  }

  function inventoryRows() {
    return (data.inventory || []).filter(function (item) {
      if (state.category && item.category !== state.category) return false;
      return matchesQuery([item.id, item.name, item.category, item.uom, stockStatus(item), item.location]);
    });
  }

  function repairRows() {
    return (data.repairs || []).filter(function (row) {
      if (state.repairStatus && row.status !== state.repairStatus) return false;
      if (state.repairVisit && row.visitLocation !== state.repairVisit) return false;
      if (state.repairFrom && (!row.dateIn || row.dateIn < state.repairFrom)) return false;
      if (state.repairTo && (!row.dateIn || row.dateIn > state.repairTo)) return false;
      var partText = (row.parts || []).map(function (part) { return part.component + " " + part.word; });
      return matchesQuery([row.unitId, row.issue, row.status, row.technician, row.notes, row.visitLocation].concat(partText));
    });
  }

  function repairParts() {
    return (window.DHPC_REPAIR_BULK && window.DHPC_REPAIR_BULK.parts) || [];
  }

  function repairPartsFor(kitType) {
    var lists = window.DHPC_REPAIR_BULK && window.DHPC_REPAIR_BULK.kitParts;
    if (lists && lists[kitType] && lists[kitType].length) return lists[kitType];
    return repairParts();
  }

  function repairCountText(parts) {
    var missing = 0;
    var defective = 0;
    (parts || []).forEach(function (part) {
      if (part.word === "Missing" || part.word === "Not Present" || part.presence === "Missing") missing += 1;
      else if (part.word === "Defective" || part.word === "Not Working" || part.functionality === "Defective") defective += 1;
    });
    if (!missing && !defective) return (parts && parts.length) ? "All recorded" : "No check";
    var bits = [];
    if (missing) bits.push(missing + " missing");
    if (defective) bits.push(defective + " defective");
    return bits.join(" · ");
  }

  var LEANBOT_SIMPLE_COLUMNS = [
    ["Serial number", "serialNumber", "primary"],
    ["Year arrived", "yearArrived", "num"],
    ["Kit type", "kitType", ""],
    ["Version", "version", ""],
    ["Deployability", "deployability", "pill"],
    ["Current status", "currentStatus", "pill"],
    ["Overall condition", "overallCondition", "pill"]
  ];

  var LEANBOT_ADVANCED_COLUMNS = [
    ["Serial Number", "serialNumber", "primary"],
    ["Kit Type", "kitType", ""],
    ["Version", "version", ""],
    ["Acquisition Date", "acquisitionDate", "num"],
    ["Year Arrived", "yearArrived", "num"],
    ["Acquisition Reference", "acquisitionReference", ""],
    ["Current Physical Location ID", "currentPhysicalLocationId", ""],
    ["Assigned School ID", "assignedSchoolId", ""],
    ["Assigned Business Partner ID", "assignedBusinessPartnerId", ""],
    ["Sold or Leased", "soldOrLeased", ""],
    ["Deployability", "deployability", "pill"],
    ["Current Status", "currentStatus", "pill"],
    ["Overall Condition", "overallCondition", "pill"],
    ["Latest Completed Inspection Date", "latestCompletedInspectionDate", "num"],
    ["Latest Inspection ID", "latestInspectionId", ""],
    ["Repair Status", "repairStatus", ""],
    ["Remarks", "remarks", ""],
    ["Created At", "createdAt", "num"],
    ["Created By", "createdBy", ""],
    ["Updated At", "updatedAt", "num"],
    ["Updated By", "updatedBy", ""]
  ];

  function looksLikeLink(value) {
    return /^https?:\/\/\S+$/i.test(String(value || "").trim());
  }

  var REMARK_LIMIT = 80;
  var REMARK_BUTTON = 48;

  function remarkFact(unit, key, label) {
    var wrap = el("span", "editable-fact remark-fact");
    var value = String(unit[key] || "");
    var long = value.length > REMARK_BUTTON;
    var open = !!(state.remarkOpen && state.remarkOpen[unit.serialNumber]);
    var preview = long ? value.slice(0, REMARK_LIMIT) + "\u2026" : (value || "\u2014");
    var body = el("span", "remark-body" + (open ? " is-open" : ""));
    body.textContent = open ? value : preview;
    wrap.appendChild(body);
    if (long) {
      var toggle = el("button", "remark-expand icon-btn");
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", (open ? "Hide" : "Show") + " the full remarks for " + unit.serialNumber);
      var glyph = el("i");
      glyph.setAttribute("data-lucide", open ? "chevron-up" : "chevron-down");
      glyph.setAttribute("aria-hidden", "true");
      toggle.appendChild(glyph);
      toggle.addEventListener("click", function () {
        var next = !body.classList.contains("is-open");
        if (next) body.textContent = value;
        body.classList.toggle("is-open", next);
        body.style.maxHeight = next ? body.scrollHeight + "px" : "1.45em";
        if (!next) {
          window.setTimeout(function () {
            if (!body.classList.contains("is-open")) body.textContent = preview;
          }, 220);
        }
        toggle.setAttribute("aria-expanded", next ? "true" : "false");
        toggle.setAttribute("aria-label", (next ? "Hide" : "Show") + " the full remarks for " + unit.serialNumber);
        glyph.setAttribute("data-lucide", next ? "chevron-up" : "chevron-down");
        if (!state.remarkOpen) state.remarkOpen = {};
        state.remarkOpen[unit.serialNumber] = next;
        refreshIcons();
      });
      wrap.appendChild(toggle);
    }
    wrap.appendChild(editableFact(unit, key, label).querySelector(".fact-edit"));
    if (open) body.style.maxHeight = "none";
    return wrap;
  }

  function editableFact(unit, key, label) {
    var wrap = el("span", "editable-fact");
    var value = unit[key] || "";
    if (looksLikeLink(value)) {
      var link = el("a", "fact-link");
      link.href = value.trim();
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = value.trim();
      wrap.appendChild(link);
    } else {
      wrap.appendChild(el("span", "fact-text", value || "\u2014"));
    }
    var button = el("button", "fact-edit", "Edit");
    button.type = "button";
    button.setAttribute("aria-label", "Edit " + label + " for " + unit.serialNumber);
    button.addEventListener("click", function () {
      openFieldEdit(unit, key, label, button);
    });
    wrap.appendChild(button);
    return wrap;
  }

  function openFieldEdit(unit, key, label, returnFocus) {
    var modal = document.getElementById("edit-confirm");
    var title = document.getElementById("edit-confirm-title");
    var lead = document.getElementById("edit-confirm-lead");
    var fieldLabel = document.getElementById("edit-confirm-label");
    var input = document.getElementById("edit-confirm-value");
    var save = document.getElementById("edit-confirm-save");
    var cancel = document.getElementById("edit-confirm-cancel");
    var error = document.getElementById("edit-confirm-error");
    if (!modal || !input || !save || !cancel) return;
    title.textContent = "Are you sure you want to edit?";
    lead.textContent = label + " on " + unit.serialNumber + ". Nothing is saved until you confirm.";
    fieldLabel.textContent = label;
    input.value = unit[key] || "";
    input.rows = key === "remarks" ? 5 : 2;
    error.hidden = true;
    error.textContent = "";
    modal.hidden = false;
    input.focus();
    function close() {
      modal.hidden = true;
      save.removeEventListener("click", onSave);
      cancel.removeEventListener("click", onCancel);
      modal.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onKey);
      if (returnFocus) returnFocus.focus();
    }
    function onCancel() { close(); }
    function onBackdrop(event) {
      if (event.target === modal) close();
    }
    function onKey(event) {
      if (event.key === "Escape") close();
    }
    function onSave() {
      var next = input.value;
      if (next === (unit[key] || "")) {
        close();
        return;
      }
      save.disabled = true;
      postFieldEdit(unit.serialNumber, key, next).then(function (result) {
        save.disabled = false;
        if (!result.ok) {
          error.hidden = false;
          error.textContent = result.message || "The sheet did not save this edit.";
          return;
        }
        close();
        if (!window.DHPC_LOAD_SHEET) {
          unit[key] = next;
          renderLeanbots();
        }
      });
    }
    save.addEventListener("click", onSave);
    cancel.addEventListener("click", onCancel);
    modal.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onKey);
  }

  function postFieldEdit(serialNumber, field, value) {
    var urlInput = document.getElementById("tx-webapp-url");
    var userInput = document.getElementById("tx-processed-by");
    var url = urlInput ? urlInput.value.trim() : "";
    var processedBy = userInput ? userInput.value.trim() : "";
    if (!url || !/\/exec\/?$/.test(url.split("?")[0])) {
      return Promise.resolve({ ok: false, message: "Paste the web app URL that ends with /exec before saving." });
    }
    if (!processedBy) {
      return Promise.resolve({ ok: false, message: "Select a USER_MASTER display name before saving." });
    }
    if (window.DHPC_LOADING) window.DHPC_LOADING.show("Saving edit...", serialNumber);
    return fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "editField",
        data: { serialNumber: serialNumber, field: field, value: value, processedBy: processedBy }
      })
    }).then(function (res) {
      return res.text().then(function (text) {
        try { return JSON.parse(text); } catch (e) { throw new Error(text.slice(0, 180)); }
      });
    }).then(function (json) {
      if (!(json && json.ok)) {
        var message = ((json && json.errors) || []).map(function (item) { return item.message || ""; }).filter(Boolean).join(" ");
        return { ok: false, message: message || "The sheet did not save this edit." };
      }
      if (!window.DHPC_LOAD_SHEET) return { ok: true };
      if (window.DHPC_LOADING) window.DHPC_LOADING.update("Reading the sheet...", serialNumber);
      return window.DHPC_LOAD_SHEET({ refresh: true, keepPlace: true, quiet: true }).then(function () {
        return { ok: true };
      });
    }).catch(function (err) {
      return { ok: false, message: String(err && err.message ? err.message : err) };
    }).finally(function () {
      if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
    });
  }

  function renderLeanbots() {
    var advanced = state.leanbotView === "advanced";
    var columns = advanced ? LEANBOT_ADVANCED_COLUMNS : LEANBOT_SIMPLE_COLUMNS;
    var sorted = sortRows(leanbotRows(), state.leanbotSort, function (unit) {
      var key = state.leanbotSort.key;
      return unit[key] || "";
    });
    var slice = pageSlice(sorted, state.leanbotPage, state.leanbotPageSize);
    state.leanbotPage = slice.page;
    var table = document.getElementById("leanbot-table");
    table.classList.toggle("leanbot-table-advanced", advanced);
    table.textContent = "";
    var head = el("div", "data-head");
    head.setAttribute("role", "row");
    columns.forEach(function (col) {
      head.appendChild(headerButton(col[0], col[1], state.leanbotSort, function (key) {
        toggleSort(state.leanbotSort, key, 1);
        renderLeanbots();
      }));
    });
    table.appendChild(head);
    if (!slice.total) {
      table.appendChild(el("p", "empty", "No Leanbots match."));
    } else {
      slice.rows.forEach(function (unit) {
        var row = el("div", "data-row");
        row.setAttribute("role", "row");
        columns.forEach(function (col) {
          var label = col[0];
          var key = col[1];
          var kind = col[2];
          var val = unit[key];
          var content = key === "remarks"
            ? remarkFact(unit, key, label)
            : ((key === "acquisitionReference")
              ? editableFact(unit, key, label)
              : (kind === "pill" ? pill(val) : el("span", kind, val || "\u2014")));
          row.appendChild(cell(label, content));
        });
        table.appendChild(row);
      });
    }
    renderPager("leanbot-pager", slice, function (size) {
      state.leanbotPageSize = size;
      state.leanbotPage = 1;
      renderLeanbots();
    }, function (page) {
      state.leanbotPage = page;
      renderLeanbots();
    });
  }

  function showStockCard(item) {
    var card = document.getElementById("stock-card");
    var layout = card && card.closest(".stock-layout");
    if (!card || !layout) return;
    if (!item) {
      layout.classList.remove("is-open");
      card.setAttribute("aria-hidden", "true");
      return;
    }
    layout.classList.add("is-open");
    card.setAttribute("aria-hidden", "false");
    document.getElementById("stock-card-title").textContent = item.name || "Transaction";
    var facts = document.getElementById("stock-card-current");
    facts.textContent = "";
    function fact(label, value) {
      var term = document.createElement("dt");
      term.textContent = label;
      var detail = document.createElement("dd");
      detail.textContent = value;
      facts.appendChild(term);
      facts.appendChild(detail);
    }
    fact("Category", item.category || "—");
    fact(item.category === "Components" ? "Component" : "Material ID", item.id || "—");
    fact("Usable", String(Number(item.qty) || 0));
    fact("Damaged", String(Number(item.damaged) || 0));
    fact("Location", item.location || "—");
    fact("Unit", item.category === "Components" ? "—" : (item.uom || "—"));
    fact("Minimum", String(Number(item.reorder) || 0));
    fact("Status", stockStatus(item));
    if (window.DHPC_STOCK_CARD) window.DHPC_STOCK_CARD.show(item);
  }

  function renderInventory() {
    var rows = sortRows(inventoryRows(), state.inventorySort, function (item) {
      var key = state.inventorySort.key;
      if (key === "qty") return Number(item.qty) || 0;
      if (key === "damaged") return Number(item.damaged) || 0;
      if (key === "location") return item.location || "";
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
      ["Usable", "qty"],
      ["Damaged", "damaged"],
      ["Location", "location"],
      ["Unit", "uom"],
      ["Status", "status"]
    ].forEach(function (pair) {
      head.appendChild(headerButton(pair[0], pair[1], state.inventorySort, function (key) {
        toggleSort(state.inventorySort, key, key === "qty" || key === "damaged" ? -1 : 1);
        state.stockPage = 1;
        renderInventory();
      }));
    });
    table.appendChild(head);
    var slice = pageSlice(rows, state.stockPage, state.stockPageSize);
    state.stockPage = slice.page;
    document.getElementById("inventory-count").textContent =
      "Showing " + slice.total + " of " + (data.inventory || []).length;
    if (!slice.total) {
      table.appendChild(el("p", "empty", "No items match."));
    } else {
      slice.rows.forEach(function (item) {
        var status = stockStatus(item);
        var key = (item.category || "") + "\n" + (item.id || "");
        var selected = state.stockKey === key;
        var row = el("div", "data-row");
        row.setAttribute("role", "row");
        row.tabIndex = 0;
        row.setAttribute("aria-selected", selected ? "true" : "false");
        row.addEventListener("click", function () {
          state.stockKey = state.stockKey === key ? "" : key;
          renderInventory();
        });
        row.addEventListener("keydown", function (event) {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          state.stockKey = state.stockKey === key ? "" : key;
          renderInventory();
        });
        row.appendChild(cell("Item", textStack(item.name, item.id)));
        row.appendChild(cell("Category", el("span", "", item.category)));
        var qty = el("span", "num", String(Number(item.qty) || 0));
        var holder = el("span", "stack");
        holder.appendChild(qty);
        holder.appendChild(el("span", "secondary", "Reorder " + (Number(item.reorder) || 0)));
        row.appendChild(cell("Usable", holder));
        row.appendChild(cell("Damaged", el("span", "num", String(Number(item.damaged) || 0))));
        row.appendChild(cell("Location", el("span", "", item.location || "\u2014")));
        row.appendChild(cell("Unit", el("span", "", item.category === "Components" ? "\u2014" : (item.uom || "\u2014"))));
        row.appendChild(cell("Status", pill(status)));
        table.appendChild(row);
      });
    }
    var selectedItem = null;
    rows.forEach(function (item) {
      if ((item.category || "") + "\n" + (item.id || "") === state.stockKey) selectedItem = item;
    });
    showStockCard(selectedItem);
    renderPager("stock-pager", slice, function (size) {
      state.stockPageSize = size;
      state.stockPage = 1;
      renderInventory();
    }, function (page) {
      state.stockPage = page;
      renderInventory();
    });
  }

  function renderRepairs() {
    var rows = sortRows(repairRows(), state.repairSort, function (row) {
      var key = state.repairSort.key;
      if (key === "dateIn") return parseDate(row.dateIn) ? parseDate(row.dateIn).getTime() : 0;
      if (key === "status") return REPAIR_RANK[row.status];
      if (key === "unitId") return row.unitId || "";
      if (key === "visitLocation") return row.visitLocation || "";
      return repairCountText(row.parts);
    });
    var table = document.getElementById("repairs-table");
    table.textContent = "";
    var head = el("div", "data-head");
    head.setAttribute("role", "row");
    [
      ["Unit", "unitId"],
      ["Date in", "dateIn"],
      ["Visit location", "visitLocation"],
      ["Status", "status"]
    ].forEach(function (pair) {
      head.appendChild(headerButton(pair[0], pair[1], state.repairSort, function (key) {
        toggleSort(state.repairSort, key, key === "dateIn" ? -1 : 1);
        renderRepairs();
      }));
    });
    head.appendChild(el("span", "", "Check"));
    head.appendChild(el("span", "", ""));
    table.appendChild(head);
    var slice = pageSlice(rows, state.repairPage, state.repairPageSize);
    state.repairPage = slice.page;
    document.getElementById("repairs-count").textContent =
      "Showing " + slice.total + " of " + (data.repairs || []).length;
    if (!slice.total) {
      table.appendChild(el("p", "empty", "No repairs match."));
    }
    slice.rows.forEach(function (row, offset) {
      var index = slice.start + offset;
      var key = [row.unitId, row.dateIn, row.visitLocation, row.outcome, index].join("|");
      var open = state.repairOpen === key;
      var kitType = row.kitType;
      if (!kitType) {
        var unit = (data.leanbots || []).filter(function (item) { return item.serialNumber === row.unitId; })[0];
        kitType = unit ? unit.kitType : "";
      }
      var names = repairPartsFor(kitType);
      var byName = {};
      (row.parts || []).forEach(function (part) { byName[part.component] = part; });
      var line = el("div", "data-row");
      line.setAttribute("role", "row");
      line.appendChild(cell("Unit", el("span", "primary", row.unitId)));
      line.appendChild(cell("Date in", el("span", "num", formatDate(row.dateIn))));
      line.appendChild(cell("Visit location", el("span", "", row.visitLocation || "—")));
      line.appendChild(cell("Status", pill(row.status)));
      line.appendChild(cell("Check", el("span", "repair-count", repairCountText(row.parts))));
      var more = el("button", "more-btn", "\u2026");
      more.type = "button";
      more.setAttribute("aria-expanded", open ? "true" : "false");
      more.setAttribute("aria-label", "Show the component check for " + row.unitId);
      more.addEventListener("click", function () {
        state.repairOpen = open ? "" : key;
        renderRepairs();
      });
      line.appendChild(cell("Details", more));
      table.appendChild(line);
      if (!open) return;
      var panel = el("div", "repair-detail");
      var intro = [];
      if (row.outcome && OUTCOME_LABEL[row.outcome]) intro.push(OUTCOME_LABEL[row.outcome]);
      if (row.technician) intro.push(row.technician);
      if (row.notes) intro.push(row.notes);
      panel.appendChild(el("p", "repair-detail-note", intro.join(" · ") || "No remark on this repair."));
      var grid = el("div", "repair-parts");
      ["Component", "Presence", "Functionality", "Action"].forEach(function (title) {
        grid.appendChild(el("span", "repair-part-title", title));
      });
      names.forEach(function (name) {
        var part = byName[name] || {};
        grid.appendChild(el("span", "repair-part-name", name));
        grid.appendChild(el("span", "repair-part-value", part.presence || "\u2014"));
        grid.appendChild(el("span", "repair-part-value", part.functionality || "\u2014"));
        grid.appendChild(el("span", "repair-part-value", part.action || "\u2014"));
      });
      panel.appendChild(grid);
      table.appendChild(panel);
    });
    renderPager("repairs-pager", slice, function (size) {
      state.repairPageSize = size;
      state.repairPage = 1;
      renderRepairs();
    }, function (page) {
      state.repairPage = page;
      renderRepairs();
    });
  }

  function syncLeanbotView() {
    var advanced = state.leanbotView === "advanced";
    var yearField = document.getElementById("year-filter-field");
    var advancedFilters = document.getElementById("leanbot-advanced-filters");
    if (yearField) yearField.hidden = advanced;
    if (advancedFilters) advancedFilters.hidden = !advanced;
  }

  function toggleSort(sort, key, firstDir) {
    if (sort.key === key) sort.dir = sort.dir * -1;
    else {
      sort.key = key;
      sort.dir = firstDir;
    }
  }

  function chartPayload(now) {
    var order = ["Deployable", "Already Deployed", "Not Deployable"];
    var totals = { "Deployable": 0, "Already Deployed": 0, "Not Deployable": 0 };
    (data.leanbots || []).forEach(function (unit) {
      var name = unit.deployability || "Not Deployable";
      if (totals[name] == null) totals[name] = 0;
      totals[name] += 1;
    });
    var categories = order.filter(function (name) { return totals[name] != null; });
    var deployed = deployedLocationSlices();
    var faults = { Functional: 0, Defective: 0, Incomplete: 0 };
    (data.leanbots || []).forEach(function (unit) {
      var name = unit.overallCondition || "Incomplete";
      if (faults[name] == null) faults[name] = 0;
      faults[name] += 1;
    });
    var faultNames = ["Functional", "Defective", "Incomplete"];
    return {
      categories: {
        labels: categories,
        values: categories.map(function (name) { return totals[name]; })
      },
      months: deployed,
      faults: {
        labels: faultNames,
        values: faultNames.map(function (name) { return faults[name]; })
      },
      report: reportChart(window.DHPC_MONTHLY.previewMonthlyReport(data))
    };
  }

  function deployedLocationSlices(units) {
    var counts = {};
    (units || data.leanbots || []).forEach(function (unit) {
      if (!String(unit.assignedSchoolId || "").trim()) return;
      var place = String(unit.currentPhysicalLocationId || "").trim() || "No location";
      counts[place] = (counts[place] || 0) + 1;
    });
    var ranked = Object.keys(counts).map(function (name) {
      return { name: name, count: counts[name] };
    }).sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      if (a.name === b.name) return 0;
      return a.name < b.name ? -1 : 1;
    });
    if (ranked.length > 8) {
      var eighth = ranked[7].count;
      var named = ranked.slice(0, 8);
      var index = 8;
      while (index < ranked.length && ranked[index].count === eighth) {
        named.push(ranked[index]);
        index += 1;
      }
      var other = 0;
      while (index < ranked.length) {
        other += ranked[index].count;
        index += 1;
      }
      if (other) named.push({ name: "Other", count: other });
      ranked = named;
    }
    return {
      labels: ranked.map(function (row) { return row.name; }),
      values: ranked.map(function (row) { return row.count; })
    };
  }

  function reportChart(preview) {
    return {
      labels: preview.rows.map(function (row) { return row.version + " · " + row.kit; }),
      values: preview.rows.map(function (row) { return row.count; })
    };
  }

  function renderReport(now) {
    var preview = window.DHPC_MONTHLY.previewMonthlyReport(data);
    var month = now.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    var insight = document.getElementById("report-insight");
    if (insight) {
      insight.textContent = month + " preview. " +
        countPhrase(preview.functional, "Leanbot is", "Leanbots are") +
        " available and complete. Defective and incomplete units are left out of that count. The CSV below is this preview. It does not write the sheet, and it does not invent earlier months or delivery totals.";
    }
    var note = document.getElementById("report-note");
    if (note) {
      note.textContent = countPhrase(preview.defective, "defective Leanbot is", "defective Leanbots are") +
        " left out, and " +
        countPhrase(preview.incomplete, "incomplete Leanbot is", "incomplete Leanbots are") +
        " left out." +
        (preview.unrecorded ? " " + countPhrase(preview.unrecorded, "Leanbot has", "Leanbots have") + " no recorded condition, so " + (preview.unrecorded === 1 ? "it is" : "they are") + " left out too." : "");
    }
    var host = document.getElementById("report-stats");
    if (host) {
      host.textContent = "";
      [
        { icon: "circle-check", value: preview.functional, label: "Available and complete", trend: "Functional only" },
        { icon: "package", value: preview.deployableComplete, label: "Deployable and complete", trend: "Ready to assign" },
        { icon: "triangle-alert", value: preview.defective + preview.incomplete, label: "Left out", trend: preview.defective + " defective, " + preview.incomplete + " incomplete" }
      ].forEach(function (spec) {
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
    var table = document.getElementById("report-table");
    if (!table) return;
    table.textContent = "";
    var head = el("div", "data-head");
    head.setAttribute("role", "row");
    ["Version", "Kit type", "Available and complete"].forEach(function (label) {
      var cellHead = el("span", "", label);
      cellHead.setAttribute("role", "columnheader");
      head.appendChild(cellHead);
      return cellHead;
    });
    table.appendChild(head);
    if (!preview.rows.length) {
      table.appendChild(el("p", "empty", "No Functional Leanbots are in this preview."));
      return;
    }
    preview.rows.forEach(function (row) {
      var line = el("div", "data-row");
      line.setAttribute("role", "row");
      line.appendChild(cell("Version", el("span", "primary", row.version)));
      line.appendChild(cell("Kit type", el("span", "", row.kit)));
      line.appendChild(cell("Available and complete", el("span", "num", String(row.count))));
      table.appendChild(line);
    });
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
    var report = document.getElementById("chart-report");
    if (report && payload.report) {
      report.setAttribute("aria-label", payload.report.labels.map(function (label, index) {
        return label + " " + payload.report.values[index];
      }).join(", ") || "No available and complete Leanbots");
    }
  }

  function showChartFallback() {
    document.querySelectorAll(".chart-frame").forEach(function (frame) {
      if (frame.querySelector(".chart-fallback")) return;
      frame.appendChild(el("p", "chart-fallback", "Chart library did not load."));
    });
  }

  function fillSelect(id, values) {
    var select = document.getElementById(id);
    values.forEach(function (name) {
      var option = el("option", "", name);
      option.value = name;
      select.appendChild(option);
    });
  }

  function keepBlankOption(id) {
    var select = document.getElementById(id);
    if (!select || !select.options) return;
    while (select.options.length > 1) select.remove(1);
  }

  function fillFilters() {
    keepBlankOption("year-filter");
    keepBlankOption("kit-filter");
    keepBlankOption("status-filter");
    keepBlankOption("visit-filter");
    var years = [];
    var kits = [];
    (data.leanbots || []).forEach(function (unit) {
      if (unit.yearArrived && years.indexOf(String(unit.yearArrived)) === -1) years.push(String(unit.yearArrived));
      if (unit.kitType && kits.indexOf(unit.kitType) === -1) kits.push(unit.kitType);
    });
    years.sort();
    kits.sort();
    fillSelect("year-filter", years);
    fillSelect("kit-filter", kits);
    keepBlankOption("location-filter");
    var places = [];
    var blankLocation = false;
    (data.leanbots || []).forEach(function (unit) {
      var place = String(unit.currentPhysicalLocationId || "").trim();
      if (!place) blankLocation = true;
      else if (places.indexOf(place) === -1) places.push(place);
    });
    places.sort();
    fillSelect("location-filter", places);
    if (blankLocation) {
      var none = el("option", "", "No location");
      none.value = "__none__";
      var locationSelect = document.getElementById("location-filter");
      if (locationSelect) locationSelect.appendChild(none);
    }
    var locationSelectNow = document.getElementById("location-filter");
    if (locationSelectNow && state.location) locationSelectNow.value = state.location;
    var statuses = ["Pending", "In progress", "Fixed", "Unrepairable", "Taken out"];
    var visits = [];
    (data.repairs || []).forEach(function (row) {
      if (row.status && statuses.indexOf(row.status) === -1) statuses.push(row.status);
      if (row.visitLocation && visits.indexOf(row.visitLocation) === -1) visits.push(row.visitLocation);
    });
    visits.sort();
    var statusSelect = document.getElementById("status-filter");
    var statusValue = statusSelect.value;
    statuses.forEach(function (name) {
      var option = el("option", "", name);
      option.value = name;
      statusSelect.appendChild(option);
    });
    statusSelect.value = statuses.indexOf(statusValue) === -1 ? "" : statusValue;
    var visitSelect = document.getElementById("visit-filter");
    var visitValue = visitSelect.value;
    fillSelect("visit-filter", visits);
    visitSelect.value = visits.indexOf(visitValue) === -1 ? "" : visitValue;
  }

  function refreshIcons() {
    if (window.lucide && typeof lucide.createIcons === "function") lucide.createIcons();
    document.querySelectorAll(".search svg, .section-nav svg, .stat-icon svg, .icon-btn svg, .pager-step svg, .remark-expand svg").forEach(function (svg) {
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

  function isoDate(date) {
    var month = String(date.getMonth() + 1);
    var day = String(date.getDate());
    if (month.length < 2) month = "0" + month;
    if (day.length < 2) day = "0" + day;
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function historyDateLabel(iso) {
    var date = parseDate(iso);
    if (!date) return iso || "";
    var month = String(date.getMonth() + 1);
    var day = String(date.getDate());
    if (month.length < 2) month = "0" + month;
    if (day.length < 2) day = "0" + day;
    return month + "/" + day + "/" + date.getFullYear();
  }

  function historyUnits() {
    return (data.leanbots || []).filter(function (unit) {
      if (state.historyKit && unit.kitType !== state.historyKit) return false;
      if (state.historyVersion && unit.version !== state.historyVersion) return false;
      if (state.historySerial && String(unit.serialNumber).toLowerCase().indexOf(state.historySerial.toLowerCase()) === -1) return false;
      return matchesQuery([unit.serialNumber, unit.kitType || "", unit.version || ""]);
    }).sort(function (a, b) {
      return String(a.serialNumber).localeCompare(String(b.serialNumber));
    });
  }

  function fillHistoryKits() {
    var select = document.getElementById("history-kit");
    if (!select) return;
    var current = state.historyKit;
    var names = {};
    (data.leanbots || []).forEach(function (unit) {
      if (unit.kitType) names[unit.kitType] = true;
    });
    select.innerHTML = "";
    var all = document.createElement("option");
    all.value = "";
    all.textContent = "All kit types";
    select.appendChild(all);
    Object.keys(names).sort().forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
    if (names[current]) select.value = current;
    else {
      state.historyKit = "";
      select.value = "";
    }
  }

  function renderHistory() {
    fillHistoryKits();
    var results = document.getElementById("history-results");
    var timeline = document.getElementById("history-timeline");
    if (!results || !timeline) return;
    results.textContent = "";
    timeline.textContent = "";
    var units = historyUnits();
    if (!units.some(function (unit) { return unit.serialNumber === state.historySelected; })) {
      state.historySelected = "";
    }
    var slice = pageSlice(units, state.historyPage, state.historyPageSize);
    state.historyPage = slice.page;
    if (!slice.rows.length) results.appendChild(el("p", "empty", "No Leanbots match."));
    slice.rows.forEach(function (unit) {
      var selected = unit.serialNumber === state.historySelected;
      var button = el("button", "history-result" + (selected ? " is-selected" : ""));
      button.type = "button";
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.appendChild(el("strong", "", unit.serialNumber));
      button.appendChild(el("span", "", (unit.kitType || "Kit type not recorded") + " · " + (unit.version || "Version not recorded")));
      button.addEventListener("click", function () {
        state.historySelected = unit.serialNumber;
        renderHistory();
      });
      results.appendChild(button);
    });
    renderPager("history-pager", slice, function (size) {
      state.historyPageSize = size;
      state.historyPage = 1;
      renderHistory();
    }, function (page) {
      state.historyPage = page;
      renderHistory();
    });
    var chosen = units.filter(function (unit) { return unit.serialNumber === state.historySelected; })[0];
    if (!chosen) {
      timeline.appendChild(el("p", "empty", "Select a Leanbot to see its history."));
      return;
    }
    var events = (chosen.events || []).slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });
    if (!events.length) {
      timeline.appendChild(el("p", "empty", "This Leanbot has no dated remarks yet."));
      return;
    }
    var list = document.createElement("ol");
    list.className = "timeline";
    events.forEach(function (event, index) {
      var item = document.createElement("li");
      item.className = "timeline-item" + (index === events.length - 1 ? " is-current" : "");
      var mark = document.createElement("span");
      mark.className = "timeline-mark";
      mark.setAttribute("aria-hidden", "true");
      item.appendChild(mark);
      var label = historyDateLabel(event.date);
      var copy = label && event.note ? label + ": " + event.note : (event.note || label);
      var body = document.createElement("div");
      body.className = "timeline-body";
      body.appendChild(el("p", "timeline-copy", copy));
      if (event.partsLine) body.appendChild(el("p", "timeline-parts", event.partsLine));
      item.appendChild(body);
      list.appendChild(item);
    });
    timeline.appendChild(list);
  }

  function downloadText(filename, text) {
    var blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function showBulkNotice(ok, text) {
    var notice = document.getElementById("repair-bulk-notice");
    if (!notice) return;
    notice.hidden = false;
    notice.className = ok ? "notice" : "notice tx-result-err";
    notice.textContent = text;
  }

  function refreshAfterSampleEdit() {
    var now = referenceDate();
    var summary = summarize(now);
    renderInsights(summary);
    renderStats(summary);
    renderReport(now);
    renderLeanbots();
    renderRepairs();
    renderHistory();
    paintCharts(chartPayload(now));
  }

  function applyCheckingUpdates(updates, whenIso) {
    if (!data.leanbots) data.leanbots = [];
    var api = window.DHPC_REPAIR_BULK || {};
    updates.forEach(function (update) {
      var parts = update.cells || update.parts || [];
      var display = api.shapeCheckingDisplay
        ? api.shapeCheckingDisplay(update.remarks || "", parts)
        : { issue: update.summary || "", note: "", timelineNote: update.summary || "", partsLine: "" };
      if (!display.issue && update.summary && api.shapeCheckingDisplay) {
        display = api.shapeCheckingDisplay(update.summary, parts);
      }
      var unit = data.leanbots.filter(function (item) {
        return item.serialNumber === update.serialNumber;
      })[0];
      if (!unit) {
        unit = { serialNumber: update.serialNumber, kitType: "", version: update.version, events: [] };
        data.leanbots.push(unit);
      }
      if (update.outcome !== "inspected") {
        data.repairs.push({
          unitId: update.serialNumber,
          issue: display.issue || update.summary || "",
          dateIn: whenIso,
          dateClosed: update.status === "Fixed" ? whenIso : "",
          status: update.status,
          technician: update.inspector || "Sample upload",
          notes: display.note || "",
          visitLocation: update.visitLocation || "",
          outcome: update.outcome || "",
          parts: update.cells || []
        });
      } else if (update.condition === "Functional" || update.condition === "Defective") {
        unit.overallCondition = update.condition;
        if (update.inspectionDate) unit.latestCompletedInspectionDate = String(update.inspectionDate).slice(0, 10);
      }
      if (update.remarks) {
        var noteLine = (update.inspectionDate || whenIso) + ": " + update.remarks;
        unit.remarks = unit.remarks ? unit.remarks + "\n" + noteLine : noteLine;
      }
      unit.events = unit.events || [];
      unit.events.push({
        date: whenIso,
        note: display.timelineNote || display.issue,
        partsLine: display.partsLine || ""
      });
    });
    refreshAfterSampleEdit();
  }

  function noticeLines(updates) {
    return updates.map(function (update) {
      return update.serialNumber + " " + update.version + " — " + update.summary;
    }).join("\n");
  }

  function postRepairBulk(updates) {
    var urlInput = document.getElementById("tx-webapp-url");
    var userInput = document.getElementById("tx-processed-by");
    var url = urlInput ? urlInput.value.trim() : "";
    if (!url) return Promise.resolve(null);
    var processedBy = userInput ? userInput.value.trim() : "";
    if (!processedBy) {
      return Promise.resolve({
        ok: false,
        errors: [{ message: "Select a USER_MASTER display name before the sheet can be updated." }]
      });
    }
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "repairBulk",
        data: {
          processedBy: processedBy,
          acknowledgeDamaged: true,
          lines: updates.map(function (update) {
            return {
              serialNumber: update.serialNumber,
              version: update.version,
              inspector: update.inspector,
              remarks: update.remarks,
              actionRequired: update.actionRequired,
              sourceRow: update.sourceRow,
              outcome: update.outcome,
              visitLocation: update.visitLocation,
              inspectionDate: update.inspectionDate || "",
              cells: (update.cells || []).map(function (cell) {
                return { component: cell.component, word: cell.word };
              })
            };
          })
        }
      })
    }).then(function (res) {
      return res.text().then(function (text) {
        try {
          return JSON.parse(text);
        } catch (e) {
          throw new Error("Non-JSON response (" + res.status + "): " + text.slice(0, 200));
        }
      });
    });
  }

  var loadingOverlay = {
    show: function (title, detail) {
      var box = document.getElementById("loading-overlay");
      var titleEl = document.getElementById("loading-title");
      var detailEl = document.getElementById("loading-detail");
      if (!box) return;
      if (titleEl) titleEl.textContent = title || "Working...";
      if (detailEl) detailEl.textContent = detail || "";
      box.hidden = false;
    },
    update: function (title, detail) {
      var titleEl = document.getElementById("loading-title");
      var detailEl = document.getElementById("loading-detail");
      if (titleEl && title != null) titleEl.textContent = title;
      if (detailEl && detail != null) detailEl.textContent = detail;
    },
    hide: function () {
      var box = document.getElementById("loading-overlay");
      if (box) box.hidden = true;
    }
  };
  window.DHPC_LOADING = loadingOverlay;

  function onRepairFile(file) {
    loadingOverlay.show("Reading checking file...", file && file.name ? file.name : "");
    var reader = new FileReader();
    reader.onerror = function () {
      loadingOverlay.hide();
      showBulkNotice(false, "Nothing was updated. Could not read the selected file.");
    };
    reader.onload = function () {
      window.DHPC_REPAIR_BULK.parseRepairCheckingFile(new Uint8Array(reader.result)).then(function (parsed) {
        if (!parsed.ok) {
          loadingOverlay.hide();
          showBulkNotice(false, "Nothing was updated.\n" + parsed.errors.join("\n"));
          return;
        }
        var replaced = (parsed.updates || []).some(function (update) {
          return (update.cells || []).some(function (cell) { return cell.word === "Replaced" || cell.action === "Replaced"; });
        });
        var ack = document.getElementById("repair-damage-ack");
        if (replaced && !(ack && ack.checked)) {
          loadingOverlay.hide();
          showBulkNotice(false, "Nothing was updated. Tick the acknowledgement that replaced components are marked as damaged.");
          return;
        }
        var when = isoDate(referenceDate());
        loadingOverlay.update("Uploading checking file...", parsed.updates.length + " Leanbot " + (parsed.updates.length === 1 ? "row" : "rows"));
        return postRepairBulk(parsed.updates).then(function (json) {
          if (json === null) {
            loadingOverlay.hide();
            applyCheckingUpdates(parsed.updates, when);
            showBulkNotice(true, "Updated " + parsed.updates.length + " Leanbot repair " + (parsed.updates.length === 1 ? "row" : "rows") + " on this page. The Google Sheet was not written. No web app URL is set, and this Apps Script source is not deployed.\n" + noticeLines(parsed.updates));
            return;
          }
          if (!json || !json.ok) {
            loadingOverlay.hide();
            var errors = ((json && json.errors) || []).map(function (error) { return error.message || String(error); });
            showBulkNotice(false, "Nothing was updated.\n" + (errors.join("\n") || "The sheet rejected the file."));
            return;
          }
          var applied = (json.updated || parsed.updates).map(function (item, index) {
            var local = parsed.updates[index] || {};
            return {
              serialNumber: item.serialNumber,
              version: item.version || local.version,
              summary: item.summary || local.summary,
              status: (item.outcome || local.outcome) === "inspected" ? "" : (item.status || local.status || "In progress"),
              inspector: local.inspector || "",
              cells: item.cells || local.cells || [],
              remarks: item.remarks != null ? item.remarks : (local.remarks || ""),
              outcome: item.outcome || local.outcome || "",
              condition: item.condition || local.condition || "",
              inspectionDate: item.inspectionDate || local.inspectionDate || ""
            };
          });
          showBulkNotice(true, "Updated " + applied.length + " Leanbot repair " + (applied.length === 1 ? "row" : "rows") + " on the sheet and on this page" + (json.transactionReference ? " (" + json.transactionReference + ")" : "") + ".\n" + noticeLines(applied));
          if (!window.DHPC_LOAD_SHEET) {
            applyCheckingUpdates(applied, when);
            return;
          }
          loadingOverlay.update("Reading the sheet...", "Copying deployability and condition");
          return window.DHPC_LOAD_SHEET({ refresh: true, keepPlace: true, quiet: true }).then(function (loaded) {
            loadingOverlay.hide();
            if (!loaded || !loaded.ok) applyCheckingUpdates(applied, when);
          });
        });
      }).catch(function (err) {
        loadingOverlay.hide();
        var message = String(err && err.message ? err.message : err);
        if (/failed to fetch/i.test(message)) {
          message = "The browser could not reach the web app. Its address sent the request to a Google sign-in page, so nothing was posted.";
        }
        showBulkNotice(false, "Nothing was updated. Request failed.\n" + message);
      });
    };
    reader.readAsArrayBuffer(file);
  }

  function spy() {
    var current = "overview";
    ["overview", "inventory", "repairs", "history", "reports", "transactions", "guide"].forEach(function (id) {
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
      state.leanbotPage = 1;
      state.stockPage = 1;
      state.repairPage = 1;
      state.historyPage = 1;
      renderLeanbots();
      renderInventory();
      renderRepairs();
      renderHistory();
    });
    document.getElementById("leanbot-serial").addEventListener("input", function (event) {
      state.leanbotSerial = String(event.target.value || "").trim();
      state.leanbotPage = 1;
      renderLeanbots();
    });
    document.getElementById("year-filter").addEventListener("change", function (event) {
      state.year = event.target.value;
      state.leanbotPage = 1;
      renderLeanbots();
    });
    document.getElementById("kit-filter").addEventListener("change", function (event) {
      state.kit = event.target.value;
      state.leanbotPage = 1;
      renderLeanbots();
    });
    document.getElementById("version-filter").addEventListener("change", function (event) {
      state.version = event.target.value;
      state.leanbotPage = 1;
      renderLeanbots();
    });
    var viewToggle = document.getElementById("leanbot-view-toggle");
    if (viewToggle) {
      viewToggle.addEventListener("click", function () {
        var nextAdvanced = state.leanbotView !== "advanced";
        state.leanbotView = nextAdvanced ? "advanced" : "simple";
        if (!nextAdvanced) {
          state.acquiredFrom = "";
          state.acquiredTo = "";
          state.location = "";
          var fromInput = document.getElementById("acquired-from");
          var toInput = document.getElementById("acquired-to");
          var locationInput = document.getElementById("location-filter");
          if (fromInput) fromInput.value = "";
          if (toInput) toInput.value = "";
          if (locationInput) locationInput.value = "";
        }
        viewToggle.setAttribute("aria-checked", nextAdvanced ? "true" : "false");
        viewToggle.classList.toggle("is-advanced", nextAdvanced);
        syncLeanbotView();
        renderLeanbots();
      });
    }
    var acquiredFrom = document.getElementById("acquired-from");
    var acquiredTo = document.getElementById("acquired-to");
    var locationFilter = document.getElementById("location-filter");
    if (acquiredFrom) {
      acquiredFrom.addEventListener("change", function (event) {
        state.acquiredFrom = event.target.value;
        state.leanbotPage = 1;
        renderLeanbots();
      });
    }
    if (acquiredTo) {
      acquiredTo.addEventListener("change", function (event) {
        state.acquiredTo = event.target.value;
        state.leanbotPage = 1;
        renderLeanbots();
      });
    }
    if (locationFilter) {
      locationFilter.addEventListener("change", function (event) {
        state.location = event.target.value;
        state.leanbotPage = 1;
        renderLeanbots();
      });
    }
    syncLeanbotView();
    document.getElementById("category-filter").addEventListener("change", function (event) {
      state.category = event.target.value;
      state.stockPage = 1;
      renderInventory();
    });
    document.getElementById("status-filter").addEventListener("change", function (event) {
      state.repairStatus = event.target.value;
      state.repairPage = 1;
      renderRepairs();
    });
    document.getElementById("repair-from").addEventListener("change", function (event) {
      state.repairFrom = event.target.value;
      state.repairPage = 1;
      renderRepairs();
    });
    document.getElementById("repair-to").addEventListener("change", function (event) {
      state.repairTo = event.target.value;
      state.repairPage = 1;
      renderRepairs();
    });
    document.getElementById("visit-filter").addEventListener("change", function (event) {
      state.repairVisit = event.target.value;
      state.repairPage = 1;
      renderRepairs();
    });
    document.getElementById("history-kit").addEventListener("change", function (event) {
      state.historyKit = event.target.value;
      state.historyPage = 1;
      renderHistory();
    });
    document.getElementById("history-version").addEventListener("change", function (event) {
      state.historyVersion = event.target.value;
      state.historyPage = 1;
      renderHistory();
    });
    document.getElementById("history-serial").addEventListener("input", function (event) {
      state.historySerial = String(event.target.value || "").trim();
      state.historyPage = 1;
      renderHistory();
    });
    document.getElementById("repair-template-btn").addEventListener("click", function () {
      showBulkNotice(true, "Downloaded leanbot-repair-checking.xlsx. Fill one row per Leanbot. Use the dropdowns. Version must be V1, V2, or V3. Then upload the filled file.");
    });
    document.getElementById("repair-upload").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) onRepairFile(file);
    });
    document.getElementById("monthly-download-btn").addEventListener("click", function () {
      var when = referenceDate();
      var csv = window.DHPC_MONTHLY.buildMonthlyReportCsv(data, when);
      var name = window.DHPC_MONTHLY.filename(when);
      downloadText(name, csv);
      var notice = document.getElementById("monthly-notice");
      notice.hidden = false;
      notice.textContent = data.sample
        ? "Downloaded " + name + ". The counts are the labeled sample on this page. MONTHLY_REPORT was not written."
        : "Downloaded " + name + ". The counts are the rows read from the spreadsheet. MONTHLY_REPORT was not written.";
    });
    var sheetToggle = document.getElementById("sheet-target-toggle");
    function paintSheetToggle() {
      if (!sheetToggle) return;
      var live = window.DHPC_CONFIG && window.DHPC_CONFIG.env === "live";
      sheetToggle.classList.toggle("is-live", !!live);
      sheetToggle.setAttribute("aria-checked", live ? "true" : "false");
    }
    paintSheetToggle();
    if (sheetToggle) {
      sheetToggle.addEventListener("click", function () {
        var live = window.DHPC_CONFIG && window.DHPC_CONFIG.env === "live";
        if (window.DHPC_SHEET_TARGET) window.DHPC_SHEET_TARGET.apply(live ? "test" : "live");
        paintSheetToggle();
        window.dispatchEvent(new CustomEvent("dhpc-sheet-target"));
        if (window.DHPC_LOAD_SHEET) window.DHPC_LOAD_SHEET();
      });
    }
    document.getElementById("theme-btn").addEventListener("click", function () {
      var next = themeName() === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("dhpc-theme", next);
      syncThemeButton();
      paintCharts(chartPayload(referenceDate()));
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
    var tip = document.createElement("div");
    tip.className = "nav-tip";
    tip.hidden = true;
    if (document.body) document.body.appendChild(tip);
    function hideTip() { tip.hidden = true; }
    Array.prototype.forEach.call(document.querySelectorAll("[data-tip]"), function (node) {
      function show() {
        var box = node.getBoundingClientRect();
        var width = 260;
        var nav = document.querySelector(".section-nav");
        var navRight = nav ? nav.getBoundingClientRect().right : box.right;
        var left = navRight + 8;
        var limit = (window.innerWidth || 0) - width - 8;
        if (left > limit) left = Math.max(8, box.left);
        tip.textContent = node.getAttribute("data-tip") || "";
        tip.hidden = false;
        tip.style.left = left + "px";
        tip.style.top = Math.max(8, box.top) + "px";
      }
      node.addEventListener("mouseenter", show);
      node.addEventListener("mouseleave", hideTip);
      if (node.classList && node.classList.contains("has-tip")) {
        node.addEventListener("focus", show);
        node.addEventListener("blur", hideTip);
      }
    });
    window.addEventListener("scroll", hideTip, { passive: true });
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 900 && window.innerHeight >= 520) setMenu(false);
    });
    spy();
  }

  function paintAll() {
    var pill = document.querySelector(".sample-pill");
    if (pill) pill.hidden = !data.sample;
    var now = referenceDate();
    var summary = summarize(now);
    fillFilters();
    renderInsights(summary);
    renderStats(summary);
    renderLeanbots();
    renderInventory();
    renderRepairs();
    renderHistory();
    renderReport(now);
    paintCharts(chartPayload(now));
    var historyInsight = document.getElementById("history-insight");
    if (historyInsight && !data.sample) {
      historyInsight.textContent = "Filter by kit type, serial number, and version. The notes are the movement remarks read from the spreadsheet.";
    }
  }

  window.DHPC_DEPLOYED_LOCATIONS = deployedLocationSlices;

  window.DHPC_RENDER_STOCK = function () {
    renderInventory();
  };

  window.DHPC_APPLY_SHEET = function (next, options) {
    if (!next || !Array.isArray(next.leanbots)) return;
    var keep = options && options.keepPlace;
    var selected = state.historySelected;
    data = next;
    data.inventory = next.inventory || [];
    data.repairs = next.repairs || [];
    data.sample = false;
    if (!keep) {
      state.leanbotPage = 1;
      state.stockPage = 1;
      state.repairPage = 1;
      state.historyPage = 1;
      state.historySelected = "";
    } else if (selected && !(data.leanbots || []).some(function (unit) { return unit.serialNumber === selected; })) {
      state.historySelected = "";
    }
    paintAll();
  };

  var now = referenceDate();
  var payload = chartPayload(now);
  paintAll();
  syncThemeButton();
  bind(payload);
})();
