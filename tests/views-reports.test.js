/**
 * Node tests for views, dashboard, monthly snapshots, search, and export.
 * No spreadsheet and no Apps Script services.
 * Run from the repo root: node tests/views-reports.test.js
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
  'Views.gs'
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

function columnNames(sheet) {
  var spec = context.DHPC_SHEET_STRUCTURE.filter(function (item) { return item.name === sheet; })[0];
  return spec.columns.map(function (column) { return column.name; });
}

function sameColumns(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function where(store, sheet, pred) {
  return rows(store, sheet).filter(pred);
}

function one(store, sheet, pred) {
  return where(store, sheet, pred)[0];
}

function fixture() {
  return context.createLeanbotMemoryStore_({
    USER_MASTER: [
      { 'User ID': 'USR-0001', 'Display Name': 'James Balolong', 'Active/Inactive': 'Active' },
      { 'User ID': 'USR-0004', 'Display Name': 'Hillard Genovia', 'Active/Inactive': 'Inactive' }
    ],
    LOCATION_MASTER: [
      { 'Location Name': 'Black Box A' },
      { 'Location Name': 'Black Box B' },
      { 'Location Name': 'ICA' }
    ],
    PARTNER_MASTER: [
      { 'Partner Name': 'ICA', 'Partner Kind': 'School' },
      { 'Partner Name': 'OITC (OPTIMUS)', 'Partner Kind': 'Business Partner' }
    ],
    UOM_MASTER: [
      { 'Unit of Measurement': 'pieces' },
      { 'Unit of Measurement': 'Boxes' }
    ],
    KIT_TYPE_MASTER: [
      { 'Kit Type': 'Standard Kit', 'Active/Inactive': 'Active' },
      { 'Kit Type': 'Old Kit', 'Active/Inactive': 'Inactive' }
    ],
    VERSION_MASTER: [
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Active/Inactive': 'Active' },
      { 'Kit Type': 'Old Kit', 'Version': 'V1', 'Active/Inactive': 'Active' }
    ],
    MATERIALS_MASTER: [
      { 'Material ID': 'MAT-1', 'Material Name': 'Brain', 'Unit of Measurement': 'pieces', 'Beginning Stock': 2, 'Minimum Stock': 2, 'Location ID': 'Black Box A' },
      { 'Material ID': 'MAT-2', 'Material Name': 'Cable', 'Unit of Measurement': 'Boxes', 'Beginning Stock': 4, 'Minimum Stock': 1, 'Location ID': 'Black Box A' },
      { 'Material ID': 'MAT-3', 'Material Name': 'Empty', 'Unit of Measurement': 'pieces', 'Beginning Stock': 0, 'Minimum Stock': 0, 'Location ID': 'Black Box A' },
      { 'Material ID': 'MAT-4', 'Material Name': 'Low part', 'Unit of Measurement': 'pieces', 'Beginning Stock': 1, 'Minimum Stock': 2, 'Location ID': 'Black Box A' }
    ],
    LEANBOT_MASTER: [
      {
        'Serial Number': 'LB-SOLD',
        'Kit Type': 'Standard Kit',
        'Version': 'V1',
        'Sold or Leased': 'Sold',
        'Deployability': 'Already Deployed',
        'Current Status': 'Under Repair',
        'Overall Condition': 'Defective',
        'Current Physical Location ID': 'Black Box A',
        'Assigned School ID': 'ICA',
        'Assigned Business Partner ID': 'OITC (OPTIMUS)'
      },
      {
        'Serial Number': 'LB-STORE',
        'Kit Type': 'Old Kit',
        'Version': 'V1',
        'Sold or Leased': '',
        'Deployability': 'Deployable',
        'Current Status': 'In Storage',
        'Overall Condition': 'Functional',
        'Current Physical Location ID': 'Black Box B',
        'Assigned School ID': '',
        'Assigned Business Partner ID': ''
      }
    ],
    LEANBOT_MOVEMENT_LOG: [
      {
        'Transaction ID / Transaction Reference': 'TXN-OK',
        'Serial Number': 'LB-SOLD',
        'Transaction Type': 'Delivery to schools/business partners',
        'Transaction Date': '2026-12-15T02:00:00.000Z',
        'New Physical Location': 'ICA',
        'New Assigned School': 'ICA',
        'New Assigned Business Partner': 'OITC (OPTIMUS)',
        'Processed By': 'James Balolong',
        'Remarks': 'December delivery'
      },
      {
        'Transaction ID / Transaction Reference': 'TXN-CANCEL',
        'Serial Number': 'LB-SOLD',
        'Transaction Type': 'Delivery to schools/business partners',
        'Transaction Date': '2026-12-16T02:00:00.000Z',
        'New Assigned School': 'ICA',
        'Processed By': 'James Balolong'
      },
      {
        'Transaction ID / Transaction Reference': 'TXN-NOV',
        'Serial Number': 'LB-STORE',
        'Transaction Type': 'Delivery to schools/business partners',
        'Transaction Date': '2026-11-30T15:00:00.000Z',
        'New Assigned School': 'ICA',
        'Processed By': 'James Balolong'
      },
      {
        'Transaction ID / Transaction Reference': 'TXN-JAN',
        'Serial Number': 'LB-STORE',
        'Transaction Type': 'Delivery to schools/business partners',
        'Transaction Date': '2026-12-31T16:00:00.000Z',
        'New Assigned School': 'ICA',
        'Processed By': 'James Balolong'
      },
      {
        'Transaction ID / Transaction Reference': 'TXN-BORROW',
        'Serial Number': 'LB-STORE',
        'Transaction Type': 'Borrowing for events, demonstrations or temporary use',
        'Transaction Date': '2026-12-20T02:00:00.000Z',
        'Processed By': 'James Balolong'
      },
      {
        'Transaction ID / Transaction Reference': 'TXN-REPAIR',
        'Serial Number': 'LB-SOLD',
        'Transaction Type': 'Repair/maintenance',
        'Transaction Date': '2026-12-21T02:00:00.000Z',
        'Processed By': 'James Balolong'
      },
      {
        'Transaction ID / Transaction Reference': 'TXN-GAP',
        'Serial Number': 'TEMP-9',
        'Transaction Type': 'Pull-out',
        'Transaction Date': '2026-12-22T02:00:00.000Z',
        'Processed By': 'James Balolong'
      }
    ],
    LEANBOT_INSPECTION_LOG: [
      {
        'Inspection ID': 'INS-1',
        'Transaction ID / Transaction Reference': 'TXN-INS',
        'Serial Number': 'LB-SOLD',
        'Inspection Date': '2026-12-18T02:00:00.000Z',
        'Completion': 'Complete',
        'Overall Condition': 'Defective',
        'Processed By': 'James Balolong'
      },
      {
        'Inspection ID': 'INS-2',
        'Transaction ID / Transaction Reference': 'TXN-DRAFT',
        'Serial Number': 'LB-SOLD',
        'Inspection Date': '2026-12-19T02:00:00.000Z',
        'Completion': 'Draft',
        'Overall Condition': 'Defective',
        'Processed By': 'James Balolong'
      },
      {
        'Inspection ID': 'INS-3',
        'Transaction ID / Transaction Reference': 'TXN-INS-X',
        'Serial Number': 'LB-SOLD',
        'Inspection Date': '2026-12-19T03:00:00.000Z',
        'Completion': 'Complete',
        'Overall Condition': 'Defective',
        'Processed By': 'James Balolong'
      }
    ],
    INSPECTION_COMPONENT_DETAILS: [
      {
        'Presence': 'Missing',
        'Functionality': 'N/A',
        'Action': 'None',
        'Transaction ID / Transaction Reference': 'TXN-INS',
        'Serial Number': 'LB-SOLD',
        'Material ID': 'MAT-1'
      },
      {
        'Presence': 'Present',
        'Functionality': 'Defective',
        'Action': 'None',
        'Transaction ID / Transaction Reference': 'TXN-DRAFT',
        'Serial Number': 'LB-SOLD',
        'Material ID': 'MAT-1'
      },
      {
        'Presence': 'Present',
        'Functionality': 'Defective',
        'Action': 'None',
        'Transaction ID / Transaction Reference': 'TXN-INS-X',
        'Serial Number': 'LB-SOLD',
        'Material ID': 'MAT-2'
      }
    ],
    MATERIALS_TRANSACTION_LOG: [
      { 'Transaction Reference': 'TXN-MAT', 'Line ID': 'MLN-1', 'Date': '2026-12-10T02:00:00.000Z', 'Material ID': 'MAT-1', 'Transaction Type': 'Receiving', 'Quantity': 4, 'Stock Bucket': 'Usable', 'Processed By': 'James Balolong' },
      { 'Transaction Reference': 'TXN-MAT', 'Line ID': 'MLN-2', 'Date': '2026-12-12T02:00:00.000Z', 'Material ID': 'MAT-1', 'Transaction Type': 'Releasing', 'Quantity': 1, 'Stock Bucket': 'Usable', 'Processed By': 'James Balolong' },
      { 'Transaction Reference': 'TXN-MAT', 'Line ID': 'MLN-3', 'Date': '2026-12-11T02:00:00.000Z', 'Material ID': 'MAT-1', 'Transaction Type': 'Recording newly damaged stock', 'Quantity': 2, 'Stock Bucket': 'Damaged', 'Processed By': 'James Balolong' },
      { 'Transaction Reference': 'TXN-MAT', 'Line ID': 'MLN-4', 'Date': '2026-12-11T02:00:00.000Z', 'Material ID': 'MAT-2', 'Transaction Type': 'Recording newly damaged stock', 'Quantity': 3, 'Stock Bucket': 'Damaged', 'Processed By': 'James Balolong' }
    ],
    PENDING_SERIAL_REVIEW: [
      { 'Serial Number': 'TEMP-8', 'Source Workbook': 'Old Book', 'Source Sheet': 'Sheet', 'Source Row': '4', 'User': 'James Balolong', 'Date/Time': '2026-12-01T00:00:00.000Z' }
    ]
  }, new Date('2026-12-09T08:00:00.000Z'));
}

var cancelled = ['TXN-CANCEL', 'TXN-INS-X'];
var decemberNow = new Date('2026-12-31T15:59:00.000Z');

assert(context.DHPC_INVENTORY_SPREADSHEET_ID === '1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro', 'reports stay on the named spreadsheet');
assert(sameColumns(columnNames('LEANBOT_INVENTORY_VIEW'), context.LEANBOT_INVENTORY_VIEW_COLUMNS), 'inventory view headers match the rules');
assert(sameColumns(columnNames('LEANBOT_DEFECTIVES_VIEW'), context.LEANBOT_INVENTORY_VIEW_COLUMNS), 'defectives view uses the inventory columns');
assert(sameColumns(columnNames('LEANBOT_DEPLOYMENT_VIEW'), context.LEANBOT_DEPLOYMENT_VIEW_COLUMNS), 'deployment view headers match the rules');
assert(sameColumns(columnNames('TRANSACTION_HISTORY_VIEW'), context.TRANSACTION_HISTORY_VIEW_COLUMNS), 'history view headers match the rules');
assert(sameColumns(columnNames('DASHBOARD'), context.DASHBOARD_COLUMNS), 'dashboard headers match the rules');
assert(sameColumns(columnNames('MONTHLY_REPORT'), context.MONTHLY_REPORT_COLUMNS), 'monthly report headers match the rules');
assert(sameColumns(columnNames('MONTHLY_SNAPSHOT'), context.MONTHLY_REPORT_COLUMNS), 'snapshot headers match the report');
assert(sameColumns(columnNames('REPORT_HISTORY'), context.REPORT_HISTORY_COLUMNS), 'report history headers match the rules');

assert(context.latestCompletedMonth_(new Date('2026-12-09T08:00:00.000Z')) === '2026-11', '9 December is still before the December deadline');
assert(context.latestCompletedMonth_(new Date('2026-12-31T15:58:00.000Z')) === '2026-11', '23:58 Manila on 31 December is before the deadline');
assert(context.latestCompletedMonth_(new Date('2026-12-31T15:59:00.000Z')) === '2026-12', '23:59 Manila on 31 December closes December');
assert(context.latestCompletedMonth_(new Date('2027-01-01T00:00:00.000Z')) === '2026-12', '1 January Manila still owes the December report');
assert(JSON.stringify(context.monthsToRecover_(new Date('2026-12-09T08:00:00.000Z'), [])) === JSON.stringify(['2026-11']), 'with no snapshot, only the latest closed month is due');
assert(JSON.stringify(context.monthsToRecover_(new Date('2027-02-01T00:00:00.000Z'), ['2026-12'])) === JSON.stringify(['2027-01']), 'recovery fills the gap after the earliest original and does not invent earlier months');

(function viewsAndDashboard() {
  var store = fixture();
  var movementCount = rows(store, 'LEANBOT_MOVEMENT_LOG').length;
  var materialCount = rows(store, 'MATERIALS_TRANSACTION_LOG').length;
  var refreshed = context.refreshCalculatedViews_(store, { cancelledReferences: cancelled, user: 'James Balolong' });
  assert(refreshed.ok, 'refresh writes the views ' + JSON.stringify(refreshed.errors || refreshed));
  assert(where(store, 'LEANBOT_INVENTORY_VIEW', function (row) { return row['Serial Number'] === 'LB-SOLD'; }).length === 1, 'inventory view copies the master serial');
  assert(where(store, 'LEANBOT_INVENTORY_VIEW', function (row) { return row['Serial Number'] === 'TEMP-9'; }).length === 0, 'an unknown serial stays off the inventory view');
  var defective = rows(store, 'LEANBOT_DEFECTIVES_VIEW');
  assert(defective.length === 1 && defective[0]['Serial Number'] === 'LB-SOLD', 'defectives are the Defective inventory rows');
  var deployed = one(store, 'LEANBOT_DEPLOYMENT_VIEW', function (row) { return row['Serial Number'] === 'LB-SOLD'; });
  assert(deployed['Deployability'] === 'Already Deployed' && deployed['Current Status'] === 'Under Repair', 'a Sold kit under repair stays Already Deployed');
  assert(deployed['Assigned School ID'] === 'ICA' && deployed['Assigned Business Partner ID'] === 'OITC (OPTIMUS)' && deployed['Current Physical Location ID'] === 'Black Box A', 'deployment keeps the three location facts');
  assert(rows(store, 'LEANBOT_DEPLOYMENT_VIEW').length === 2, 'deployment lists every registered Leanbot');

  var pending = rows(store, 'PENDING_SERIAL_REVIEW');
  assert(pending.length === 2, 'a serial in the logs and missing from the master is queued');
  var kept = one(store, 'PENDING_SERIAL_REVIEW', function (row) { return row['Serial Number'] === 'TEMP-8'; });
  assert(kept['Source Workbook'] === 'Old Book', 'refresh does not replace an existing pending row');
  var again = context.refreshCalculatedViews_(store, { cancelledReferences: cancelled });
  assert(again.ok && rows(store, 'PENDING_SERIAL_REVIEW').length === 2, 'the same gap is not queued twice');

  var history = rows(store, 'TRANSACTION_HISTORY_VIEW');
  assert(history.some(function (row) { return row['Log'] === 'LEANBOT_MOVEMENT_LOG' && row['Transaction Reference'] === 'TXN-OK'; }), 'history includes the movement log');
  assert(history.some(function (row) { return row['Log'] === 'MATERIALS_TRANSACTION_LOG' && row['Quantity'] === 4; }), 'history keeps the materials quantity');
  assert(one(store, 'TRANSACTION_HISTORY_VIEW', function (row) { return row['Transaction Reference'] === 'TXN-CANCEL'; })['Transaction Status'] === 'Cancelled', 'a cancelled reference is marked and still visible');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === movementCount && rows(store, 'MATERIALS_TRANSACTION_LOG').length === materialCount, 'refresh does not edit the logs');

  var dashboard = rows(store, 'DASHBOARD');
  function dash(section, label, detail) {
    return dashboard.filter(function (row) {
      return row.Section === section && row.Label === label && row.Detail === detail;
    })[0];
  }
  assert(dash('Leanbot Summary', 'Total', '').Value === 2, 'dashboard total is the registered count');
  assert(dash('Deployability', 'Deployability', 'Already Deployed').Value === 1, 'Already Deployed is counted while the kit is Under Repair');
  assert(dash('Current Status', 'Current Status', 'Under Repair').Value === 1, 'current status is counted on its own');
  assert(dash('Condition Summary', 'Overall Condition', 'Defective').Value === 1, 'condition is counted on its own');
  assert(dash('Location Summary', 'Assigned School', 'ICA').Value === 1, 'assigned school is its own location fact');
  assert(dash('Location Summary', 'Business Partner', 'OITC (OPTIMUS)').Value === 1, 'business partner is its own location fact');
  assert(dash('Location Summary', 'Physical Location', 'Black Box A').Value === 1, 'physical location is its own location fact');
  assert(dash('Materials Summary', 'Material types', '').Value === 4, 'materials summary counts types');
  assert(dash('Materials Summary', 'Low stock', '').Value === 1, 'low stock is usable at or below minimum and above zero');
  assert(dash('Materials Summary', 'Out of stock', '').Value === 1, 'zero usable is out of stock');
  assert(dash('Materials Summary', 'Damaged quantity', 'MAT-1 | pieces').Value === 2, 'damaged pieces stay in pieces');
  assert(dash('Materials Summary', 'Damaged quantity', 'MAT-2 | Boxes').Value === 3, 'damaged boxes stay in boxes');
  assert(!dashboard.some(function (row) { return row.Label === 'Damaged quantity' && row.Value === 5; }), 'damaged pieces and boxes are not added together');
  assert(dash('Alerts', 'Unknown serials', '').Value === 2, 'alerts count the pending serial queue');
  assert(dash('Alerts', 'Low-stock materials', '').Value === 1, 'alerts repeat the low-stock count');
  assert(dash('Alerts', 'Low stock', 'MAT-4 | pieces').Value === 1, 'the low-stock alert names that material');
  assert(!dashboard.some(function (row) { return row.Section === 'Alerts' && row.Detail.indexOf('MAT-3') === 0; }), 'out of stock stays in the materials summary');

  var filtered = context.dashboardRows_(context.readViewSource_(store, {}), {
    kitType: 'Old Kit',
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31'
  });
  function filteredValue(section, label) {
    return filtered.filter(function (row) { return row.Section === section && row.Label === label; })[0].Value;
  }
  assert(filteredValue('Leanbot Summary', 'Total') === 1, 'kit type filter narrows the Leanbot counts');
  assert(filteredValue('Materials Summary', 'Material types') === 4, 'a Leanbot filter leaves the materials summary whole');
  assert(filteredValue('Leanbot Summary', 'Total') === context.dashboardRows_(context.readViewSource_(store, {}), { kitType: 'Old Kit' }).filter(function (row) {
    return row.Section === 'Leanbot Summary' && row.Label === 'Total';
  })[0].Value, 'a date range does not change the current inventory counts');
})();

(function searchAndExport() {
  var store = fixture();
  context.refreshCalculatedViews_(store, { cancelledReferences: cancelled });
  var beforeMoves = rows(store, 'LEANBOT_MOVEMENT_LOG').length;
  var beforeMaterials = rows(store, 'MATERIALS_TRANSACTION_LOG').length;
  var beforeAudit = rows(store, 'AUDIT_LOG').length;
  var found = context.searchTransactionsResult_(store, { cancelledReferences: cancelled, reference: 'TXN-OK' });
  assert(found.ok && found.rows.length === 1 && found.rows[0]['Serial Number'] === 'LB-SOLD', 'search returns the matching movement');
  var operational = context.searchTransactionsResult_(store, { cancelledReferences: cancelled, transactionStatus: '' });
  assert(operational.rows.every(function (row) { return row['Transaction Status'] !== 'Cancelled'; }), 'an empty status filter keeps operational rows');
  var onlyCancelled = context.searchTransactionsResult_(store, { cancelledReferences: cancelled, transactionStatus: 'Cancelled', transactionType: 'Delivery to schools/business partners' });
  assert(onlyCancelled.rows.length === 1 && onlyCancelled.rows[0]['Transaction Reference'] === 'TXN-CANCEL', 'status Cancelled returns the cancelled delivery');
  var ranged = context.searchTransactionsResult_(store, {
    cancelledReferences: cancelled,
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    user: 'James Balolong',
    businessPartner: 'OITC (OPTIMUS)'
  });
  assert(ranged.rows.some(function (row) { return row['Transaction Reference'] === 'TXN-OK'; }), 'December Manila dates include the delivery');
  assert(ranged.rows.every(function (row) { return row['Transaction Reference'] !== 'TXN-NOV' && row['Transaction Reference'] !== 'TXN-JAN'; }), 'the date range stays inside December in Manila');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === beforeMoves && rows(store, 'MATERIALS_TRANSACTION_LOG').length === beforeMaterials, 'search does not edit the logs');

  var exported = context.commitExport_(store, {
    kind: 'transactions',
    processedBy: 'James Balolong',
    cancelledReferences: cancelled,
    reference: 'TXN-OK',
    now: decemberNow
  });
  assert(exported.ok && exported.workbook.sheets.length === 1 && exported.workbook.sheets[0].rows.length === 1, 'transaction export contains only the filtered rows');
  assert(exported.workbook.fileName === 'DHPC Transaction History 2026-12-31.xlsx', 'transaction export is an xlsx named on the Manila date');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === beforeMoves, 'transaction export does not edit the movement log');
  assert(rows(store, 'AUDIT_LOG').some(function (row) { return row.Action === 'Export' && row['Affected Record'] === 'Transaction history'; }), 'export records the requesting user');

  var masters = context.commitExport_(store, { kind: 'masters', processedBy: 'James Balolong', now: decemberNow });
  assert(masters.ok, 'master export builds ' + JSON.stringify(masters.errors || masters));
  var users = masters.workbook.sheets.filter(function (sheet) { return sheet.name === 'User Master'; })[0];
  assert(users.rows.some(function (row) { return row['Display Name'] === 'Hillard Genovia'; }), 'master export keeps inactive users');
  var categories = masters.workbook.sheets.filter(function (sheet) { return sheet.name === 'Material Category Master'; })[0];
  assert(categories.rows.length === 2, 'an empty category sheet lists Components and Materials');
  assert(masters.workbook.sheets.some(function (sheet) { return sheet.name === 'Inspection History'; }) === false, 'inspection history is not an export sheet');

  var blocked = context.commitExport_(store, { kind: 'inspection', processedBy: 'James Balolong' });
  assert(!blocked.ok, 'inspection history cannot be exported');
  var stockBlocked = context.commitExport_(store, { kind: 'materials-stock', processedBy: 'James Balolong' });
  assert(!stockBlocked.ok, 'materials stock reports cannot be exported');
  assert(rows(store, 'AUDIT_LOG').length === beforeAudit + 2, 'a refused export writes no audit row');
})();

(function monthlySnapshots() {
  var store = fixture();
  var report = context.commitMonthlyReport_(store, {
    month: '2026-12',
    requestedBy: 'James Balolong',
    cancelledReferences: cancelled,
    now: decemberNow
  });
  assert(report.ok && report.reportKind === 'Original' && report.attempt === 1, 'December original is generated ' + JSON.stringify(report.errors || report));
  function metric(kind, section, label, detail) {
    return where(store, 'MONTHLY_SNAPSHOT', function (row) {
      return row['Report Kind'] === kind && row.Section === section && row.Label === label && (row.Detail || '') === (detail || '');
    })[0];
  }
  assert(metric('Original', 'Leanbots', 'Total', '').Value === 2, 'the snapshot counts registered Leanbots');
  assert(metric('Original', 'Deployability', 'Already Deployed', '').Value === 1, 'monthly deployability counts the Sold kit');
  assert(metric('Original', 'Deliveries', 'Delivery to schools/business partners', '').Value === 1, 'cancelled and out-of-month deliveries stay out of the total');
  assert(metric('Original', 'Deliveries', 'Assigned School', 'ICA').Value === 1, 'the counted delivery is kept by school');
  assert(metric('Original', 'Borrowing', 'Borrowed', '').Value === 1, 'December borrows are counted');
  assert(metric('Original', 'Borrowing', 'Returned', '').Value === 0, 'a month with no return still records zero');
  assert(metric('Original', 'Component defects', 'Missing', 'MAT-1').Value === 1, 'a completed inspection counts a missing component');
  assert(metric('Original', 'Component defects', 'Total', '').Value === 1, 'drafts and cancelled inspections stay out of the defect total');
  assert(metric('Original', 'Repair', 'Repaired', '').Value === 1 && metric('Original', 'Repair', 'Under Repair', '').Value === 1, 'repaired this month and still under repair are both shown');
  assert(metric('Original', 'Materials', 'Beginning usable', 'MAT-1').Value === 2 && metric('Original', 'Materials', 'Beginning usable', 'MAT-1').Unit === 'pieces', 'beginning usable keeps the material unit');
  assert(metric('Original', 'Materials', 'Ending usable', 'MAT-1').Value === 5, 'ending usable follows the month log');
  assert(metric('Original', 'Materials', 'Received', 'MAT-1').Value === 4 && metric('Original', 'Materials', 'Released', 'MAT-1').Value === 1, 'received and released stay on that material');
  assert(metric('Original', 'Materials', 'Ending usable', 'MAT-2').Unit === 'Boxes', 'boxes stay on their own material');
  assert(metric('Original', 'Materials', 'Low Stock', 'MAT-4').Value === 1, 'low stock is named with its usable quantity');
  assert(metric('Original', 'Materials', 'Out of Stock', 'MAT-3').Value === 0, 'out of stock is named with its usable quantity');
  assert(where(store, 'MONTHLY_SNAPSHOT', function (row) { return row.Section === 'Chart series'; }).length === 0, 'chart rows are not stored in the permanent snapshot');
  assert(where(store, 'MONTHLY_REPORT', function (row) { return row.Section === 'Chart series'; }).length > 0, 'the report sheet carries the chart series');
  var originalCount = rows(store, 'MONTHLY_SNAPSHOT').length;

  var duplicate = context.commitMonthlyReport_(store, {
    month: '2026-12',
    requestedBy: 'James Balolong',
    now: decemberNow
  });
  assert(duplicate.alreadyExists && rows(store, 'MONTHLY_SNAPSHOT').length === originalCount, 'a second original does not overwrite the snapshot');

  store.appendObjects('LEANBOT_MASTER', [{ 'Serial Number': 'LB-NEW', 'Kit Type': 'Standard Kit', 'Version': 'V1' }]);
  var corrected = context.commitMonthlyReport_(store, {
    month: '2026-12',
    requestedBy: 'James Balolong',
    corrected: true,
    cancelledReferences: cancelled,
    now: new Date('2027-01-02T01:00:00.000Z')
  });
  assert(corrected.ok && corrected.reportKind === 'Corrected', 'a corrected report is a separate save');
  assert(metric('Original', 'Leanbots', 'Total', '').Value === 2, 'the original total remains');
  assert(where(store, 'MONTHLY_SNAPSHOT', function (row) {
    return row['Report Kind'] === 'Corrected' && row.Section === 'Leanbots' && row.Label === 'Total';
  })[0].Value === 3, 'the corrected total uses the master at generation time');

  var source = context.readViewSource_(store, { cancelledReferences: cancelled });
  source.priorSnapshots = rows(store, 'MONTHLY_SNAPSHOT').concat([
    { 'Report Kind': 'Original', 'Month': '2026-11', 'Section': 'Condition', 'Label': 'Functional', 'Value': 4, 'Detail': '', 'Unit': '' },
    { 'Report Kind': 'Original', 'Month': '2026-11', 'Section': 'Condition', 'Label': 'Defective', 'Value': 1, 'Detail': '', 'Unit': '' },
    { 'Report Kind': 'Original', 'Month': '2026-12', 'Section': 'Condition', 'Label': 'Functional', 'Value': 9, 'Detail': '', 'Unit': '' }
  ]);
  var built = context.buildMonthlyReport_(source, '2026-12', decemberNow, 'Original');
  var decemberFunctional = built.chartSeries.condition.filter(function (point) { return point.month === '2026-12'; })[0];
  var november = built.chartSeries.condition.filter(function (point) { return point.month === '2026-11'; })[0];
  assert(november.functional === 4 && decemberFunctional.functional !== 9, 'the chart keeps earlier months and uses this run for the current month');
  var grids = context.materialsChartGrids_(built.chartSeries.materials);
  assert(grids.length === 2 && grids.map(function (grid) { return grid.unit; }).sort().join(',') === 'Boxes,pieces', 'materials chart series stay split by unit');
  assert(context.conditionChartGrid_(built.chartSeries.condition)[0].join(',') === 'Month,Functional,Defective', 'the condition chart is a line-chart grid');
})();

(function recoveryRetryAndRefusal() {
  var store = fixture();
  var first = context.commitMonthlyReport_(store, {
    month: '2026-12',
    requestedBy: 'Monthly trigger',
    cancelledReferences: cancelled,
    now: decemberNow
  });
  assert(first.ok, 'the trigger name can generate without a selected user');
  var decemberRows = where(store, 'MONTHLY_SNAPSHOT', function (row) { return row.Month === '2026-12' && row['Report Kind'] === 'Original'; }).length;
  var recovered = context.recoverMonthlyReports_(store, {
    requestedBy: 'Monthly trigger',
    cancelledReferences: cancelled,
    now: new Date('2027-02-01T00:00:00.000Z')
  });
  assert(recovered.ok && JSON.stringify(recovered.months) === JSON.stringify(['2027-01']), 'a missed January is generated and December is not repeated');
  assert(where(store, 'MONTHLY_SNAPSHOT', function (row) { return row.Month === '2026-12' && row['Report Kind'] === 'Original'; }).length === decemberRows, 'recovery leaves the December original in place');

  var failing = fixture();
  var inner = failing.appendObjects;
  failing.appendObjects = function (name, objects) {
    if (name === 'MONTHLY_SNAPSHOT') return { ok: false, missing: ['MONTHLY_SNAPSHOT'] };
    return inner.call(failing, name, objects);
  };
  var tried = context.commitMonthlyReport_(failing, {
    month: '2026-12',
    requestedBy: 'James Balolong',
    cancelledReferences: cancelled,
    now: decemberNow
  });
  assert(!tried.ok, 'three failed writes do not report success');
  assert(rows(failing, 'MONTHLY_SNAPSHOT').length === 0, 'a failed run leaves no snapshot');
  var attempts = rows(failing, 'REPORT_HISTORY');
  assert(attempts.length === 3 && attempts[2].Note.indexOf('No designated contact is stored on USER_MASTER') !== -1, 'the last failure says that no notification was sent');
  assert(attempts[0].Note === 'Retrying.' && attempts[2].Result === 'Failed', 'earlier attempts are retries');

  var quiet = fixture();
  var inactive = context.commitMonthlyReport_(quiet, { month: '2026-12', requestedBy: 'Hillard Genovia', now: decemberNow });
  assert(!inactive.ok && rows(quiet, 'MONTHLY_SNAPSHOT').length === 0 && rows(quiet, 'REPORT_HISTORY').length === 0, 'an inactive name does not generate a report');
  var future = context.commitMonthlyReport_(quiet, { month: '2027-06', requestedBy: 'James Balolong', now: decemberNow });
  assert(!future.ok && rows(quiet, 'MONTHLY_SNAPSHOT').length === 0, 'a month that has not started is refused');
  var bad = context.commitMonthlyReport_(quiet, { month: '2026-13', requestedBy: 'James Balolong', now: decemberNow });
  assert(!bad.ok && rows(quiet, 'REPORT_HISTORY').length === 0, 'a bad month writes no history');
})();

(function postingRefreshesViews() {
  var store = context.createLeanbotMemoryStore_({
    USER_MASTER: [{ 'User ID': 'USR-0001', 'Display Name': 'James Balolong', 'Active/Inactive': 'Active' }],
    LOCATION_MASTER: [{ 'Location Name': 'Black Box A' }, { 'Location Name': 'ICA' }],
    PARTNER_MASTER: [{ 'Partner Name': 'ICA', 'Partner Kind': 'School' }],
    UOM_MASTER: [{ 'Unit of Measurement': 'pieces' }],
    KIT_TYPE_MASTER: [{ 'Kit Type': 'Standard Kit', 'Active/Inactive': 'Active' }],
    VERSION_MASTER: [{ 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Active/Inactive': 'Active' }],
    MATERIALS_MASTER: [{
      'Material ID': 'MAT-1',
      'Material Name': 'Brain',
      'Unit of Measurement': 'pieces',
      'Beginning Stock': 5,
      'Minimum Stock': 1,
      'Location ID': 'Black Box A'
    }]
  }, new Date('2026-12-09T08:00:00.000Z'));
  var posted = context.commitMaterialsTransactions_(store, {
    processedBy: 'James Balolong',
    lines: [{ materialId: 'MAT-1', transactionType: 'Receiving', quantity: 1, counterparty: 'Supplier' }]
  });
  assert(posted.ok, 'materials post refreshes history ' + JSON.stringify(posted.errors || posted));
  assert(rows(store, 'TRANSACTION_HISTORY_VIEW').length === 1, 'the materials line is in the history view');
  var registered = context.commitLeanbotRegistration_(store, {
    serialNumber: '00123',
    kitType: 'Standard Kit',
    version: 'V1',
    soldOrLeased: 'Sold',
    physicalLocation: 'Black Box A',
    processedBy: 'James Balolong'
  });
  assert(registered.ok, 'registration refreshes the inventory view ' + JSON.stringify(registered.errors || registered));
  var view = one(store, 'LEANBOT_INVENTORY_VIEW', function (row) { return row['Serial Number'] === '00123'; });
  assert(view && view['Overall Condition'] === 'Incomplete' && view['Sold or Leased'] === 'Sold', 'the view shows the posted master');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === 0, 'registration still does not invent a movement');
})();

if (failed) {
  console.error(failed + ' failed, ' + passed + ' passed');
  process.exit(1);
}
console.log(passed + ' passed');
