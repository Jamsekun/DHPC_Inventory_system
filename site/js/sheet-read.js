/* Reads LEANBOT_MASTER on the spreadsheet named in config.js.
   Serial Number there is text, so 000000 stays 000000. */
(function () {
  var TABS = [
    { sheet: "LEANBOT_MASTER", name: "view" },
    { sheet: "MATERIALS_MASTER", name: "materials" },
    { sheet: "COMPONENT_MASTER", name: "components" },
    { sheet: "LEANBOT_MOVEMENT_LOG", name: "movements" },
    { sheet: "LEANBOT_REPAIR_LOG", name: "repairs" },
    { sheet: "INSPECTION_COMPONENT_DETAILS", name: "partRows" }
  ];

  function cellText(value) {
    if (value == null) return "";
    var text = String(value);
    var match = /Date\((\d+),(\d+),(\d+)\)/.exec(text);
    if (!match) return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text;
    var month = String(Number(match[2]) + 1);
    var day = String(match[3]);
    if (month.length < 2) month = "0" + month;
    if (day.length < 2) day = "0" + day;
    return match[1] + "-" + month + "-" + day;
  }

  function objectsFromTable(table) {
    var cols = (table.cols || []).map(function (col) { return col.label || ""; });
    return (table.rows || []).map(function (row) {
      var obj = {};
      cols.forEach(function (name, index) {
        if (!name) return;
        var cell = row.c && row.c[index];
        var value = cell ? (cell.f != null && cell.f !== "" ? cell.f : cell.v) : "";
        obj[name] = cellText(value);
      });
      return obj;
    });
  }

  function partWord(row) {
    var action = String(row.Action || "").trim();
    var presence = String(row.Presence || "").trim();
    var functionality = String(row.Functionality || "").trim();
    if (action === "Fixed" || action === "Replaced" || action === "Added" || action === "Removed") return action;
    if (presence === "Missing") return "Missing";
    if (presence === "N/A") return "N/A";
    if (functionality === "Defective") return "Defective";
    if (functionality === "Not Tested") return "Present";
    if (functionality === "Working") return "Working";
    if (presence === "Present") return "Present";
    return "";
  }

  function detailForWord(word) {
    var map = {
      "Working": { presence: "Present", functionality: "Working", action: "None" },
      "Present": { presence: "Present", functionality: "Not Tested", action: "None" },
      "Missing": { presence: "Missing", functionality: "N/A", action: "None" },
      "Not Present": { presence: "Missing", functionality: "N/A", action: "None" },
      "Defective": { presence: "Present", functionality: "Defective", action: "None" },
      "Not Working": { presence: "Present", functionality: "Defective", action: "None" },
      "Fixed": { presence: "Present", functionality: "Working", action: "Fixed" },
      "Replaced": { presence: "Present", functionality: "Working", action: "Replaced" },
      "Added": { presence: "Present", functionality: "Working", action: "Added" },
      "N/A": { presence: "N/A", functionality: "N/A", action: "None" }
    };
    return map[word] || null;
  }

  function statusFromOutcome(outcome) {
    if (outcome === "succeeded") return "Fixed";
    if (outcome === "stopTrying") return "Unrepairable";
    if (outcome === "leasedTakeOut") return "Taken out";
    if (outcome === "failed") return "In progress";
    return "In progress";
  }

  function partsForRepair(serial, txn, details) {
    if (!txn) return [];
    var names = (window.DHPC_REPAIR_BULK && window.DHPC_REPAIR_BULK.parts) || [];
    var matches = (details || []).filter(function (row) {
      return String(row["Serial Number"] || "").trim() === serial
        && String(row["Transaction ID / Transaction Reference"] || "").trim() === txn;
    });
    var wide = matches.filter(function (row) {
      return names.some(function (name) { return Object.prototype.hasOwnProperty.call(row, name); })
        && !String(row["Component Name"] || "").trim();
    })[0];
    if (wide) {
      return names.map(function (name) {
        var word = String(wide[name] || "").trim();
        var detail = detailForWord(word);
        if (!word || !detail) return null;
        return { component: name, word: word, presence: detail.presence, functionality: detail.functionality, action: detail.action };
      }).filter(Boolean);
    }
    return matches.map(function (row) {
      var word = partWord(row);
      var detail = detailForWord(word) || {};
      return {
        component: String(row["Component Name"] || "").trim(),
        word: word,
        presence: detail.presence || "",
        functionality: detail.functionality || "",
        action: detail.action || ""
      };
    }).filter(function (part) { return part.component && part.word; });
  }

  function notesOverlap(left, right) {
    var a = String(left || "").trim();
    var b = String(right || "").trim();
    if (!a || !b) return false;
    return a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0;
  }

  function dateFromLine(line, fallback) {
    var match = String(line || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!match) return fallback || "";
    var month = match[1].length < 2 ? "0" + match[1] : match[1];
    var day = match[2].length < 2 ? "0" + match[2] : match[2];
    return match[3] + "-" + month + "-" + day;
  }

  function pageShape(tables) {
    var api = window.DHPC_REPAIR_BULK || {};
    var view = tables.view || [];
    var movements = tables.movements || [];
    var details = tables.partRows || [];
    var repairRows = tables.repairs || [];
    var eventsBySerial = {};
    function ensure(serial) {
      if (!eventsBySerial[serial]) eventsBySerial[serial] = [];
      return eventsBySerial[serial];
    }
    function shape(raw, parts) {
      if (api.shapeCheckingDisplay) return api.shapeCheckingDisplay(raw, parts);
      return { issue: raw, note: raw, timelineNote: raw, partsLine: "" };
    }
    movements.forEach(function (row) {
      var serial = String(row["Serial Number"] || "").trim();
      var note = String(row.Remarks || "").trim() || String(row["Transaction Type"] || "").trim();
      if (!serial || !note) return;
      var display = shape(note, []);
      ensure(serial).push({
        date: String(row["Transaction Date"] || row["System Timestamp"] || "").slice(0, 10),
        note: display.timelineNote || note,
        partsLine: display.partsLine || ""
      });
    });
    repairRows.forEach(function (row) {
      var serial = String(row["Serial Number"] || "").trim();
      if (!serial) return;
      var txn = String(row["Transaction ID / Transaction Reference"] || "").trim();
      var raw = String(row.Remarks || "").trim();
      var display = shape(raw, partsForRepair(serial, txn, details));
      if (!display.timelineNote && !display.partsLine && !raw) return;
      ensure(serial).push({
        date: String(row["System Timestamp"] || "").slice(0, 10),
        note: display.timelineNote,
        partsLine: display.partsLine || "",
        raw: raw
      });
    });
    var leanbots = view.map(function (row) {
      var serialValue = row["Serial Number"];
      var serial = serialValue === null || serialValue === undefined ? "" : String(serialValue).trim();
      var remarks = String(row.Remarks || "").trim();
      var events = (eventsBySerial[serial] || []).slice();
      var fallbackDate = String(row["Latest Completed Inspection Date"] || "").slice(0, 10);
      if (remarks) {
        remarks.split(/\n/).forEach(function (line) {
          var trimmed = line.trim();
          if (!trimmed) return;
          var parsed = api.parseChecklistRemark ? api.parseChecklistRemark(trimmed) : { checklist: false, note: trimmed, parts: [] };
          if (parsed.checklist && events.some(function (event) { return event.raw; })) return;
          var human = parsed.note || "";
          if (events.some(function (event) {
            return notesOverlap(event.note, human) || notesOverlap(event.raw, trimmed);
          })) return;
          var display = api.checklistView
            ? api.checklistView(parsed.checklist ? parsed.parts : [], human)
            : { timelineNote: trimmed, partsLine: "" };
          if (!display.timelineNote && !display.partsLine) return;
          events.push({
            date: dateFromLine(trimmed, fallbackDate),
            note: display.timelineNote,
            partsLine: display.partsLine || ""
          });
        });
      }
      return {
        serialNumber: serial,
        kitType: String(row["Kit Type"] || ""),
        version: String(row.Version || ""),
        acquisitionDate: String(row["Acquisition Date"] || ""),
        yearArrived: String(row["Year Arrived"] || ""),
        acquisitionReference: String(row["Acquisition Reference"] || ""),
        currentPhysicalLocationId: String(row["Current Physical Location ID"] || ""),
        assignedSchoolId: String(row["Assigned School ID"] || ""),
        assignedBusinessPartnerId: String(row["Assigned Business Partner ID"] || ""),
        soldOrLeased: String(row["Sold or Leased"] || ""),
        deployability: String(row.Deployability || ""),
        currentStatus: String(row["Current Status"] || ""),
        overallCondition: String(row["Overall Condition"] || ""),
        latestCompletedInspectionDate: String(row["Latest Completed Inspection Date"] || ""),
        latestInspectionId: String(row["Latest Inspection ID"] || ""),
        repairStatus: String(row["Repair Status"] || ""),
        remarks: remarks,
        createdAt: String(row["Created At"] || ""),
        createdBy: String(row["Created By"] || ""),
        updatedAt: String(row["Updated At"] || ""),
        updatedBy: String(row["Updated By"] || ""),
        events: events.map(function (event) {
          return { date: event.date, note: event.note, partsLine: event.partsLine || "" };
        })
      };
    }).filter(function (row) { return row.serialNumber; });
    var inventory = [];
    (tables.materials || []).forEach(function (row) {
      var id = String(row["Material ID"] || "").trim();
      if (!id) return;
      inventory.push({
        id: id,
        name: String(row["Material Name"] || ""),
        category: "Materials",
        qty: Number(String(row["Current Usable Stock"] || "").replace(/,/g, "")) || 0,
        damaged: Number(String(row["Damaged Stock"] || "").replace(/,/g, "")) || 0,
        reorder: Number(String(row["Minimum Stock"] || "").replace(/,/g, "")) || 0,
        priorQty: Number(String(row["Beginning Stock"] || "").replace(/,/g, "")) || 0,
        uom: String(row["Unit of Measurement"] || ""),
        active: String(row["Active/Inactive"] || "").trim() === "Inactive" ? "Inactive" : "Active",
        location: String(row.Location || row["Location ID"] || ""),
        remarks: String(row["Remarks"] || "")
      });
    });
    (tables.components || []).forEach(function (row) {
      var name = String(row["Component Name"] || "").trim();
      if (!name) return;
      if (String(row["Active/Inactive"] || "").trim() === "Inactive") return;
      var hasUsable = Object.prototype.hasOwnProperty.call(row, "Usable");
      var hasOnHand = Object.prototype.hasOwnProperty.call(row, "On Hand");
      var qty;
      var damaged = Number(String(row.Damaged == null ? "" : row.Damaged).replace(/,/g, "")) || 0;
      var reorder;
      if (hasUsable && String(row.Usable == null ? "" : row.Usable).trim() !== "") {
        qty = Number(String(row.Usable).replace(/,/g, "")) || 0;
        reorder = Number(String(row.Minimum == null ? "" : row.Minimum).replace(/,/g, "")) || 0;
      } else if (hasOnHand) {
        qty = Number(String(row["On Hand"] == null ? "" : row["On Hand"]).replace(/,/g, "")) || 0;
        reorder = Number(String(row.Minimum == null ? "" : row.Minimum).replace(/,/g, "")) || 0;
      } else {
        var qtyMatch = /quantity\s+(\d+)/i.exec(String(row.Notes || ""));
        qty = qtyMatch ? Number(qtyMatch[1]) || 0 : 0;
        reorder = 0;
      }
      inventory.push({
        id: name,
        name: name,
        category: "Components",
        qty: qty,
        damaged: damaged,
        location: String(row.Location || ""),
        reorder: reorder,
        priorQty: qty,
        uom: "",
        active: String(row["Active/Inactive"] || "").trim() === "Inactive" ? "Inactive" : "Active"
      });
    });
    var repairs = repairRows.map(function (row) {
      var serial = String(row["Serial Number"] || "").trim();
      var txn = String(row["Transaction ID / Transaction Reference"] || "").trim();
      var raw = String(row.Remarks || "").trim();
      var parts = partsForRepair(serial, txn, details);
      var display = shape(raw, parts);
      var outcome = String(row.Outcome || "").trim();
      var kitType = "";
      view.some(function (master) {
        var masterSerial = master["Serial Number"] === null || master["Serial Number"] === undefined ? "" : String(master["Serial Number"]).trim();
        if (masterSerial !== serial) return false;
        kitType = String(master["Kit Type"] || "");
        return true;
      });
      return {
        unitId: serial,
        kitType: kitType,
        issue: display.issue || String(row["Transaction Type"] || ""),
        dateIn: String(row["System Timestamp"] || "").slice(0, 10),
        dateClosed: "",
        status: outcome ? statusFromOutcome(outcome) : "In progress",
        technician: String(row["Processed By"] || ""),
        notes: display.note || "",
        visitLocation: String(row["Visit Location"] || "").trim(),
        outcome: outcome,
        parts: parts
      };
    }).filter(function (row) { return row.unitId; });
    return {
      sample: false,
      notice: "Read from LEANBOT_MASTER on the " + envLabel() + ". Serial numbers stay text.",
      leanbots: leanbots,
      inventory: inventory,
      repairs: repairs
    };
  }

  function envLabel() {
    var cfg = window.DHPC_CONFIG || {};
    return cfg.envLabel || "connected spreadsheet";
  }

  function sheetId() {
    var cfg = window.DHPC_CONFIG || {};
    return cfg.spreadsheetId || "";
  }

  var loadToken = 0;
  var gvizSeq = 0;

  function loadGviz(tab, token, cacheKey) {
    return new Promise(function (resolve, reject) {
      var id = "dhpcGviz" + (++gvizSeq);
      var script = document.createElement("script");
      var settled = false;
      function finish(fn) {
        if (settled) return;
        settled = true;
        try { delete window[id]; } catch (e) { window[id] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
        fn();
      }
      window[id] = function (response) {
        finish(function () {
          if (token !== loadToken) {
            reject(new Error("stale"));
            return;
          }
          if (!response || response.status !== "ok" || !response.table) {
            var message = response && response.errors && response.errors[0]
              ? response.errors[0].detailed_message || response.errors[0].message
              : "The spreadsheet did not return LEANBOT_MASTER.";
            reject(new Error(message));
            return;
          }
          resolve(objectsFromTable(response.table));
        });
      };
      var query = tab.sheet ? "sheet=" + encodeURIComponent(tab.sheet) : "gid=" + tab.gid;
      var src = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(sheetId())
        + "/gviz/tq?tqx=" + encodeURIComponent("out:json;responseHandler:" + id)
        + "&" + query + "&headers=1";
      if (cacheKey) src += "&t=" + encodeURIComponent(String(cacheKey));
      script.src = src;
      script.onerror = function () {
        finish(function () {
          reject(new Error(token !== loadToken ? "stale" : "The browser could not load the " + envLabel() + "."));
        });
      };
      document.head.appendChild(script);
    });
  }

  function loadFromSheet(cacheKey) {
    var id = sheetId();
    if (!id) {
      return Promise.reject(new Error("config.js has no spreadsheet id."));
    }
    var token = ++loadToken;
    var tables = {};
    var chain = Promise.resolve();
    TABS.forEach(function (tab) {
      chain = chain.then(function () {
        if (token !== loadToken) throw new Error("stale");
        return loadGviz(tab, token, cacheKey).then(function (rows) { tables[tab.name] = rows; });
      });
    });
    return chain.then(function () {
      if (token !== loadToken) throw new Error("stale");
      return pageShape(tables);
    });
  }

  function apply(payload, options) {
    if (window.DHPC_APPLY_SHEET) window.DHPC_APPLY_SHEET(payload, options);
  }

  window.DHPC_LOAD_SHEET = function (options) {
    options = options || {};
    var notice = document.getElementById("notice");
    var label = envLabel();
    if (notice && !options.quiet) {
      notice.classList.add("is-loading");
      notice.textContent = "Reading LEANBOT_MASTER on the " + label + ".";
    }
    var cacheKey = options.refresh ? String(Date.now()) : "";
    return loadFromSheet(cacheKey).then(function (payload) {
      if (notice && !options.quiet) notice.classList.remove("is-loading");
      apply(payload, options);
      return { ok: true };
    }).catch(function (error) {
      if (error && error.message === "stale") return { ok: false, stale: true };
      if (notice) {
        notice.classList.remove("is-loading");
        notice.textContent = "The page could not read the " + label + ". The lists still show the last successful read. " + (error && error.message ? error.message : "");
      }
      return { ok: false };
    });
  };
})();
