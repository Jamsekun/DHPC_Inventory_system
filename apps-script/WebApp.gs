/**
 * Web app HTTP entry points for DHPC Inventory (Plan 02 Phase E).
 *
 * Accepts POST requests with a JSON body (sent as text/plain or application/json
 * so browser requests from static GitHub Pages avoid CORS preflight):
 *   { "action": "register" | "move" | "inspect" | "repair" | "ping", "data": { ... } }
 *
 * Returns JSON via ContentService. Does not store state outside the spreadsheet.
 */

var WEB_APP_ACTIONS_ = {
  register: 'postLeanbotRegistration',
  move: 'postLeanbotMovements',
  inspect: 'postLeanbotInspection',
  repair: 'postLeanbotRepair',
  repairBulk: 'postLeanbotRepairBulk',
  correct: 'correctLeanbotTransaction',
  cancel: 'cancelLeanbotTransaction',
  masterChange: 'changeMasterData',
  backup: 'createInventoryBackup',
  restore: 'restoreInventoryBackup',
  migrate: 'migrateHistoricalInventory'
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

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
