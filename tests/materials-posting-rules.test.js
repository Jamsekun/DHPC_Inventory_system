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

(function componentStockCreateUpdateDeactivate() {
  var store = fixture({
    COMPONENT_MASTER: [
      { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 2, 'Minimum': 1, 'Active/Inactive': 'Active' }
    ]
  });
  var created = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'create',
    componentName: 'Spare Clip',
    quantity: 4,
    minimum: 1
  });
  assert(created.ok, 'create posts ' + JSON.stringify(created.errors || created));
  var clip = rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Spare Clip'; })[0];
  assert(clip && clip['On Hand'] === 4 && clip['Active/Inactive'] === 'Active', 'create stores the opening quantity');
  var log = rows(store, 'COMPONENT_STOCK_LOG');
  assert(log.length === 1 && log[0]['Change Type'] === 'Opening' && log[0]['Line ID'] === 'CSL-0001', 'the opening line starts at CSL-0001');
  assert(log[0]['Transaction Reference'] === created.transactionReference, 'the opening line keeps the transaction reference');

  var duplicate = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'create',
    componentName: 'Arduino Nano',
    quantity: 1
  });
  assert(!duplicate.ok && rows(store, 'COMPONENT_STOCK_LOG').length === 1, 'a duplicate name writes nothing');

  var updated = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'update',
    componentName: 'Arduino Nano',
    quantity: 1,
    direction: 'decrease',
    reason: 'Count correction'
  });
  assert(updated.ok, 'update posts ' + JSON.stringify(updated.errors || updated));
  var nano = rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Arduino Nano'; })[0];
  assert(nano['On Hand'] === 1, 'a decrease lowers On Hand');
  assert(logRow(store, 'Adjustment')['Previous On Hand'] === 2 && logRow(store, 'Adjustment')['New On Hand'] === 1, 'the log keeps the old and new quantities');

  var tooFar = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'update',
    componentName: 'Arduino Nano',
    quantity: 5,
    direction: 'decrease',
    reason: 'Too many'
  });
  assert(!tooFar.ok && nano['On Hand'] === 1 && rows(store, 'COMPONENT_STOCK_LOG').length === 2, 'a change below zero writes nothing');

  var noReason = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'update',
    componentName: 'Arduino Nano',
    quantity: 1,
    direction: 'increase'
  });
  assert(!noReason.ok && rows(store, 'COMPONENT_STOCK_LOG').length === 2, 'an update without a reason writes nothing');

  var deactivated = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'deactivate',
    componentName: 'Arduino Nano'
  });
  assert(deactivated.ok, 'deactivate posts');
  assert(rows(store, 'COMPONENT_MASTER').some(function (row) {
    return row['Component Name'] === 'Arduino Nano' && row['Active/Inactive'] === 'Inactive' && row['On Hand'] === 1;
  }), 'deactivate keeps the row and the quantity');
  var blocked = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'update',
    componentName: 'Arduino Nano',
    quantity: 1,
    direction: 'increase',
    reason: 'Late count'
  });
  assert(!blocked.ok && rows(store, 'COMPONENT_STOCK_LOG').length === 3, 'an inactive component cannot change quantity');
})();

function logRow(store, changeType) {
  return rows(store, 'COMPONENT_STOCK_LOG').filter(function (row) { return row['Change Type'] === changeType; })[0];
}

