/**
 * Plan 05 rules. No spreadsheet, no Drive, no migration import.
 * Run from the repo root: node tests/hardening.test.js
 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var context = {
  console: console,
  Object: Object,
  String: String,
  Number: Number,
  Date: Date,
  Array: Array,
  Math: Math,
  JSON: JSON,
  Error: Error,
  RegExp: RegExp,
  isFinite: isFinite,
  isNaN: isNaN
};
vm.createContext(context);
var sourceDir = path.join(__dirname, '..', 'apps-script');
[
  'SheetStructure.gs',
  'LeanbotPostingRules.gs',
  'LeanbotPosting.gs',
  'MaterialsPostingRules.gs',
  'MaterialsPosting.gs',
  'ViewsRules.gs',
  'Views.gs',
  'HardeningRules.gs',
  'Hardening.gs',
  'WebApp.gs'
].forEach(function (file) {
  vm.runInContext(fs.readFileSync(path.join(sourceDir, file), 'utf8'), context, { filename: file });
});

var failed = 0;
var passed = 0;

function assert(condition, message) {
  if (!condition) {
    failed += 1;
    console.error('FAIL ' + message);
    return;
  }
  passed += 1;
}

function rows(store, sheet) {
  return store.listRows(sheet).map(function (row) { return row.values; });
}

function master(store, serial) {
  var found = store.listRows('LEANBOT_MASTER').filter(function (row) {
    return row.values['Serial Number'] === serial;
  })[0];
  return found ? found.values : null;
}

function material(store, id) {
  var found = store.listRows('MATERIALS_MASTER').filter(function (row) {
    return row.values['Material ID'] === id;
  })[0];
  return found ? found.values : null;
}

function fixture() {
  return context.createLeanbotMemoryStore_({
    USER_MASTER: [
      { 'User ID': 'USR-0001', 'Display Name': 'James Balolong', 'Active/Inactive': 'Active' }
    ],
    LOCATION_MASTER: [
      { 'Location Name': 'Black Box A' },
      { 'Location Name': 'Black Box B' },
      { 'Location Name': 'Brown Box A' },
      { 'Location Name': 'James room' },
      { 'Location Name': 'ICA' }
    ],
    PARTNER_MASTER: [
      { 'Partner Name': 'ICA', 'Partner Kind': 'School' }
    ],
    KIT_TYPE_MASTER: [
      { 'Kit Type': 'Standard Kit', 'Active/Inactive': 'Active' }
    ],
    VERSION_MASTER: [
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Active/Inactive': 'Active' }
    ],
    UOM_MASTER: [
      { 'Unit of Measurement': 'pieces' }
    ],
    MATERIALS_MASTER: [
      { 'Material ID': 'MAT-1', 'Material Name': 'Brain', 'Category': 'Materials', 'Unit of Measurement': 'pieces', 'Beginning Stock': 5, 'Minimum Stock': 1, 'Location ID': 'Black Box A' }
    ]
  }, new Date('2026-12-09T08:00:00.000Z'));
}

function register(store, serial) {
  return context.commitLeanbotRegistration_(store, {
    serialNumber: serial,
    kitType: 'Standard Kit',
    version: 'V1',
    soldOrLeased: 'N/A',
    physicalLocation: 'Black Box A',
    acquisitionDate: '2026-01-15',
    processedBy: 'James Balolong'
  });
}

function pull(store, serial, place) {
  return context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: serial, newPhysicalLocation: place }]
  });
}

function backdate(store, sheet, rowNumber, hours) {
  var row = store.listRows(sheet).filter(function (item) { return item.rowNumber === rowNumber; })[0];
  store.updateObject(sheet, rowNumber, {
    'System Timestamp': new Date(store.now().getTime() - hours * 60 * 60 * 1000)
  });
  return row;
}

(function correctionsKeepTheOriginalLine() {
  var store = fixture();
  assert(register(store, '00123').ok, 'sample registration posts');
  assert(master(store, '00123')['Serial Number'] === '00123', 'serial stays text');
  var moved = pull(store, '00123', 'Black Box B');
  assert(moved.ok, 'sample movement posts ' + JSON.stringify(moved.errors || moved));
  var before = rows(store, 'LEANBOT_MOVEMENT_LOG')[0]['New Physical Location'];
  var corrected = context.commitCorrectTransaction_(store, {
    transactionReference: moved.transactionReference,
    processedBy: 'James Balolong',
    reason: 'Wrong box',
    corrections: [{ serialNumber: '00123', field: 'New Physical Location', value: 'Brown Box A' }]
  });
  assert(corrected.ok, 'correction posts ' + JSON.stringify(corrected.errors || corrected));
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG')[0]['New Physical Location'] === before, 'the original movement cell stays');
  assert(master(store, '00123')['Current Physical Location ID'] === 'Brown Box A', 'the current master follows the correction');
  var audit = rows(store, 'AUDIT_LOG').filter(function (row) { return row['Action'] === 'Correct transaction'; })[0];
  assert(audit && audit['Previous Value'] === 'Black Box B' && audit['New Value'] === 'Brown Box A', 'the audit stores the old and new values');

  var later = pull(store, '00123', 'James room');
  assert(later.ok, 'a later movement posts');
  backdate(store, 'LEANBOT_MOVEMENT_LOG', rows(store, 'LEANBOT_MOVEMENT_LOG').length === 2 ? 2 : 2, 1);
  var firstRow = store.listRows('LEANBOT_MOVEMENT_LOG')[0];
  backdate(store, 'LEANBOT_MOVEMENT_LOG', firstRow.rowNumber, 1);
  var blocked = context.commitCorrectTransaction_(store, {
    transactionReference: moved.transactionReference,
    processedBy: 'James Balolong',
    corrections: [{ serialNumber: '00123', field: 'New Physical Location', value: 'Black Box A' }]
  });
  assert(!blocked.ok && blocked.errors[0].code === 'UNSAFE_REVERSAL', 'a later movement blocks a location correction');
  var noted = context.commitCorrectTransaction_(store, {
    transactionReference: moved.transactionReference,
    processedBy: 'James Balolong',
    corrections: [{ serialNumber: '00123', field: 'Remarks', value: 'Checked the label' }]
  });
  assert(noted.ok, 'a remark correction does not rewrite the later location');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG')[0]['Remarks'] === '', 'the original remarks cell stays empty');
})();

(function cancellationReversesTheLatestOnly() {
  var store = fixture();
  register(store, 'LB-1');
  var first = pull(store, 'LB-1', 'Black Box B');
  var second = pull(store, 'LB-1', 'Brown Box A');
  assert(first.ok && second.ok, 'two movements post');
  var firstRow = store.listRows('LEANBOT_MOVEMENT_LOG')[0];
  backdate(store, 'LEANBOT_MOVEMENT_LOG', firstRow.rowNumber, 1);
  var originalCells = rows(store, 'LEANBOT_MOVEMENT_LOG').map(function (row) {
    return row['Transaction ID / Transaction Reference'] + '|' + row['New Physical Location'];
  });
  var unsafe = context.commitCancelTransaction_(store, {
    transactionReference: first.transactionReference,
    processedBy: 'James Balolong'
  });
  assert(!unsafe.ok && unsafe.errors[0].code === 'UNSAFE_REVERSAL', 'an earlier movement is not cancelled out from under a later one');
  assert(master(store, 'LB-1')['Current Physical Location ID'] === 'Brown Box A', 'a blocked cancel does not move the kit');

  store.appendObjects('USER_MASTER', [{ 'User ID': 'USR-0002', 'Display Name': 'Other Person', 'Active/Inactive': 'Active' }]);
  var other = context.commitCancelTransaction_(store, {
    transactionReference: second.transactionReference,
    processedBy: 'Other Person'
  });
  assert(!other.ok && other.errors[0].code === 'NOT_ACTOR', 'someone else cannot cancel within 24 hours');

  var cancelled = context.commitCancelTransaction_(store, {
    transactionReference: second.transactionReference,
    processedBy: 'James Balolong',
    clientSubmissionId: 'cancel-1',
    reason: 'Posted the wrong box'
  });
  assert(cancelled.ok, 'the latest movement cancels ' + JSON.stringify(cancelled.errors || cancelled));
  assert(master(store, 'LB-1')['Current Physical Location ID'] === 'Black Box B', 'cancellation restores the previous location');
  var cancelAudit = rows(store, 'AUDIT_LOG').filter(function (row) { return row['New Value'] === 'Cancelled'; })[0];
  assert(cancelAudit && /physicalLocation=Black Box B/.test(cancelAudit['Previous Value']), 'the cancel audit records the reversal');
  var afterCells = rows(store, 'LEANBOT_MOVEMENT_LOG').map(function (row) {
    return row['Transaction ID / Transaction Reference'] + '|' + row['New Physical Location'];
  });
  assert(afterCells.join(';') === originalCells.join(';'), 'cancel does not rewrite movement lines');
  var replay = context.commitCancelTransaction_(store, {
    transactionReference: second.transactionReference,
    processedBy: 'James Balolong',
    clientSubmissionId: 'cancel-1'
  });
  assert(replay.ok && replay.cancelled, 'the same submission returns the first result');
  assert(rows(store, 'AUDIT_LOG').filter(function (row) { return row['New Value'] === 'Cancelled'; }).length === 1, 'one submission does not cancel twice');
  var again = context.commitCancelTransaction_(store, {
    transactionReference: second.transactionReference,
    processedBy: 'James Balolong',
    clientSubmissionId: 'cancel-2'
  });
  assert(!again.ok && again.errors[0].code === 'ALREADY_CANCELLED', 'a second cancel is refused');

  var source = context.readViewSource_(store, {});
  var monthMoves = context.movementLines_(source, { year: 2026, month: 12 });
  assert(monthMoves.every(function (row) { return row['Transaction ID / Transaction Reference'] !== second.transactionReference; }), 'a cancelled movement stays out of the monthly total');
  assert(monthMoves.some(function (row) { return row['Transaction ID / Transaction Reference'] === first.transactionReference; }), 'the earlier movement still counts');
  var history = rows(store, 'TRANSACTION_HISTORY_VIEW').filter(function (row) {
    return row['Transaction Reference'] === second.transactionReference;
  })[0];
  assert(history && history['Transaction Status'] === 'Cancelled', 'history keeps the cancelled line');

  var aged = store.listRows('LEANBOT_MOVEMENT_LOG')[0];
  backdate(store, 'LEANBOT_MOVEMENT_LOG', aged.rowNumber, 25);
  var late = context.commitCancelTransaction_(store, {
    transactionReference: first.transactionReference,
    processedBy: 'James Balolong'
  });
  assert(!late.ok && late.errors[0].code === 'ADMIN_UNPROVEN', 'after 24 hours the administrator path is not invented');
})();

(function materialsCancelRestoresStock() {
  var store = fixture();
  var received = context.commitMaterialsTransactions_(store, {
    processedBy: 'James Balolong',
    lines: [{ materialId: 'MAT-1', transactionType: 'Receiving', quantity: 1, counterparty: 'Supplier' }]
  });
  assert(received.ok, 'sample receipt posts ' + JSON.stringify(received.errors || received));
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 6, 'the receipt increases usable stock');
  var released = context.commitMaterialsTransactions_(store, {
    processedBy: 'James Balolong',
    lines: [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 1, counterparty: 'Class' }]
  });
  assert(released.ok, 'sample release posts');
  var receiptRow = store.listRows('MATERIALS_TRANSACTION_LOG')[0];
  backdate(store, 'MATERIALS_TRANSACTION_LOG', receiptRow.rowNumber, 1);
  var held = context.commitCancelTransaction_(store, {
    transactionReference: received.transactionReference,
    processedBy: 'James Balolong'
  });
  assert(!held.ok && held.errors[0].code === 'UNSAFE_REVERSAL', 'a later release blocks cancelling the receipt');
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 5, 'usable stock does not go negative');
  var undone = context.commitCancelTransaction_(store, {
    transactionReference: released.transactionReference,
    processedBy: 'James Balolong'
  });
  assert(undone.ok, 'the release cancels ' + JSON.stringify(undone.errors || undone));
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 6, 'cancelling the release puts the receipt back');
  var stockAudit = rows(store, 'AUDIT_LOG').filter(function (row) { return row['Affected Record'] === released.transactionReference && row['New Value'] === 'Cancelled'; })[0];
  assert(stockAudit && /Materials stock follows the lines that remain/.test(stockAudit['Previous Value']), 'a materials cancel records the stock reversal');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 2, 'both materials lines remain');
  var overwritten = context.commitCorrectTransaction_(store, {
    transactionReference: received.transactionReference,
    processedBy: 'James Balolong',
    corrections: [{ field: 'Quantity', value: '9' }]
  });
  assert(!overwritten.ok, 'a materials quantity is not written over the original line');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG')[0]['Quantity'] === 1, 'the original quantity stays');
})();

(function inspectionHistoryStays() {
  var store = fixture();
  register(store, 'LB-9');
  var now = store.now();
  store.appendObjects('LEANBOT_INSPECTION_LOG', [
    {
      'Inspection ID': 'INS-1',
      'Transaction ID / Transaction Reference': 'TXN-1',
      'Serial Number': 'LB-9',
      'Inspection Date': now,
      'Completion': 'Complete',
      'Overall Condition': 'Functional',
      'Processed By': 'James Balolong',
      'System Timestamp': new Date(now.getTime() - 60 * 60 * 1000)
    },
    {
      'Inspection ID': 'INS-2',
      'Transaction ID / Transaction Reference': 'TXN-2',
      'Serial Number': 'LB-9',
      'Inspection Date': now,
      'Completion': 'Complete',
      'Overall Condition': 'Defective',
      'Processed By': 'James Balolong',
      'System Timestamp': now
    }
  ]);
  store.updateObject('LEANBOT_MASTER', store.listRows('LEANBOT_MASTER')[0].rowNumber, {
    'Overall Condition': 'Defective',
    'Latest Inspection ID': 'INS-2',
    'Latest Completed Inspection Date': now
  });
  var cancelled = context.commitCancelTransaction_(store, {
    transactionReference: 'TXN-2',
    processedBy: 'James Balolong'
  });
  assert(cancelled.ok, 'the latest inspection cancels ' + JSON.stringify(cancelled.errors || cancelled));
  assert(rows(store, 'LEANBOT_INSPECTION_LOG').length === 2, 'inspection history is not deleted');
  assert(master(store, 'LB-9')['Overall Condition'] === 'Functional', 'the previous completed inspection becomes current');
  assert(master(store, 'LB-9')['Latest Inspection ID'] === 'INS-1', 'the latest inspection id steps back');
})();

(function mastersAreNotDeleted() {
  var store = fixture();
  var removed = context.commitMasterDataChange_(store, {
    sheet: 'LOCATION_MASTER',
    key: 'Black Box A',
    processedBy: 'James Balolong',
    remove: true
  });
  assert(!removed.ok && removed.errors[0].code === 'PERMANENT_DELETE_BLOCKED', 'a master row is not deleted');
  assert(rows(store, 'LOCATION_MASTER').some(function (row) { return row['Location Name'] === 'Black Box A'; }), 'Black Box A remains');
  var duplicate = context.commitMasterDataChange_(store, {
    sheet: 'LOCATION_MASTER',
    key: 'James room',
    processedBy: 'James Balolong',
    changes: { 'Location Name': 'Black Box A' }
  });
  assert(!duplicate.ok && duplicate.errors[0].code === 'DUPLICATE_MASTER', 'an exact duplicate name is blocked');
  var similar = context.commitMasterDataChange_(store, {
    sheet: 'LOCATION_MASTER',
    key: 'James room',
    processedBy: 'James Balolong',
    changes: { 'Location Name': 'Black Box' }
  });
  assert(!similar.ok && similar.errors[0].code === 'SIMILAR_NAME', 'a similar name warns');
  var renamed = context.commitMasterDataChange_(store, {
    sheet: 'KIT_TYPE_MASTER',
    key: 'Standard Kit',
    processedBy: 'James Balolong',
    reason: 'Retired list',
    changes: { 'Active/Inactive': 'Inactive' }
  });
  assert(renamed.ok, 'deactivation posts ' + JSON.stringify(renamed.errors || renamed));
  assert(rows(store, 'KIT_TYPE_MASTER')[0]['Active/Inactive'] === 'Inactive', 'the kit type is inactive rather than deleted');
  var log = rows(store, 'MASTER_DATA_CHANGE_LOG')[0];
  assert(log && log['Old Value'] === 'Active' && log['New Value'] === 'Inactive' && log['User ID'] === 'USR-0001', 'the master change log stores the field change');
})();

(function backupRestoreAndMigrationGate() {
  var store = fixture();
  register(store, 'LB-1');
  var created = context.commitInventoryBackup_(store, { processedBy: 'James Balolong' }, 'Create backup', null);
  assert(created.ok && created.verified === false, 'a backup is recorded as unchecked');
  assert(/not checked/i.test(created.message), 'the result says validity is not verified');
  assert(rows(store, 'BACKUP_HISTORY')[0]['Action'] === 'Create backup', 'BACKUP_HISTORY records the create');
  var quiet = context.commitInventoryRestore_(store, {
    processedBy: 'James Balolong',
    backup: created.backup
  });
  assert(!quiet.ok && quiet.errors[0].code === 'RESTORE_NOT_CONFIRMED', 'restore waits for the warning to be confirmed');
  assert(master(store, 'LB-1'), 'an unconfirmed restore writes nothing');
  var override = context.commitMasterDataChange_(store, {
    sheet: 'LOCATION_MASTER',
    key: 'James room',
    processedBy: 'James Balolong',
    allowSimilar: true,
    changes: { 'Location Name': 'Black Box AA' }
  });
  assert(override.ok, 'a similar name posts when the override is set');
  var overrideLog = rows(store, 'MASTER_DATA_CHANGE_LOG').filter(function (row) { return row['New Value'] === 'Black Box AA'; })[0];
  assert(overrideLog && /Similar-name override: Black Box A/.test(overrideLog['Reason']), 'the similar-name override is logged');
  var restored = context.commitInventoryRestore_(store, {
    processedBy: 'James Balolong',
    confirmRestore: 'RESTORE',
    backup: created.backup
  });
  assert(restored.ok && restored.safetyBackup, 'restore keeps a safety copy ' + JSON.stringify(restored.errors || restored));
  assert(restored.verified === false, 'restore does not claim the backup was verified');
  assert(rows(store, 'LOCATION_MASTER').some(function (row) { return row['Location Name'] === 'James room'; }), 'the location name returns');
  assert(!rows(store, 'LOCATION_MASTER').some(function (row) { return row['Location Name'] === 'Black Box AA'; }), 'the later rename is replaced by the backup');
  var actions = rows(store, 'BACKUP_HISTORY').map(function (row) { return row['Action']; });
  assert(actions.indexOf('Safety backup') !== -1 && actions.indexOf('Restore') !== -1, 'safety and restore are both recorded');
  assert(actions.indexOf('Safety backup') < actions.indexOf('Restore'), 'the safety copy is recorded before the restore');

  var before = rows(store, 'LEANBOT_MASTER').length;
  var migrated = context.migrateHistoricalInventory();
  assert(!migrated.ok && migrated.migrated === false && migrated.errors[0].code === 'MIGRATION_GATE', 'migration does not start');
  assert(rows(store, 'LEANBOT_MASTER').length === before, 'migration writes no master rows');
  var mapped = context.mapHistoricalWords_({
    availability: 'Available',
    status: 'Incomplete',
    remarks: 'FOR DEMO',
    checkingCell: 'Fixed/Replaced',
    soldOrLeased: ''
  });
  assert(mapped.deployability === 'Deployable' && mapped.currentStatus === 'In Storage', 'Available with no school maps to storage');
  assert(mapped.overallCondition === 'Defective', 'Incomplete maps to Defective');
  assert(mapped.remarks === 'FOR DEMO', 'FOR DEMO stays in remarks');
  assert(mapped.writesStock === false, 'a Fixed/Replaced cell does not post stock');
  assert(mapped.soldOrLeased === '' && mapped.flags.some(function (flag) { return /Sold or Leased/.test(flag); }), 'Sold or Leased is not invented');
  var functional = context.mapHistoricalWords_({ status: 'Complete', condition: 'Functional', soldOrLeased: 'N/A' });
  assert(functional.overallCondition === 'Functional' && functional.soldOrLeased === 'N/A', 'Complete with a functional condition maps to Functional');
  var unfinished = context.mapHistoricalWords_({ status: 'Complete', condition: '', soldOrLeased: 'N/A' });
  assert(unfinished.overallCondition !== 'Functional' && unfinished.flags.some(function (flag) { return /without a functional condition/.test(flag); }), 'Complete without a functional condition is not mapped to Functional');
  var unknown = context.mapHistoricalWords_({ status: 'OK', soldOrLeased: 'N/A' });
  assert(unknown.flags.some(function (flag) { return /unmappable/.test(flag); }), 'an unknown status is flagged');
  var conflicts = context.flagHistoricalConflicts_([
    { serial: 'LB-1', date: 'not-a-date', status: 'Incomplete', soldOrLeased: 'N/A' },
    { serial: 'LB-1', date: '2026-01-02', status: 'Incomplete', soldOrLeased: '' },
    { serial: '', status: 'Incomplete', soldOrLeased: 'N/A' }
  ]);
  assert(conflicts.merged === false && conflicts.writesStock === false, 'conflict flags do not merge or post stock');
  assert(conflicts.flags.some(function (flag) { return /duplicate serial/.test(flag); }), 'a duplicate serial is flagged');
  assert(conflicts.flags.some(function (flag) { return /unclear date/.test(flag); }), 'an unclear date is flagged');
  assert(conflicts.flags.some(function (flag) { return /missing serial number/.test(flag); }), 'a missing serial is flagged');
  assert(!context.designatedBackupFolder_('').ok && context.designatedBackupFolder_('').errors[0].code === 'BACKUP_FOLDER', 'a live backup file is not created without a Drive folder');
  assert(context.designatedBackupFolder_('folder-1').ok, 'a named folder is accepted');
})();

(function roleAndChecklistChanges() {
  var store = fixture();
  var role = context.commitMasterDataChange_(store, {
    sheet: 'USER_MASTER',
    key: 'James Balolong',
    processedBy: 'James Balolong',
    changes: { 'Access Level / Role': 'Administrator' }
  });
  assert(!role.ok && role.errors[0].code === 'ADMIN_UNPROVEN', 'a selected name cannot change Access Level / Role');
  assert(rows(store, 'USER_MASTER')[0]['Access Level / Role'] === '', 'the role cell stays empty');
  var display = context.commitMasterDataChange_(store, {
    sheet: 'USER_MASTER',
    key: 'James Balolong',
    processedBy: 'James Balolong',
    changes: { 'Display Name': 'James B' }
  });
  assert(display.ok, 'another user field still posts ' + JSON.stringify(display.errors || display));
  assert(rows(store, 'USER_MASTER')[0]['Display Name'] === 'James B', 'the display name changes');
  store.appendObjects('KIT_COMPONENT_CONFIG', [
    { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Material ID': 'MAT-1', 'Required': 'Yes' },
    { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Material ID': 'MAT-2', 'Required': 'No' }
  ]);
  var required = context.commitMasterDataChange_(store, {
    sheet: 'KIT_COMPONENT_CONFIG',
    key: 'Standard Kit|V1|MAT-1',
    processedBy: 'James B',
    changes: { 'Required': 'No' }
  });
  assert(required.ok, 'a checklist row changes through the master log ' + JSON.stringify(required.errors || required));
  assert(rows(store, 'KIT_COMPONENT_CONFIG')[0]['Required'] === 'No', 'the checklist required flag changes');
  assert(rows(store, 'MASTER_DATA_CHANGE_LOG').some(function (row) { return row['Old Value'] === 'Yes' && row['New Value'] === 'No'; }), 'the checklist change is logged');
  var duplicate = context.commitMasterDataChange_(store, {
    sheet: 'KIT_COMPONENT_CONFIG',
    key: 'Standard Kit|V1|MAT-2',
    processedBy: 'James B',
    changes: { 'Material ID': 'MAT-1' }
  });
  assert(!duplicate.ok && duplicate.errors[0].code === 'DUPLICATE_MASTER', 'a checklist key cannot copy another row');
  assert(rows(store, 'KIT_COMPONENT_CONFIG')[1]['Material ID'] === 'MAT-2', 'the blocked checklist row stays');
})();

(function lockAndRoute() {
  var missed = context.runUnderLeanbotLock_(function () { return { ok: true }; }, {
    tryLock: function () { return { ok: false, release: function () {} }; }
  });
  assert(!missed.ok && missed.errors[0].code === 'LOCK_TIMEOUT', 'a busy lock returns a clear retry message');
  var routed = context.routeWebAppPost_({ action: 'migrate', data: {} }, {
    migrate: context.migrateHistoricalInventory
  });
  assert(!routed.ok && routed.errors[0].code === 'MIGRATION_GATE', 'the web route cannot start migration');
  var ping = context.routeWebAppPost_({ action: 'ping' });
  assert(ping.ok && ping.actions.indexOf('cancel') !== -1 && ping.actions.indexOf('backup') !== -1, 'correction and backup actions are listed');
})();

(function authenticatedAdminAfter24Hours() {
  var store = fixture();
  store.appendObjects('SYSTEM_CONFIG', [{ 'Config Key': 'ADMIN_EMAILS', 'Config Value': 'admin@dhpc.org, lead@dhpc.org' }]);
  var oldTime = new Date('2026-12-01T00:00:00Z');
  var nowTime = new Date('2026-12-05T00:00:00Z');
  var line = [{ values: { 'Processed By': 'James B', 'System Timestamp': oldTime } }];
  var denied = context.correctionAccess_(line, 'James B', nowTime, { callerEmail: 'staff@dhpc.org', adminEmails: ['admin@dhpc.org'] });
  assert(!denied.ok && denied.errors[0].code === 'ADMIN_UNPROVEN', 'non-admin email is refused after 24 hours');
  var allowed = context.correctionAccess_(line, 'James B', nowTime, { callerEmail: 'ADMIN@dhpc.org', adminEmails: ['admin@dhpc.org'] });
  assert(allowed.ok && allowed.isAdmin === true, 'authenticated admin email in SYSTEM_CONFIG is allowed after 24 hours');

  var catalog = fixture();
  catalog.appendObjects('SYSTEM_CONFIG', [{ 'Setting': 'ADMIN_EMAILS', 'Value': 'admin@dhpc.org' }]);
  var read = context.adminContext_(catalog, { callerEmail: 'Admin@dhpc.org' });
  assert(read.callerEmail === 'Admin@dhpc.org' && read.adminEmails[0] === 'admin@dhpc.org', 'ADMIN_EMAILS is read from Setting and Value');
  register(catalog, 'LB-ADMIN');
  var moved = pull(catalog, 'LB-ADMIN', 'Black Box B');
  assert(moved.ok, 'the admin sample move posts ' + JSON.stringify(moved.errors || moved));
  backdate(catalog, 'LEANBOT_MOVEMENT_LOG', catalog.listRows('LEANBOT_MOVEMENT_LOG')[0].rowNumber, 30);
  var staff = context.commitCancelTransaction_(catalog, {
    transactionReference: moved.transactionReference,
    processedBy: 'James Balolong',
    callerEmail: 'staff@dhpc.org'
  });
  assert(!staff.ok && staff.errors[0].code === 'ADMIN_UNPROVEN', 'a non-admin email cannot cancel after 24 hours');
  var admin = context.commitCancelTransaction_(catalog, {
    transactionReference: moved.transactionReference,
    processedBy: 'James Balolong',
    callerEmail: 'admin@dhpc.org',
    reason: 'Late correction'
  });
  assert(admin.ok && admin.cancelled, 'an authenticated admin cancels after 24 hours ' + JSON.stringify(admin.errors || admin));
  assert(master(catalog, 'LB-ADMIN')['Current Physical Location ID'] === 'Black Box A', 'the admin cancel restores the previous location');
})();

if (failed) {
  console.error(failed + ' failed, ' + passed + ' passed');
  process.exit(1);
}
console.log(passed + ' passed');
