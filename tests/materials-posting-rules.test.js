/**
 * Node tests for materials posting. No spreadsheet and no Apps Script services.
 * Run from the repo root: node tests/materials-posting-rules.test.js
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
  'MaterialsPosting.gs'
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

function material(store, id) {
  return rows(store, 'MATERIALS_MASTER').filter(function (row) {
    return row['Material ID'] === id;
  })[0];
}

function viewIds(store, sheet) {
  return rows(store, sheet).map(function (row) { return row['Material ID']; });
}

function fixture(extra) {
  var seed = {
    USER_MASTER: [
      { 'User ID': 'USR-0001', 'Display Name': 'James Balolong', 'Active/Inactive': 'Active' },
      { 'User ID': 'USR-0004', 'Display Name': 'Hillard Genovia', 'Active/Inactive': 'Inactive' }
    ],
    LOCATION_MASTER: [
      { 'Location Name': 'Black Box A' },
      { 'Location Name': 'ICA' },
      { 'Location Name': 'OITC (OPTIMUS)' }
    ],
    PARTNER_MASTER: [
      { 'Partner Name': 'ICA', 'Partner Kind': 'School' },
      { 'Partner Name': 'OITC (OPTIMUS)', 'Partner Kind': 'Business Partner' }
    ],
    UOM_MASTER: [
      { 'Unit of Measurement': 'pieces' },
      { 'Unit of Measurement': 'Boxes' }
    ],
    KIT_TYPE_MASTER: [{ 'Kit Type': 'Standard Kit', 'Active/Inactive': 'Active' }],
    VERSION_MASTER: [{ 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Active/Inactive': 'Active' }],
    KIT_COMPONENT_CONFIG: [
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Material ID': 'MAT-1', 'Required': 'Yes' },
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Material ID': 'MAT-2', 'Required': 'Yes' }
    ],
    MATERIALS_MASTER: [
      { 'Material ID': 'MAT-1', 'Material Name': 'Brain', 'Category': 'Electronic Components', 'Unit of Measurement': 'pieces', 'Beginning Stock': 5, 'Minimum Stock': 5, 'Location ID': 'Black Box A' },
      { 'Material ID': 'MAT-2', 'Material Name': 'Motor', 'Category': 'Electronic Components', 'Unit of Measurement': 'pieces', 'Beginning Stock': 0, 'Minimum Stock': 1, 'Location ID': 'Black Box A' },
      { 'Material ID': 'MAT-3', 'Material Name': 'Cable', 'Category': 'Accessories', 'Unit of Measurement': 'pieces', 'Beginning Stock': 4, 'Minimum Stock': 1, 'Location ID': 'OITC (OPTIMUS)' },
      { 'Material ID': 'MAT-4', 'Material Name': 'Tape', 'Category': 'Consumables', 'Unit of Measurement': 'cartons', 'Beginning Stock': 4, 'Minimum Stock': 1, 'Location ID': 'Black Box A' }
    ]
  };
  Object.keys(extra || {}).forEach(function (name) { seed[name] = extra[name]; });
  return context.createLeanbotMemoryStore_(seed, new Date('2026-12-09T08:00:00.000Z'));
}

function post(store, lines, extra) {
  var request = {
    processedBy: 'James Balolong',
    lines: lines
  };
  Object.keys(extra || {}).forEach(function (key) { request[key] = extra[key]; });
  return context.commitMaterialsTransactions_(store, request);
}

(function receiveReleaseAdjustAndViews() {
  var store = fixture();
  var received = post(store, [
    { materialId: 'MAT-1', transactionType: 'Receiving', quantity: 1, counterparty: 'Supplier' },
    { materialId: 'MAT-1', transactionType: 'Good-condition returns', quantity: 1.5 }
  ]);
  assert(received.ok, 'receive and good return post ' + JSON.stringify(received.errors || received));
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 7.5, 'receipts increase usable stock');
  assert(material(store, 'MAT-1')['Damaged Stock'] === 0, 'receipts do not create damaged stock');
  assert(material(store, 'MAT-1')['Stock Status'] === 'Normal', 'usable above minimum is Normal');
  assert(viewIds(store, 'LOW_STOCK_VIEW').indexOf('MAT-1') === -1, 'Normal stock stays off the low-stock view');
  assert(viewIds(store, 'OUT_OF_STOCK_VIEW').indexOf('MAT-2') !== -1, 'zero usable is out of stock');
  assert(rows(store, 'MATERIALS_INVENTORY_VIEW').length === 4, 'the inventory view lists each material once');

  var adjusted = post(store, [
    { materialId: 'MAT-1', transactionType: 'Stock adjustments', quantity: 1, direction: 'decrease', stockBucket: 'Usable', reason: 'Count correction' },
    { materialId: 'MAT-1', transactionType: 'Stock adjustments', quantity: 2, direction: 'increase', stockBucket: 'Damaged', reason: 'Count correction' }
  ]);
  assert(adjusted.ok, 'adjustments post');
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 6.5, 'a negative usable adjustment decreases usable stock');
  assert(material(store, 'MAT-1')['Damaged Stock'] === 2, 'a positive damaged adjustment increases damaged stock');

  var backToLow = post(store, [
    { materialId: 'MAT-1', transactionType: 'Releasing', quantity: 1.5, counterparty: 'Class' }
  ]);
  assert(backToLow.ok && material(store, 'MAT-1')['Current Usable Stock'] === 5, 'a release decreases usable stock');
  assert(material(store, 'MAT-1')['Stock Status'] === 'Low Stock', 'usable equal to minimum is Low Stock');
  assert(viewIds(store, 'LOW_STOCK_VIEW').indexOf('MAT-1') !== -1, 'the low-stock view follows usable stock');
  assert(rows(store, 'LOW_STOCK_VIEW').length === 1, 'a later post replaces the view instead of appending');

  var damaged = post(store, [
    { materialId: 'MAT-1', transactionType: 'Damaged returns', quantity: 1 },
    { materialId: 'MAT-1', transactionType: 'Damaged stock disposal', quantity: 1, remarks: 'Thrown away' }
  ]);
  assert(damaged.ok && material(store, 'MAT-1')['Damaged Stock'] === 2, 'a damaged return and a matching disposal leave damaged stock unchanged');
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 5, 'damaged return and disposal do not change usable stock');

  var log = rows(store, 'MATERIALS_TRANSACTION_LOG');
  assert(log[0]['Transaction Reference'] === received.transactionReference && log[0]['Line ID'] === 'MLN-0001', 'the post shares one reference and starts line ids at MLN-0001');
  assert(log[0]['Reference Number'] === received.transactionReference, 'Reference Number is the system reference');
  assert(log[0]['Received From / Released To'] === 'Supplier', 'the counterparty is stored on the log');
  assert(log.every(function (line) { return line['Processed By'] === 'James Balolong'; }), 'Processed By is the selected display name');
})();

(function negativeAndBulk() {
  var store = fixture();
  var blocked = post(store, [
    { materialId: 'MAT-1', transactionType: 'Receiving', quantity: 4 },
    { materialId: 'MAT-1', transactionType: 'Releasing', quantity: 20 }
  ]);
  assert(!blocked.ok && blocked.errors[0].code === 'NEGATIVE_STOCK', 'a release below zero is blocked');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'a blocked bulk post writes no lines');
  assert(material(store, 'MAT-1')['Current Usable Stock'] === '', 'a blocked post does not publish a balance');

  var ordered = post(store, [
    { materialId: 'MAT-1', transactionType: 'Releasing', quantity: 9 },
    { materialId: 'MAT-1', transactionType: 'Receiving', quantity: 9 }
  ]);
  assert(!ordered.ok && rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'a later receipt does not rescue an earlier over-release');

  var disposal = post(store, [
    { materialId: 'MAT-1', transactionType: 'Damaged stock disposal', quantity: 1 }
  ]);
  assert(!disposal.ok && disposal.errors[0].code === 'NEGATIVE_STOCK', 'disposal cannot exceed damaged stock');

  var transfer = post(store, [
    { materialId: 'MAT-1', transactionType: 'Recording newly damaged stock', quantity: 2, fromStorage: true }
  ]);
  assert(transfer.ok, 'storeroom damage posts');
  assert(material(store, 'MAT-1')['Current Usable Stock'] === 3 && material(store, 'MAT-1')['Damaged Stock'] === 2, 'storeroom damage moves usable stock into damaged stock');
  var pair = rows(store, 'MATERIALS_TRANSACTION_LOG');
  assert(pair.length === 2 && pair[0]['Stock Bucket'] === 'Usable' && pair[1]['Stock Bucket'] === 'Damaged', 'the transfer writes both buckets');
  assert(pair[0]['Transaction Reference'] === pair[1]['Transaction Reference'], 'both transfer lines share the reference');

  var kept = post(store, [
    { materialId: 'MAT-1', transactionType: 'Recording newly damaged stock', quantity: 1 }
  ]);
  assert(kept.ok && material(store, 'MAT-1')['Current Usable Stock'] === 3 && material(store, 'MAT-1')['Damaged Stock'] === 3, 'newly damaged stock from a kit does not reduce usable stock');

  var tooMuch = post(store, [
    { materialId: 'MAT-1', transactionType: 'Recording newly damaged stock', quantity: 9, fromStorage: true }
  ]);
  assert(!tooMuch.ok && rows(store, 'MATERIALS_TRANSACTION_LOG').length === 3, 'a blocked transfer writes neither line');
})();

(function openingBalances() {
  var store = fixture();
  var opened = post(store, [
    { materialId: 'MAT-2', transactionType: 'Opening balances', quantity: 3, stockBucket: 'Usable' },
    { materialId: 'MAT-2', transactionType: 'Opening balances', quantity: 1, stockBucket: 'Damaged' }
  ]);
  assert(opened.ok, 'opening balances post ' + JSON.stringify(opened.errors || opened));
  assert(material(store, 'MAT-2')['Beginning Stock'] === 3, 'usable opening is also Beginning Stock');
  assert(material(store, 'MAT-2')['Current Usable Stock'] === 3 && material(store, 'MAT-2')['Damaged Stock'] === 1, 'opening lines set usable and damaged stock once');
  assert(material(store, 'MAT-2')['Stock Status'] === 'Normal', 'usable above minimum is Normal after opening');

  var again = post(store, [
    { materialId: 'MAT-2', transactionType: 'Opening balances', quantity: 3, stockBucket: 'Usable' }
  ]);
  assert(!again.ok && rows(store, 'MATERIALS_TRANSACTION_LOG').length === 2, 'a second usable opening does not post');

  var audit = post(store, [
    { materialId: 'MAT-1', transactionType: 'Opening balances', quantity: 5, stockBucket: 'Usable' }
  ]);
  assert(audit.ok && material(store, 'MAT-1')['Current Usable Stock'] === 5, 'an opening that matches Beginning Stock is not added twice');
  assert(material(store, 'MAT-1')['Beginning Stock'] === 5, 'matching opening leaves Beginning Stock as it is');

  var mismatch = post(store, [
    { materialId: 'MAT-1', transactionType: 'Opening balances', quantity: 9, stockBucket: 'Usable' }
  ]);
  assert(!mismatch.ok, 'an opening that disagrees with Beginning Stock is blocked');
})();

(function validation() {
  var store = fixture();
  var partner = post(store, [{ materialId: 'MAT-3', transactionType: 'Receiving', quantity: 1 }]);
  assert(!partner.ok, 'a partner name is not a materials location');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'an invalid location writes nothing');

  var schoolRow = freshRow(store, 'MAT-2');
  store.updateObject('MATERIALS_MASTER', schoolRow.rowNumber, { 'Location ID': 'ICA' });
  var school = post(store, [{ materialId: 'MAT-2', transactionType: 'Receiving', quantity: 1 }]);
  assert(!school.ok, 'a school that is also a location cannot hold materials');
  store.updateObject('MATERIALS_MASTER', schoolRow.rowNumber, { 'Location ID': 'Black Box A' });

  var uom = post(store, [{ materialId: 'MAT-4', transactionType: 'Receiving', quantity: 1 }]);
  assert(!uom.ok, 'a UOM outside UOM_MASTER cannot post');

  var otherUom = post(store, [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 1, unitOfMeasurement: 'Boxes' }]);
  assert(!otherUom.ok, 'a line cannot switch the material UOM');

  var missingReason = post(store, [{ materialId: 'MAT-1', transactionType: 'Stock adjustments', quantity: 1, stockBucket: 'Usable' }]);
  assert(!missingReason.ok, 'an adjustment without a reason is blocked');

  var unknown = post(store, [{ materialId: 'MAT-9', transactionType: 'Receiving', quantity: 1 }]);
  assert(!unknown.ok, 'an unknown Material ID does not create a master row');

  var inactive = post(store, [{ materialId: 'MAT-1', transactionType: 'Receiving', quantity: 1 }], { processedBy: 'Hillard Genovia' });
  assert(!inactive.ok, 'an inactive name does not post');

  var zero = post(store, [{ materialId: 'MAT-1', transactionType: 'Receiving', quantity: 0 }]);
  assert(!zero.ok, 'quantity must be greater than zero');
})();

(function concurrencyAndReplay() {
  var store = fixture();
  var first = post(store, [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 4 }], { clientSubmissionId: 'mat-1' });
  assert(first.ok && material(store, 'MAT-1')['Current Usable Stock'] === 1, 'the first release is rechecked against Beginning Stock');
  var second = post(store, [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 2 }]);
  assert(!second.ok && second.errors[0].code === 'NEGATIVE_STOCK', 'the next post rechecks the balance the first post left');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 1, 'the blocked second post adds no line');
  var replay = post(store, [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 4 }], { clientSubmissionId: 'mat-1' });
  assert(replay.transactionReference === first.transactionReference && rows(store, 'MATERIALS_TRANSACTION_LOG').length === 1, 'the same submission id does not post twice');

  var registered = context.commitLeanbotRegistration_(store, {
    serialNumber: '00123',
    kitType: 'Standard Kit',
    version: 'V1',
    soldOrLeased: 'Sold',
    physicalLocation: 'Black Box A',
    acquisitionDate: '2026-01-15',
    processedBy: 'James Balolong'
  });
  assert(registered.ok, 'setup registration');
  var after = post(store, [{ materialId: 'MAT-2', transactionType: 'Receiving', quantity: 2 }]);
  assert(after.transactionReference !== registered.transactionReference, 'materials and Leanbot posts share the transaction sequence');

  var locked = context.runUnderLeanbotLock_(function () {
    return { ok: true };
  }, {
    tryLock: function () { return { ok: false, release: function () {} }; },
    store: store
  });
  assert(!locked.ok && locked.errors[0].code === 'LOCK_TIMEOUT', 'a missed lock posts nothing');
  var held = false;
  var throughLock = context.runUnderLeanbotLock_(function (memory) {
    held = true;
    return context.commitMaterialsTransactions_(memory, {
      processedBy: 'James Balolong',
      lines: [{ materialId: 'MAT-1', transactionType: 'Receiving', quantity: 1 }]
    });
  }, {
    tryLock: function () { return { ok: true, release: function () {} }; },
    store: fixture()
  });
  assert(held && throughLock.ok, 'the materials post runs only after the lock is held');
})();

(function unreadableHistoryAndPartAction() {
  var store = fixture({
    MATERIALS_TRANSACTION_LOG: [
      { 'Transaction Reference': 'TXN-0008', 'Line ID': 'MLN-0004', 'Material ID': 'MAT-1', 'Transaction Type': 'Stock adjustments', 'Quantity': 1, 'Stock Bucket': '' }
    ]
  });
  var blocked = post(store, [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 1 }]);
  assert(!blocked.ok && blocked.errors.some(function (error) { return error.code === 'UNREADABLE_STOCK'; }), 'a stock line with no bucket blocks the next post');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 1, 'the blocked post keeps the old line only');

  var fresh = fixture();
  var registered = context.commitLeanbotRegistration_(fresh, {
    serialNumber: 'LB-1',
    kitType: 'Standard Kit',
    version: 'V1',
    soldOrLeased: 'Sold',
    physicalLocation: 'ICA',
    assignedSchool: 'ICA',
    acquisitionDate: '2026-01-15',
    processedBy: 'James Balolong'
  });
  assert(registered.ok, 'setup leanbot');
  var replaced = context.commitLeanbotInspection_(fresh, {
    processedBy: 'James Balolong',
    serialNumber: 'LB-1',
    components: [
      { materialId: 'MAT-1', word: 'Replaced' },
      { materialId: 'MAT-2', word: 'Fixed' }
    ]
  });
  assert(replaced.ok, 'Replaced posts through the Leanbot path ' + JSON.stringify(replaced.errors || replaced));
  assert(material(fresh, 'MAT-1')['Current Usable Stock'] === 4, 'Replaced releases one usable unit');
  assert(material(fresh, 'MAT-1')['Damaged Stock'] === 1, 'Replaced keeps the old part as damaged stock');
  assert(material(fresh, 'MAT-1')['Stock Status'] === 'Low Stock', 'the part-action balance refreshes stock status');
  assert(viewIds(fresh, 'LOW_STOCK_VIEW').indexOf('MAT-1') !== -1, 'the low-stock view matches the part-action balance');
  assert(rows(fresh, 'MATERIALS_TRANSACTION_LOG').every(function (line) {
    return line['Transaction Reference'] === replaced.transactionReference;
  }), 'the part-action lines use the Leanbot transaction reference');
})();

(function minimumZeroIsOut() {
  var store = fixture();
  var found = freshRow(store, 'MAT-2');
  found.values['Minimum Stock'] = 0;
  found.values['Beginning Stock'] = 0;
  store.updateObject('MATERIALS_MASTER', found.rowNumber, found.values);
  var opened = post(store, [{ materialId: 'MAT-2', transactionType: 'Opening balances', quantity: 0.0000001, stockBucket: 'Damaged' }]);
  assert(!opened.ok, 'a tiny damaged opening still has to be a real quantity');
  var zeroMin = post(store, [{ materialId: 'MAT-1', transactionType: 'Releasing', quantity: 5 }]);
  assert(zeroMin.ok, 'release down to zero');
  var mat1 = freshRow(store, 'MAT-1');
  store.updateObject('MATERIALS_MASTER', mat1.rowNumber, { 'Minimum Stock': 0 });
  var refreshed = context.refreshMaterialsCalculated_(store, null);
  assert(refreshed.ok && material(store, 'MAT-1')['Stock Status'] === 'Out of Stock', 'zero usable is Out of Stock even when the minimum is zero');
  assert(viewIds(store, 'OUT_OF_STOCK_VIEW').indexOf('MAT-1') !== -1, 'the out-of-stock view includes zero usable');
  assert(viewIds(store, 'LOW_STOCK_VIEW').indexOf('MAT-1') === -1, 'zero usable is not also Low Stock');
})();

(function lockedSeedCatalogs() {
  assert(Array.isArray(context.DHPC_SEED_COMPONENTS) && context.DHPC_SEED_COMPONENTS.length === 27, '27 locked components in DEC-2026-12-10-001');
  assert(context.DHPC_SEED_COMPONENTS[0] === 'Arduino Nano' && context.DHPC_SEED_COMPONENTS[26] === 'Power Button', 'components preserve checking-column order');
  assert(Array.isArray(context.DHPC_SEED_OFFICE_MATERIALS) && context.DHPC_SEED_OFFICE_MATERIALS.length === 19, '19 locked office materials in DEC-2026-12-10-001');
  assert(context.DHPC_SEED_OFFICE_MATERIALS[0] === 'Masking Tape' && context.DHPC_SEED_OFFICE_MATERIALS[18] === 'Brochure DHPC 2025 version', 'office materials match DEC-2026-12-10-001');
})();

function freshRow(store, id) {
  return store.listRows('MATERIALS_MASTER').filter(function (row) {
    return row.values['Material ID'] === id;
  })[0];
}

if (failed) {
  console.error(failed + ' failed, ' + passed + ' passed');
  process.exit(1);
}
console.log(passed + ' passed');
