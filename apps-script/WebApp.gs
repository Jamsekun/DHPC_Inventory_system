/**
 * Web app HTTP entry points for DHPC Inventory (Plan 02 Phase E).
 *
 * Accepts POST requests with a JSON body (sent as text/plain or application/json
 * so browser requests from static GitHub Pages avoid CORS preflight):
 *   { "action": "register" | "move" | "inspect" | "repair" | "materials" | "materialsBatch" | "materialMaster" | "componentStock" | "componentStockBatch" | "sheet" | "ping", "data": { ... } }
 *
 * Returns JSON via ContentService. Does not store state outside the spreadsheet.
 */

var WEB_APP_ACTIONS_ = {
  editField: 'postLeanbotFieldEdit',
  register: 'postLeanbotRegistration',
  registerBatch: 'postLeanbotRegistrationBatch',
  move: 'postLeanbotMovements',
  inspect: 'postLeanbotInspection',
  repair: 'postLeanbotRepair',
  repairBulk: 'postLeanbotRepairBulk',
  materials: 'postMaterialsTransactions',
  materialsBatch: 'postMaterialsBatch',
  materialMaster: 'postMaterialMaster',
  componentStock: 'postComponentStock',
  componentStockBatch: 'postComponentStockBatch',
  correct: 'correctLeanbotTransaction',
  cancel: 'cancelLeanbotTransaction',
  masterChange: 'changeMasterData',
  backup: 'createInventoryBackup',
  restore: 'restoreInventoryBackup',
  migrate: 'migrateHistoricalInventory',
  sheet: 'readBoundSheet_',
  views: 'refreshViews'
};

function doGet() {
  return jsonOutput_({
    ok: true,
    service: 'dhpc-inventory',
    actions: Object.keys(WEB_APP_ACTIONS_)
  });
}

function doPost(e) {
  var raw = e && e.postData && typeof e.postData.contents === 'string'
    ? e.postData.contents
    : '';
  var result = handleWebAppPostRaw_(raw);
  return jsonOutput_(result);
}

function handleWebAppPostRaw_(raw, handlers) {
  var payload;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch (err) {
    return {
      ok: false,
      errors: [{ code: 'INVALID_JSON', message: 'Request body must be valid JSON.' }]
    };
  }
  return routeWebAppPost_(payload, handlers);
}

function routeWebAppPost_(payload, handlers) {
  if (!payload || typeof payload !== 'object') {
    return {
      ok: false,
      errors: [{ code: 'INVALID_PAYLOAD', message: 'Request body must be a JSON object.' }]
    };
  }
  var action = String(payload.action || '').trim();
  if (action === 'ping') {
    return {
      ok: true,
      service: 'dhpc-inventory',
      actions: Object.keys(WEB_APP_ACTIONS_)
    };
  }
  var fnName = WEB_APP_ACTIONS_[action];
  if (!fnName) {
    return {
      ok: false,
      errors: [{ code: 'UNKNOWN_ACTION', message: 'Unknown action "' + action + '".' }]
    };
  }
  var data = payload.data && typeof payload.data === 'object' ? payload.data : payload;
  var fn = handlers && typeof handlers[action] === 'function'
    ? handlers[action]
    : (typeof globalThis !== 'undefined' && typeof globalThis[fnName] === 'function' ? globalThis[fnName] : null);
  if (!fn) {
    return {
      ok: false,
      errors: [{ code: 'HANDLER_MISSING', message: 'Handler "' + fnName + '" is not available.' }]
    };
  }
  try {
    return fn(data);
  } catch (err) {
    return {
      ok: false,
      errors: [{ code: 'INTERNAL_ERROR', message: String(err && err.message ? err.message : err) }]
    };
  }
}

/**
 * Read-only snapshot for the page. The Leanbot list is LEANBOT_MASTER so a
 * text serial such as 000000 stays 000000. The script reads whichever
 * spreadsheet it is bound to, live or test copy.
 */