(function repairDecreasesCountedComponent() {
  function stockStore(components) {
    return fixture({
      COMPONENT_MASTER: components,
      KIT_COMPONENT_CONFIG: [
        { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Component Name': 'Arduino Nano', 'Required': 'Yes' },
        { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Component Name': 'Left Servo', 'Required': 'Yes' }
      ]
    });
  }
  function registerAtSchool(store) {
    return context.commitLeanbotRegistration_(store, {
      serialNumber: 'LB-1',
      kitType: 'Standard Kit',
      version: 'V1',
      soldOrLeased: 'Sold',
      physicalLocation: 'Black Box A',
      assignedSchool: 'ICA',
      acquisitionDate: '2026-01-15',
      processedBy: 'James Balolong'
    });
  }
  function check(store) {
    return context.commitRepairCheckingBulk_(store, {
      processedBy: 'James Balolong',
      lines: [{
        serialNumber: 'LB-1',
        version: 'V1',
        outcome: 'failed',
        visitLocation: 'ICA',
        cells: [
          { component: 'Arduino Nano', word: 'Replaced' },
          { component: 'Left Servo', word: 'Missing' }
        ]
      }]
    });
  }
  var store = stockStore([
    { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 2, 'Minimum': 0, 'Active/Inactive': 'Active' },
    { 'Component Name': 'Left Servo', 'Category': 'Components', 'On Hand': '', 'Minimum': 0, 'Active/Inactive': 'Active' }
  ]);
  var registered = registerAtSchool(store);
  assert(registered.ok, 'setup leanbot ' + JSON.stringify(registered.errors || registered));
  var posted = check(store);
  assert(posted.ok, 'a counted replace posts ' + JSON.stringify(posted.errors || posted));
  assert(rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Arduino Nano'; })[0]['On Hand'] === 1, 'Replaced decreases a numeric On Hand');
  assert(rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Left Servo'; })[0]['On Hand'] === '', 'a blank On Hand stays blank');
  var release = rows(store, 'COMPONENT_STOCK_LOG');
  assert(release.length === 1 && release[0]['Change Type'] === 'Repair release' && release[0]['Quantity Change'] === -1, 'the repair writes one release line');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'the checking file still posts no materials line');

  var empty = stockStore([
    { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': '', 'Active/Inactive': 'Active' },
    { 'Component Name': 'Left Servo', 'Category': 'Components', 'On Hand': '', 'Active/Inactive': 'Active' }
  ]);
  assert(registerAtSchool(empty).ok, 'setup uncounted leanbot');
  var uncounted = check(empty);
  assert(uncounted.ok && rows(empty, 'COMPONENT_STOCK_LOG').length === 0, 'a blank On Hand does not block the repair and writes no component line');

  var dry = stockStore([
    { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 0, 'Active/Inactive': 'Active' },
    { 'Component Name': 'Left Servo', 'Category': 'Components', 'On Hand': '', 'Active/Inactive': 'Active' }
  ]);
  assert(registerAtSchool(dry).ok, 'setup zero on hand');
  var refused = check(dry);
  assert(!refused.ok && rows(dry, 'LEANBOT_REPAIR_LOG').length === 0 && rows(dry, 'COMPONENT_STOCK_LOG').length === 0, 'On Hand of zero blocks the whole repair and writes nothing');

  var retired = stockStore([
    { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 3, 'Active/Inactive': 'Inactive' },
    { 'Component Name': 'Left Servo', 'Category': 'Components', 'On Hand': '', 'Active/Inactive': 'Active' }
  ]);
  assert(registerAtSchool(retired).ok, 'setup inactive component');
  var inactive = check(retired);
  assert(!inactive.ok && rows(retired, 'LEANBOT_REPAIR_LOG').length === 0, 'an inactive component blocks the repair');
  assert(rows(retired, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Arduino Nano'; })[0]['On Hand'] === 3, 'a blocked repair leaves On Hand unchanged');
})();

(function lockedSeedCatalogs() {
  assert(Array.isArray(context.DHPC_SEED_COMPONENTS) && context.DHPC_SEED_COMPONENTS.length === 27, '27 locked components in DEC-2026-12-10-001');
  assert(context.DHPC_SEED_COMPONENTS[0] === 'Arduino Nano' && context.DHPC_SEED_COMPONENTS[26] === 'Power Button', 'components preserve checking-column order');
  assert(Array.isArray(context.DHPC_SEED_OFFICE_MATERIALS) && context.DHPC_SEED_OFFICE_MATERIALS.length === 19, '19 locked office materials in DEC-2026-12-10-001');
  assert(context.DHPC_SEED_OFFICE_MATERIALS[0] === 'Masking Tape' && context.DHPC_SEED_OFFICE_MATERIALS[18] === 'Brochure DHPC 2025 version', 'office materials match DEC-2026-12-10-001');
})();

(function materialMasterAndBatch() {
  var store = fixture();
  var created = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [{
      action: 'create',
      materialName: 'Spare Rolls',
      unitOfMeasurement: 'pieces',
      minimum: 2,
      locationId: 'Black Box A',
      openingQuantity: 6
    }]
  });
  assert(created.ok, 'create a material ' + JSON.stringify(created.errors || created));
  assert(created.materialIds.indexOf('MAT-0005') !== -1, 'the next id is MAT-0005 and does not reuse MAT-1');
  var spare = material(store, 'MAT-0005');
  assert(spare && spare['Material Name'] === 'Spare Rolls' && spare['Active/Inactive'] === 'Active', 'create stores the master row');
  assert(spare['Current Usable Stock'] === 6 && spare['Beginning Stock'] === 6, 'opening usable is the beginning balance and is not counted twice');
  assert(rows(store, 'MASTER_DATA_CHANGE_LOG').some(function (row) { return row.Field.indexOf('MAT-0005') !== -1; }), 'create is logged');

  var again = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    clientSubmissionId: 'mat-create-1',
    lines: [{ action: 'create', materialName: 'Second Tape', unitOfMeasurement: 'pieces', minimum: 1, locationId: 'Black Box A' }]
  });
  assert(again.ok && again.materialIds.indexOf('MAT-0006') !== -1, 'the following id is MAT-0006');
  var replay = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    clientSubmissionId: 'mat-create-1',
    lines: [{ action: 'create', materialName: 'Second Tape', unitOfMeasurement: 'pieces', minimum: 1, locationId: 'Black Box A' }]
  });
  assert(replay.materialIds.join() === again.materialIds.join() && rows(store, 'MATERIALS_MASTER').filter(function (row) { return row['Material Name'] === 'Second Tape'; }).length === 1, 'the same submission id does not create the row twice');

  var duplicate = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [{ action: 'create', materialName: 'Tape', unitOfMeasurement: 'pieces', locationId: 'Black Box A' }]
  });
  assert(!duplicate.ok && duplicate.errors[0].code === 'DUPLICATE_MASTER', 'an exact material name is blocked');

  var removed = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [{ action: 'delete', materialId: 'MAT-0005' }]
  });
  assert(!removed.ok && removed.errors[0].code === 'PERMANENT_DELETE_BLOCKED', 'a material is not deleted');
  assert(material(store, 'MAT-0005')['Active/Inactive'] === 'Active', 'a refused delete leaves the row');

  var edited = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [{ action: 'edit', materialId: 'MAT-0006', materialName: 'Second Tape Pack', minimum: 4, unitOfMeasurement: 'Boxes' }]
  });
  assert(edited.ok, 'edit before any stock line ' + JSON.stringify(edited.errors || edited));
  assert(material(store, 'MAT-0006')['Unit of Measurement'] === 'Boxes' && material(store, 'MAT-0006')['Material ID'] === 'MAT-0006', 'the unit can change before a stock line and the id stays');

  var stocked = context.commitMaterialsTransactions_(store, {
    processedBy: 'James Balolong',
    lines: [{ materialId: 'MAT-0006', transactionType: 'Receiving', quantity: 1 }]
  });
  assert(stocked.ok, 'a stock line posts on the new material ' + JSON.stringify(stocked.errors || stocked));
  var lockedUnit = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [{ action: 'edit', materialId: 'MAT-0006', unitOfMeasurement: 'pieces' }]
  });
  assert(!lockedUnit.ok && material(store, 'MAT-0006')['Unit of Measurement'] === 'Boxes', 'the unit stays after the first stock line');

  var deactivated = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [{ action: 'deactivate', materialId: 'MAT-0005', reason: 'No longer issued' }]
  });
  assert(deactivated.ok && material(store, 'MAT-0005')['Active/Inactive'] === 'Inactive' && material(store, 'MAT-0005')['Material Name'] === 'Spare Rolls', 'deactivate keeps the row');
  var blocked = context.commitMaterialsTransactions_(store, {
    processedBy: 'James Balolong',
    lines: [{ materialId: 'MAT-0005', transactionType: 'Receiving', quantity: 1 }]
  });
  assert(!blocked.ok && rows(store, 'MATERIALS_TRANSACTION_LOG').length === 2, 'an inactive material takes no new stock line');

  var mixed = context.commitMaterialsBatch_(store, {
    processedBy: 'James Balolong',
    lines: [
      { action: 'create', materialName: 'Fresh Boxes', unitOfMeasurement: 'Boxes', locationId: 'Black Box A', openingQuantity: 2 },
      { action: 'post stock', materialId: 'MAT-0006', transactionType: 'Releasing', quantity: 50 }
    ]
  });
  assert(!mixed.ok, 'one bad materials row rejects the file ' + JSON.stringify(mixed.errors || mixed));
  assert(!material(store, 'MAT-0007'), 'a rejected file writes no new material');
  assert(material(store, 'MAT-0006')['Current Usable Stock'] === 1, 'a rejected file leaves the earlier balance');
})();

