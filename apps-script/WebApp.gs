/**
 * Web app HTTP entry points for DHPC Inventory (Plan 02 Phase E).
 *
 * Accepts POST requests with a JSON body (sent as text/plain or application/json
 * so browser requests from static GitHub Pages avoid CORS preflight):
 *   { "action": "register" | "move" | "inspect" | "repair" | "sheet" | "ping", "data": { ... } }
 *
 * Returns JSON via ContentService. Does not store state outside the spreadsheet.
 */

var WEB_APP_ACTIONS_ = {
  register: 'postLeanbotRegistration',
  registerBatch: 'postLeanbotRegistrationBatch',
  move: 'postLeanbotMovements',
  inspect: 'postLeanbotInspection',
  repair: 'postLeanbotRepair',
  repairBulk: 'postLeanbotRepairBulk',
  correct: 'correctLeanbotTransaction',
  cancel: 'cancelLeanbotTransaction',
  masterChange: 'changeMasterData',
  backup: 'createInventoryBackup',
  restore: 'restoreInventoryBackup',
  migrate: 'migrateHistoricalInventory',
  sheet: 'readBoundSheet_'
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
 * Read-only snapshot for the page. LEANBOT_INVENTORY_VIEW is gid 1023 on the
 * test copy. The script reads whichever spreadsheet it is bound to.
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
  var view = table_('LEANBOT_INVENTORY_VIEW');
  var movements = table_('LEANBOT_MOVEMENT_LOG');
  var materials = table_('MATERIALS_MASTER');
  var components = table_('COMPONENT_MASTER');
  var repairLog = table_('LEANBOT_REPAIR_LOG');
  var eventsBySerial = {};
  movements.forEach(function (row) {
    var serial = String(row['Serial Number'] || '').trim();
    if (!serial) return;
    var note = String(row['Remarks'] || '').trim() || String(row['Transaction Type'] || '').trim();
    if (!note) return;
    if (!eventsBySerial[serial]) eventsBySerial[serial] = [];
    eventsBySerial[serial].push({
      date: String(row['Transaction Date'] || row['System Timestamp'] || '').slice(0, 10),
      note: note
    });
  });
  var leanbots = view.map(function (row) {
    var serial = String(row['Serial Number'] || '').trim();
    var remarks = String(row['Remarks'] || '').trim();
    var events = (eventsBySerial[serial] || []).slice();
    if (remarks && !events.some(function (event) { return event.note === remarks; })) {
      events.push({
        date: String(row['Latest Completed Inspection Date'] || '').slice(0, 10),
        note: remarks
      });
    }
    return {
      serialNumber: serial,
      kitType: String(row['Kit Type'] || ''),
      version: String(row['Version'] || ''),
      yearArrived: String(row['Year Arrived'] || ''),
      deployability: String(row['Deployability'] || ''),
      currentStatus: String(row['Current Status'] || ''),
      overallCondition: String(row['Overall Condition'] || ''),
      events: events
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
    var qtyMatch = /quantity\s+(\d+)/i.exec(String(row['Notes'] || ''));
    if (!name || !qtyMatch) return;
    inventory.push({
      id: name,
      name: name,
      category: 'Components',
      qty: Number(qtyMatch[1]) || 0,
      reorder: 0,
      priorQty: Number(qtyMatch[1]) || 0,
      uom: ''
    });
  });
  var repairs = repairLog.map(function (row) {
    return {
      unitId: String(row['Serial Number'] || '').trim(),
      issue: String(row['Remarks'] || row['Transaction Type'] || ''),
      dateIn: String(row['System Timestamp'] || '').slice(0, 10),
      dateClosed: '',
      status: 'In progress',
      technician: String(row['Processed By'] || ''),
      notes: String(row['Remarks'] || '')
    };
  }).filter(function (row) { return row.unitId; });
  return {
    ok: true,
    sample: false,
    spreadsheetId: ss.getId(),
    gid: 1023,
    notice: 'Read from LEANBOT_INVENTORY_VIEW on the connected spreadsheet.',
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