function readBoundSheet_() {
  if (typeof SpreadsheetApp === 'undefined') {
    return {
      ok: false,
      errors: [{ code: 'NO_SPREADSHEET', message: 'This web app is not running inside a spreadsheet.' }]
    };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    return {
      ok: false,
      errors: [{ code: 'NO_SPREADSHEET', message: 'This web app is not bound to a spreadsheet.' }]
    };
  }
  var zone = ss.getSpreadsheetTimeZone() || 'Asia/Manila';
  function cellText_(value) {
    if (value instanceof Date) return Utilities.formatDate(value, zone, 'yyyy-MM-dd');
    if (value === null || value === undefined) return '';
    return value;
  }
  function table_(name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) return [];
    var values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues();
    var headers = values[0].map(function (header) { return String(header || '').trim(); });
    var out = [];
    var rowIndex;
    for (rowIndex = 1; rowIndex < values.length; rowIndex++) {
      var row = {};
      var any = false;
      headers.forEach(function (header, column) {
        if (!header) return;
        var text = cellText_(values[rowIndex][column]);
        row[header] = text;
        if (String(text).trim()) any = true;
      });
      if (any) out.push(row);
    }
    return out;
  }
  var view = table_('LEANBOT_MASTER');
  var movements = table_('LEANBOT_MOVEMENT_LOG');
  var materials = table_('MATERIALS_MASTER');
  var components = table_('COMPONENT_MASTER');
  var repairLog = table_('LEANBOT_REPAIR_LOG');
  var partRows = table_('INSPECTION_COMPONENT_DETAILS');
  function notesOverlap_(left, right) {
    var a = String(left || '').trim();
    var b = String(right || '').trim();
    if (!a || !b) return false;
    return a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0;
  }
  function dateFromLine_(line, fallback) {
    var match = String(line || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!match) return fallback || '';
    var month = match[1].length < 2 ? '0' + match[1] : match[1];
    var day = match[2].length < 2 ? '0' + match[2] : match[2];
    return match[3] + '-' + month + '-' + day;
  }
  function partsForRepair_(serial, txn) {
    if (!txn) return [];
    var matches = partRows.filter(function (row) {
      return String(row['Serial Number'] || '').trim() === serial
        && String(row['Transaction ID / Transaction Reference'] || '').trim() === txn;
    });
    var wide = matches.filter(function (row) {
      return Object.prototype.hasOwnProperty.call(row, 'Arduino Nano') && !String(row['Component Name'] || '').trim();
    })[0];
    if (wide) return partsFromWideRow_(wide);
    return matches.map(function (row) {
      var word = partWordFromDetail_(row);
      var mapped = word === 'N/A'
        ? { presence: 'N/A', functionality: 'N/A', action: 'None' }
        : (typeof LEANBOT_COMPONENT_WORDS !== 'undefined' ? LEANBOT_COMPONENT_WORDS[word] : null);
      return {
        component: String(row['Component Name'] || '').trim(),
        word: word,
        presence: mapped ? mapped.presence : '',
        functionality: mapped ? mapped.functionality : '',
        action: mapped ? mapped.action : ''
      };
    }).filter(function (part) { return part.component && part.word; });
  }
  function statusFromOutcome_(outcome) {
    if (typeof repairStatusFromOutcome_ === 'function' && outcome) return repairStatusFromOutcome_(outcome);
    return 'In progress';
  }
  var eventsBySerial = {};
  function ensureEvents_(serial) {
    if (!eventsBySerial[serial]) eventsBySerial[serial] = [];
    return eventsBySerial[serial];
  }
  movements.forEach(function (row) {
    var serial = String(row['Serial Number'] || '').trim();
    if (!serial) return;
    var note = String(row['Remarks'] || '').trim() || String(row['Transaction Type'] || '').trim();
    if (!note) return;
    var display = shapeCheckingDisplay_(note, []);
    ensureEvents_(serial).push({
      date: String(row['Transaction Date'] || row['System Timestamp'] || '').slice(0, 10),
      note: display.timelineNote || note,
      partsLine: display.partsLine || ''
    });
  });
  repairLog.forEach(function (row) {
    var serial = String(row['Serial Number'] || '').trim();
    if (!serial) return;
    var txn = String(row['Transaction ID / Transaction Reference'] || '').trim();
    var raw = String(row['Remarks'] || '').trim();
    var display = shapeCheckingDisplay_(raw, partsForRepair_(serial, txn));
    if (!display.timelineNote && !display.partsLine && !raw) return;
    ensureEvents_(serial).push({
      date: String(row['System Timestamp'] || '').slice(0, 10),
      note: display.timelineNote,
      partsLine: display.partsLine || '',
      raw: raw
    });
  });
  var leanbots = view.map(function (row) {
    var serial = String(row['Serial Number'] || '').trim();
    var remarks = String(row['Remarks'] || '').trim();
    var events = (eventsBySerial[serial] || []).slice();
    var fallbackDate = String(row['Latest Completed Inspection Date'] || '').slice(0, 10);
    if (remarks) {
      remarks.split(/\n/).forEach(function (line) {
        var trimmed = line.trim();
        if (!trimmed) return;
        var parsed = parseChecklistRemark_(trimmed);
        if (parsed.checklist && events.some(function (event) { return event.raw; })) return;
        var human = parsed.note || '';
        if (events.some(function (event) {
          return notesOverlap_(event.note, human) || notesOverlap_(event.raw, trimmed);
        })) return;
        var display = checklistView_(parsed.checklist ? parsed.parts : [], human);
        if (!display.timelineNote && !display.partsLine) return;
        events.push({
          date: dateFromLine_(trimmed, fallbackDate),
          note: display.timelineNote,
          partsLine: display.partsLine || ''
        });
      });
    }
    return {
      serialNumber: serial,
      kitType: String(row['Kit Type'] || ''),
      version: String(row['Version'] || ''),
      acquisitionDate: String(row['Acquisition Date'] || ''),
      yearArrived: String(row['Year Arrived'] || ''),
      acquisitionReference: String(row['Acquisition Reference'] || ''),
      currentPhysicalLocationId: String(row['Current Physical Location ID'] || ''),
      assignedSchoolId: String(row['Assigned School ID'] || ''),
      assignedBusinessPartnerId: String(row['Assigned Business Partner ID'] || ''),
      soldOrLeased: String(row['Sold or Leased'] || ''),
      deployability: String(row['Deployability'] || ''),
      currentStatus: String(row['Current Status'] || ''),
      overallCondition: String(row['Overall Condition'] || ''),
      latestCompletedInspectionDate: String(row['Latest Completed Inspection Date'] || ''),
      latestInspectionId: String(row['Latest Inspection ID'] || ''),
      repairStatus: String(row['Repair Status'] || ''),
      remarks: remarks,
      createdAt: String(row['Created At'] || ''),
      createdBy: String(row['Created By'] || ''),
      updatedAt: String(row['Updated At'] || ''),
      updatedBy: String(row['Updated By'] || ''),
      events: events.map(function (event) {
        return { date: event.date, note: event.note, partsLine: event.partsLine || '' };
      })
    };
  }).filter(function (row) { return row.serialNumber; });
  var inventory = [];
  materials.forEach(function (row) {
    var id = String(row['Material ID'] || '').trim();
    if (!id) return;
    inventory.push({
      id: id,
      name: String(row['Material Name'] || ''),
      category: 'Materials',
      qty: Number(row['Current Usable Stock']) || 0,
      reorder: Number(row['Minimum Stock']) || 0,
      priorQty: Number(row['Beginning Stock']) || 0,
      uom: String(row['Unit of Measurement'] || '')
    });
  });
  components.forEach(function (row) {
    var name = String(row['Component Name'] || '').trim();
    if (!name) return;
    if (String(row['Active/Inactive'] || '').trim() === 'Inactive') return;
    var hasOnHand = Object.prototype.hasOwnProperty.call(row, 'On Hand');
    var qty;
    var reorder;
    if (hasOnHand) {
      qty = Number(String(row['On Hand'] == null ? '' : row['On Hand']).replace(/,/g, '')) || 0;
      reorder = Number(String(row['Minimum'] == null ? '' : row['Minimum']).replace(/,/g, '')) || 0;
    } else {
      var qtyMatch = /quantity\s+(\d+)/i.exec(String(row['Notes'] || ''));
      if (!qtyMatch) return;
      qty = Number(qtyMatch[1]) || 0;
      reorder = 0;
    }
    inventory.push({
      id: name,
      name: name,
      category: 'Components',
      qty: qty,
      reorder: reorder,
      priorQty: qty,
      uom: ''
    });
  });
  var repairs = repairLog.map(function (row) {
    var serial = String(row['Serial Number'] || '').trim();
    var txn = String(row['Transaction ID / Transaction Reference'] || '').trim();
    var raw = String(row['Remarks'] || '').trim();
    var parts = partsForRepair_(serial, txn);
    var display = shapeCheckingDisplay_(raw, parts);
    var outcome = String(row.Outcome || '').trim();
    return {
      unitId: serial,
      issue: display.issue || String(row['Transaction Type'] || ''),
      dateIn: String(row['System Timestamp'] || '').slice(0, 10),
      dateClosed: '',
      status: outcome ? statusFromOutcome_(outcome) : 'In progress',
      technician: String(row['Processed By'] || ''),
      notes: display.note || '',
      visitLocation: String(row['Visit Location'] || '').trim(),
      outcome: outcome,
      parts: parts
    };
  }).filter(function (row) { return row.unitId; });
  return {
    ok: true,
    sample: false,
    spreadsheetId: ss.getId(),
    notice: 'Read from LEANBOT_MASTER on the connected spreadsheet. Serial numbers stay text.',
    leanbots: leanbots,
    inventory: inventory,
    repairs: repairs
  };
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