(function componentFileIsAllOrNothing() {
  var store = fixture({
    COMPONENT_MASTER: [
      { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 5, 'Minimum': 1, 'Active/Inactive': 'Active' }
    ]
  });
  var filed = context.commitComponentStockBatch_(store, {
    processedBy: 'James Balolong',
    clientSubmissionId: 'cmp-file-1',
    lines: [
      { action: 'Create', componentName: 'Spare Clip', quantity: 4, minimum: 1 },
      { action: 'Update quantity', componentName: 'Arduino Nano', quantity: 2, direction: 'Decrease', reason: 'Count' },
      { action: 'Update quantity', componentName: 'Spare Clip', quantity: 1, direction: 'Decrease', reason: 'Used one' }
    ]
  });
  assert(filed.ok, 'component file posts ' + JSON.stringify(filed.errors || filed));
  var clip = rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Spare Clip'; })[0];
  var nano = rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Arduino Nano'; })[0];
  assert(clip && clip['On Hand'] === 3, 'a later row in the file updates the component that row created');
  assert(nano['On Hand'] === 3, 'the file decreases the existing component once');
  assert(rows(store, 'COMPONENT_STOCK_LOG').length === 3, 'each component row keeps its own log line');
  var replay = context.commitComponentStockBatch_(store, {
    processedBy: 'James Balolong',
    clientSubmissionId: 'cmp-file-1',
    lines: [
      { action: 'Create', componentName: 'Spare Clip', quantity: 4, minimum: 1 }
    ]
  });
  assert(replay.transactionReference === filed.transactionReference && rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Spare Clip'; }).length === 1, 'the same component file does not post twice');

  var refused = context.commitComponentStockBatch_(store, {
    processedBy: 'James Balolong',
    lines: [
      { action: 'Update quantity', componentName: 'Arduino Nano', quantity: 1, direction: 'Decrease', reason: 'One' },
      { action: 'Update quantity', componentName: 'Arduino Nano', quantity: 9, direction: 'Decrease', reason: 'Too many' }
    ]
  });
  assert(!refused.ok && nano['On Hand'] === 3 && rows(store, 'COMPONENT_STOCK_LOG').length === 3, 'one bad component row writes nothing');
})();

(function componentBucketsMoveTogether() {
  var store = fixture({
    COMPONENT_MASTER: [
      { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 2, 'Usable': 2, 'Damaged': 2, 'Minimum': 0, 'Active/Inactive': 'Active' }
    ]
  });
  function nano() {
    return rows(store, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Arduino Nano'; })[0];
  }
  var marked = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'damage',
    componentName: 'Arduino Nano',
    quantity: 1,
    reason: 'Found cracked in the cabinet'
  });
  assert(marked.ok && nano().Usable === 1 && nano()['On Hand'] === 1 && nano().Damaged === 3, 'mark damaged moves one from usable to damaged ' + JSON.stringify(marked.errors || marked));
  assert(rows(store, 'COMPONENT_STOCK_LOG').length === 1, 'mark damaged keeps one log line');
  var disposed = context.commitComponentStock_(store, {
    processedBy: 'James Balolong',
    mode: 'dispose',
    componentName: 'Arduino Nano',
    quantity: 1,
    reason: 'Thrown away'
  });
  assert(disposed.ok && nano().Damaged === 2 && nano().Usable === 1, 'disposal decreases damaged and leaves usable');
  var undone = context.commitComponentStockBatch_(store, {
    processedBy: 'James Balolong',
    lines: [
      { action: 'update', componentName: 'Arduino Nano', quantity: 1, direction: 'Increase', stockBucket: 'Usable', reason: 'Repair was wrong' },
      { action: 'update', componentName: 'Arduino Nano', quantity: 1, direction: 'Decrease', stockBucket: 'Damaged', reason: 'Repair was wrong' }
    ]
  });
  assert(undone.ok && nano().Usable === 2 && nano().Damaged === 1, 'two bucket corrections post together ' + JSON.stringify(undone.errors || undone));
  var before = rows(store, 'COMPONENT_STOCK_LOG').length;
  var refused = context.commitComponentStockBatch_(store, {
    processedBy: 'James Balolong',
    lines: [
      { action: 'update', componentName: 'Arduino Nano', quantity: 9, direction: 'Decrease', stockBucket: 'Usable', reason: 'Too many' },
      { action: 'update', componentName: 'Arduino Nano', quantity: 1, direction: 'Decrease', stockBucket: 'Damaged', reason: 'Too many' }
    ]
  });
  assert(!refused.ok && nano().Usable === 2 && nano().Damaged === 1 && rows(store, 'COMPONENT_STOCK_LOG').length === before, 'a failed bucket line writes neither correction');
  var bare = fixture({
    COMPONENT_MASTER: [
      { 'Component Name': 'Arduino Nano', 'Category': 'Components', 'On Hand': 2, 'Minimum': 0, 'Active/Inactive': 'Active' }
    ]
  });
  var blocked = context.commitComponentStock_(bare, {
    processedBy: 'James Balolong',
    mode: 'damage',
    componentName: 'Arduino Nano',
    quantity: 1,
    reason: 'No opening yet'
  });
  var bareNano = rows(bare, 'COMPONENT_MASTER').filter(function (row) { return row['Component Name'] === 'Arduino Nano'; })[0];
  assert(!blocked.ok && bareNano['On Hand'] === 2, 'mark damaged waits for an opening usable quantity');
})();

(function historicalMigrationStaysInBeginning() {
  var balances = context.foldMaterialBalances_([
    { 'Material ID': 'MAT-0009', 'Beginning Stock': 8, 'Minimum Stock': 0 }
  ], [
    { 'Material ID': 'MAT-0009', 'Transaction Type': 'Releasing', 'Stock Bucket': 'Usable', 'Quantity': 1, 'Processed By': 'Historical migration' },
    { 'Material ID': 'MAT-0009', 'Transaction Type': 'Releasing', 'Stock Bucket': 'Usable', 'Quantity': 1, 'Processed By': 'James Balolong' }
  ], null);
  assert(balances['MAT-0009'].usable === 7, 'a historical migration release stays inside Beginning Stock and a later release still counts');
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
