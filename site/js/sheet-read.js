/* Reads LEANBOT_INVENTORY_VIEW (gid 1023) on the test copy.
   Tries the web app action "sheet" first. If that deployment does not
   have the action yet, reads the same spreadsheet with a script tag. */
(function () {
  var SHEET_ID = "1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU";
  var TABS = [
    { gid: 1023, name: "view" },
    { gid: 1002, name: "materials" },
    { gid: 1003, name: "components" },
    { gid: 1012, name: "movements" },
    { gid: 1015, name: "repairs" }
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

  function pageShape(tables) {
    var view = tables.view || [];
    var movements = tables.movements || [];
    var eventsBySerial = {};
    movements.forEach(function (row) {
      var serial = String(row["Serial Number"] || "").trim();
      var note = String(row.Remarks || "").trim() || String(row["Transaction Type"] || "").trim();
      if (!serial || !note) return;
      if (!eventsBySerial[serial]) eventsBySerial[serial] = [];
      eventsBySerial[serial].push({
        date: String(row["Transaction Date"] || row["System Timestamp"] || "").slice(0, 10),
        note: note
      });
    });
    var leanbots = view.map(function (row) {
      var serial = String(row["Serial Number"] || "").trim();
      var remarks = String(row.Remarks || "").trim();
      var events = (eventsBySerial[serial] || []).slice();
      if (remarks && !events.some(function (event) { return event.note === remarks; })) {
        events.push({
          date: String(row["Latest Completed Inspection Date"] || "").slice(0, 10),
          note: remarks
        });
      }
      return {
        serialNumber: serial,
        kitType: String(row["Kit Type"] || ""),
        version: String(row.Version || ""),
        yearArrived: String(row["Year Arrived"] || ""),
        deployability: String(row.Deployability || ""),
        currentStatus: String(row["Current Status"] || ""),
        overallCondition: String(row["Overall Condition"] || ""),
        events: events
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
        reorder: Number(String(row["Minimum Stock"] || "").replace(/,/g, "")) || 0,
        priorQty: Number(String(row["Beginning Stock"] || "").replace(/,/g, "")) || 0,
        uom: String(row["Unit of Measurement"] || "")
      });
    });
    (tables.components || []).forEach(function (row) {
      var name = String(row["Component Name"] || "").trim();
      var qtyMatch = /quantity\s+(\d+)/i.exec(String(row.Notes || ""));
      if (!name || !qtyMatch) return;
      inventory.push({
        id: name,
        name: name,
        category: "Components",
        qty: Number(qtyMatch[1]) || 0,
        reorder: 0,
        priorQty: Number(qtyMatch[1]) || 0,
        uom: ""
      });
    });
    var repairs = (tables.repairs || []).map(function (row) {
      return {
        unitId: String(row["Serial Number"] || "").trim(),
        issue: String(row.Remarks || row["Transaction Type"] || ""),
        dateIn: String(row["System Timestamp"] || "").slice(0, 10),
        dateClosed: "",
        status: "In progress",
        technician: String(row["Processed By"] || ""),
        notes: String(row.Remarks || "")
      };
    }).filter(function (row) { return row.unitId; });
    return {
      sample: false,
      notice: "Read from LEANBOT_INVENTORY_VIEW on the test copy.",
      leanbots: leanbots,
      inventory: inventory,
      repairs: repairs
    };
  }

  function loadGviz(gid) {
    return new Promise(function (resolve, reject) {
      window.google = window.google || {};
      window.google.visualization = window.google.visualization || {};
      window.google.visualization.Query = {
        setResponse: function (response) {
          if (!response || response.status !== "ok" || !response.table) {
            var message = response && response.errors && response.errors[0]
              ? response.errors[0].detailed_message || response.errors[0].message
              : "The spreadsheet did not return LEANBOT_INVENTORY_VIEW.";
            reject(new Error(message));
            return;
          }
          resolve(objectsFromTable(response.table));
        }
      };
      var script = document.createElement("script");
      script.src = "https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/gviz/tq?tqx=out:json&gid=" + gid + "&headers=1";
      script.onerror = function () {
        reject(new Error("The browser could not load the test copy."));
      };
      document.head.appendChild(script);
    });
  }

  function loadFromSheet() {
    var tables = {};
    var chain = Promise.resolve();
    TABS.forEach(function (tab) {
      chain = chain.then(function () {
        return loadGviz(tab.gid).then(function (rows) { tables[tab.name] = rows; });
      });
    });
    return chain.then(function () { return pageShape(tables); });
  }

  function apply(payload) {
    if (window.DHPC_APPLY_SHEET) window.DHPC_APPLY_SHEET(payload);
  }

  window.DHPC_LOAD_SHEET = function (webAppUrl) {
    var notice = document.getElementById("notice");
    if (notice) notice.textContent = "Reading LEANBOT_INVENTORY_VIEW on the test copy.";
    function fromSheet() {
      return loadFromSheet().then(apply).catch(function (error) {
        if (notice) {
          notice.textContent = "The page could not read the test copy. " + (error && error.message ? error.message : "");
        }
      });
    }
    if (!webAppUrl) return fromSheet();
    return fetch(webAppUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "sheet", data: {} })
    }).then(function (res) { return res.json(); }).then(function (json) {
      if (json && json.ok && Array.isArray(json.leanbots)) {
        apply(json);
        return;
      }
      return fromSheet();
    }).catch(fromSheet);
  };
})();
