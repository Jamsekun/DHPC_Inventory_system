/**
 * Node tests for Leanbot posting. No spreadsheet and no Apps Script services.
 * Run from the repo root: node tests/leanbot-posting-rules.test.js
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
['SheetStructure.gs', 'LeanbotPostingRules.gs', 'LeanbotPosting.gs'].forEach(function (file) {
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

function setMaster(store, serial, patch) {
  var found = store.listRows('LEANBOT_MASTER').filter(function (row) {
    return row.values['Serial Number'] === serial;
  })[0];
  var values = {};
  Object.keys(found.values).forEach(function (key) { values[key] = found.values[key]; });
  Object.keys(patch).forEach(function (key) { values[key] = patch[key]; });
  store.updateObject('LEANBOT_MASTER', found.rowNumber, values);
}

function fixture(extra) {
  var seed = {
    USER_MASTER: [
      { 'User ID': 'USR-0001', 'Display Name': 'James Balolong', 'Active/Inactive': 'Active' },
      { 'User ID': 'USR-0004', 'Display Name': 'Hillard Genovia', 'Active/Inactive': 'Inactive' }
    ],
    LOCATION_MASTER: [
      { 'Location Name': 'Black Box A' },
      { 'Location Name': 'Black Box B' },
      { 'Location Name': 'Brown Box A' },
      { 'Location Name': 'James room' },
      { 'Location Name': 'ICA' },
      { 'Location Name': 'MC' }
    ],
    PARTNER_MASTER: [
      { 'Partner Name': 'ICA', 'Partner Kind': 'School' },
      { 'Partner Name': 'MC', 'Partner Kind': 'School' },
      { 'Partner Name': 'OITC (OPTIMUS)', 'Partner Kind': 'Business Partner' }
    ],
    KIT_TYPE_MASTER: [
      { 'Kit Type': 'Standard Kit', 'Active/Inactive': 'Active' },
      { 'Kit Type': 'Old Kit', 'Active/Inactive': 'Inactive' }
    ],
    VERSION_MASTER: [
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Active/Inactive': 'Active' },
      { 'Kit Type': 'Standard Kit', 'Version': 'V2', 'Active/Inactive': 'Inactive' },
      { 'Kit Type': 'Old Kit', 'Version': 'V1', 'Active/Inactive': 'Active' }
    ],
    KIT_COMPONENT_CONFIG: [
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Material ID': 'MAT-1', 'Required': 'Yes' },
      { 'Kit Type': 'Standard Kit', 'Version': 'V1', 'Material ID': 'MAT-2', 'Required': 'Yes' }
    ],
    MATERIALS_MASTER: [
      { 'Material ID': 'MAT-1', 'Material Name': 'Brain', 'Beginning Stock': 5 },
      { 'Material ID': 'MAT-2', 'Material Name': 'Motor', 'Beginning Stock': 0 }
    ]
  };
  Object.keys(extra || {}).forEach(function (name) { seed[name] = extra[name]; });
  return context.createLeanbotMemoryStore_(seed, new Date('2026-12-09T08:00:00.000Z'));
}

function register(store, overrides) {
  var request = {
    serialNumber: '00123',
    kitType: 'Standard Kit',
    version: 'V1',
    soldOrLeased: 'Sold',
    physicalLocation: 'Black Box A',
    acquisitionDate: '2026-01-15',
    processedBy: 'James Balolong'
  };
  Object.keys(overrides || {}).forEach(function (key) { request[key] = overrides[key]; });
  return context.commitLeanbotRegistration_(store, request);
}

function putMaster(store, overrides) {
  var result = register(store, overrides);
  assert(result.ok, 'setup registration ' + JSON.stringify(result.errors || result));
  return result;
}

assert(
  JSON.stringify(context.LEANBOT_MOVEMENT_TYPES) === JSON.stringify(context.DHPC_FIXED_VALUES.movementType),
  'movement types match the catalog'
);

(function standingMatrix() {
  var schoolRepair = context.deriveLeanbotStanding_({
    assignedSchool: 'ICA', atDhpcPlace: true, overallCondition: 'Defective', repairOpen: true
  });
  assert(schoolRepair.deployability === 'Already Deployed' && schoolRepair.currentStatus === 'Under Repair', 'school repair stays Already Deployed and Under Repair');

  var noSchoolBad = context.deriveLeanbotStanding_({
    assignedSchool: '', atDhpcPlace: true, overallCondition: 'Defective', repairOpen: true
  });
  assert(noSchoolBad.deployability === 'Not Deployable' && noSchoolBad.currentStatus === 'In Storage', 'defective kit with no school is In Storage, not Under Repair');

  var ready = context.deriveLeanbotStanding_({
    assignedSchool: '', atDhpcPlace: true, overallCondition: 'Functional', repairOpen: false
  });
  assert(ready.deployability === 'Deployable' && ready.currentStatus === 'In Storage', 'functional kit at a DHPC place is Deployable');

  var retired = context.deriveLeanbotStanding_({
    assignedSchool: '', atDhpcPlace: false, overallCondition: 'Functional', retired: true
  });
  assert(retired.deployability === 'Not Deployable' && retired.currentStatus === 'Retired', 'retirement is Not Deployable');
})();

(function registrationRules() {
  var store = fixture();
  var inferred = register(store, { soldOrLeased: '', assignedSchool: 'ICA', assignedBusinessPartner: 'OITC (OPTIMUS)' });
  assert(!inferred.ok && /Sold or Leased/.test(inferred.errors[0].message), 'Sold or Leased is not inferred');
  assert(rows(store, 'LEANBOT_MASTER').length === 0, 'failed registration writes no master');

  var inactive = register(store, { version: 'V2' });
  assert(!inactive.ok && inactive.errors[0].code === 'INACTIVE_KIT', 'inactive version blocks registration');

  var created = register(store, { assignedBusinessPartner: 'OITC (OPTIMUS)' });
  assert(created.ok && created.processedBy === 'James Balolong' && created.userId === 'USR-0001', 'registration records the selected display name');
  assert(created.submittedAt === '2026-12-09T08:00:00.000Z', 'registration records the submission timestamp');
  var row = master(store, '00123');
  assert(row['Serial Number'] === '00123', 'serial stays text');
  assert(row['Sold or Leased'] === 'Sold', 'Sold is stored on the kit');
  assert(row['Assigned Business Partner ID'] === 'OITC (OPTIMUS)', 'partner is stored from the request');
  assert(row['Overall Condition'] === 'Incomplete', 'no inspection leaves the condition Incomplete');
  assert(row['Current Status'] === 'In Storage' && row['Deployability'] === 'Not Deployable', 'uninspected kit at DHPC is not deployable');
  assert(!Object.prototype.hasOwnProperty.call(row, 'Custodian'), 'registration does not write a custodian');
  var duplicate = register(store, {});
  assert(!duplicate.ok && duplicate.errors[0].code === 'DUPLICATE_SERIAL', 'duplicate serial is blocked');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === 0, 'registration does not invent a movement');
  assert(rows(store, 'AUDIT_LOG').some(function (audit) { return audit['Action'] === 'Register Leanbot'; }), 'registration writes an audit fact');
})();

(function movements() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-1', assignedSchool: 'ICA', assignedBusinessPartner: 'OITC (OPTIMUS)', physicalLocation: 'ICA' });
  setMaster(store, 'LB-1', {
    'Overall Condition': 'Defective',
    'Current Status': 'Deployed',
    'Deployability': 'Already Deployed'
  });

  var classes = context.commitLeanbotMovements_(store, {
    movementType: 'Delivery to schools/business partners',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', newPhysicalLocation: 'MC', newAssignedSchool: 'MC' }]
  });
  assert(!classes.ok && classes.errors[0].code === 'DEFECTIVE_IN_CLASSES', 'defective delivery into classes is rejected');
  assert(master(store, 'LB-1')['Assigned School ID'] === 'ICA', 'rejected delivery does not change the school');

  var repairMove = context.commitLeanbotMovements_(store, {
    movementType: 'Repair/maintenance',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', newPhysicalLocation: 'ICA' }]
  });
  assert(repairMove.ok, 'repair move to the assigned school is allowed');
  assert(master(store, 'LB-1')['Current Status'] === 'Under Repair', 'repair move stays Under Repair');
  assert(master(store, 'LB-1')['Assigned School ID'] === 'ICA', 'repair move keeps the school');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === 1 && rows(store, 'LEANBOT_MOVEMENT_LOG').length === 1, 'repair movement and repair log both stay');

  var pull = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', newPhysicalLocation: 'Black Box A' }]
  });
  assert(pull.ok, 'pull-out posts');
  var pulled = master(store, 'LB-1');
  assert(pulled['Current Physical Location ID'] === 'Black Box A', 'pull-out changes the location');
  assert(pulled['Assigned School ID'] === 'ICA' && pulled['Assigned Business Partner ID'] === 'OITC (OPTIMUS)', 'pull-out leaves the school and the partner');
  assert(pulled['Current Status'] === 'Under Repair', 'pull-out does not close the repair');

  putMaster(store, { serialNumber: 'LB-2', physicalLocation: 'Black Box A', assignedBusinessPartner: 'OITC (OPTIMUS)' });
  var transfer = context.commitLeanbotMovements_(store, {
    movementType: 'Transfer between schools, offices, or storage locations',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-2', newAssignedSchool: 'ICA', newPhysicalLocation: 'ICA', newAssignedBusinessPartner: 'DHPC' }]
  });
  assert(!transfer.ok, 'transfer cannot change the business partner');

  var moved = context.commitLeanbotMovements_(store, {
    movementType: 'Transfer between schools, offices, or storage locations',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-2', newAssignedSchool: 'ICA', newPhysicalLocation: 'ICA' }]
  });
  assert(moved.ok, 'transfer can change the school');
  assert(master(store, 'LB-2')['Assigned School ID'] === 'ICA', 'transfer updates the school');
  assert(master(store, 'LB-2')['Assigned Business Partner ID'] === 'OITC (OPTIMUS)', 'transfer leaves the partner');

  var ended = context.commitLeanbotMovements_(store, {
    movementType: 'Transfer between schools, offices, or storage locations',
    endBusinessPartner: true,
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-2', newPhysicalLocation: 'Brown Box A' }]
  });
  assert(ended.ok, 'explicit end of the business partner posts');
  var endedRow = master(store, 'LB-2');
  assert(endedRow['Assigned School ID'] === '' && endedRow['Assigned Business Partner ID'] === '', 'end of partner clears the school and the partner');
  assert(endedRow['Current Physical Location ID'] === 'Brown Box A', 'end of partner sets a DHPC place');

  putMaster(store, { serialNumber: 'LB-3', physicalLocation: 'James room', assignedSchool: 'MC' });
  var retired = context.commitLeanbotMovements_(store, {
    movementType: 'Retirement/disposal',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-3' }]
  });
  assert(retired.ok, 'retirement posts');
  var retiredRow = master(store, 'LB-3');
  assert(retiredRow['Current Status'] === 'Retired' && retiredRow['Deployability'] === 'Not Deployable', 'retirement sets Not Deployable');
  assert(retiredRow['Assigned School ID'] === '' && retiredRow['Current Physical Location ID'] === 'James room', 'retirement clears the school and leaves the location');
})();

(function deliverySoldOrLeased() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-NA', soldOrLeased: 'N/A', physicalLocation: 'Black Box A' });
  var missing = context.commitLeanbotMovements_(store, {
    movementType: 'Delivery to schools/business partners',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-NA', newPhysicalLocation: 'MC', newAssignedSchool: 'MC' }]
  });
  assert(!missing.ok, 'an N/A kit cannot leave a DHPC place without Sold or Leased');
  assert(master(store, 'LB-NA')['Sold or Leased'] === 'N/A', 'a rejected delivery leaves N/A');

  var leased = context.commitLeanbotMovements_(store, {
    movementType: 'Delivery to schools/business partners',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-NA', newPhysicalLocation: 'MC', newAssignedSchool: 'MC', soldOrLeased: 'Leased' }]
  });
  assert(leased.ok, 'delivery can set an N/A kit to Leased');
  assert(master(store, 'LB-NA')['Sold or Leased'] === 'Leased', 'the master stores Leased');
  var outLog = rows(store, 'LEANBOT_MOVEMENT_LOG').filter(function (row) { return row['Serial Number'] === 'LB-NA'; }).pop();
  assert(outLog && outLog['Sold or Leased'] === 'Leased', 'the delivery line stores Leased');

  var back = context.commitLeanbotMovements_(store, {
    movementType: 'Delivery to schools/business partners',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-NA', newPhysicalLocation: 'Black Box A', soldOrLeased: 'N/A' }]
  });
  assert(back.ok, 'a delivery back to a DHPC place can set N/A without a school');
  var returned = master(store, 'LB-NA');
  assert(returned['Sold or Leased'] === 'N/A', 'the office delivery stores N/A');
  assert(returned['Current Physical Location ID'] === 'Black Box A', 'the office delivery sets the DHPC place');
  assert(returned['Assigned School ID'] === 'MC', 'the office delivery leaves the school when none is named');
  var backLog = rows(store, 'LEANBOT_MOVEMENT_LOG').filter(function (row) { return row['Serial Number'] === 'LB-NA'; }).pop();
  assert(backLog && backLog['Sold or Leased'] === 'N/A', 'the office delivery line stores N/A');

  var other = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-NA', newPhysicalLocation: 'Brown Box A', soldOrLeased: 'Sold' }]
  });
  assert(!other.ok, 'a pull-out cannot change Sold or Leased');
})();

(function bulkAndUnknown() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-A', physicalLocation: 'Black Box A' });
  putMaster(store, { serialNumber: 'LB-B', physicalLocation: 'Black Box B' });
  var posted = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    clientSubmissionId: 'bulk-1',
    lines: [
      { serialNumber: 'LB-A', newPhysicalLocation: 'Brown Box A' },
      { serialNumber: 'LB-B', newPhysicalLocation: 'James room' }
    ]
  });
  assert(posted.ok, 'bulk movement posts');
  var log = rows(store, 'LEANBOT_MOVEMENT_LOG');
  assert(log.length === 2 && log[0]['Transaction ID / Transaction Reference'] === log[1]['Transaction ID / Transaction Reference'], 'bulk lines share one reference');
  var replay = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    clientSubmissionId: 'bulk-1',
    lines: [{ serialNumber: 'LB-A', newPhysicalLocation: 'Black Box A' }]
  });
  assert(replay.transactionReference === posted.transactionReference && rows(store, 'LEANBOT_MOVEMENT_LOG').length === 2, 'the same submission id does not post twice');

  var before = rows(store, 'LEANBOT_MOVEMENT_LOG').length;
  var mixed = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    sourceWorkbook: 'ICA.xlsx',
    sourceSheet: '1st Check',
    sourceRow: '12',
    lines: [
      { serialNumber: 'LB-A', newPhysicalLocation: 'Black Box A' },
      { serialNumber: 'MISSING-9', newPhysicalLocation: 'Black Box A' }
    ]
  });
  assert(!mixed.ok && mixed.pendingSerials[0] === 'MISSING-9', 'unknown serial is flagged');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === before, 'a failed batch writes no movement');
  assert(!master(store, 'MISSING-9'), 'unknown serial does not create a master row');
  var pending = rows(store, 'PENDING_SERIAL_REVIEW')[0];
  assert(pending['Source Workbook'] === 'ICA.xlsx' && pending['Source Sheet'] === '1st Check' && String(pending['Source Row']) === '12', 'pending review keeps the source workbook, sheet, and row');
  assert(master(store, 'LB-A')['Current Physical Location ID'] === 'Brown Box A', 'the valid serial in a failed batch is unchanged');
})();

(function repairs() {
  var store = fixture();
  putMaster(store, {
    serialNumber: 'SOLD-1',
    soldOrLeased: 'Sold',
    assignedSchool: 'ICA',
    assignedBusinessPartner: 'OITC (OPTIMUS)',
    physicalLocation: 'Black Box A'
  });
  setMaster(store, 'SOLD-1', {
    'Overall Condition': 'Defective',
    'Current Status': 'Under Repair',
    'Deployability': 'Already Deployed',
    'Repair Status': 'Under Repair'
  });

  var failed = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'SOLD-1', outcome: 'failed', visitLocation: 'Black Box A' }]
  });
  assert(failed.ok, 'failed office visit posts');
  var failedRow = master(store, 'SOLD-1');
  assert(failedRow['Current Status'] === 'Under Repair' && failedRow['Overall Condition'] === 'Defective', 'failed visit stays Under Repair and Defective');
  assert(failedRow['Current Physical Location ID'] === 'Black Box A', 'failed office visit leaves the kit at the DHPC place');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').pop()['Transaction Type'] === 'Repair/maintenance', 'a failed visit is not the stop-trying movement');

  var office = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'SOLD-1', outcome: 'succeeded', visitLocation: 'Black Box A' }]
  });
  assert(office.ok, 'successful office repair posts');
  var officeRow = master(store, 'SOLD-1');
  assert(officeRow['Current Physical Location ID'] === 'ICA', 'office repair returns the kit to the assigned school');
  assert(officeRow['Assigned School ID'] === 'ICA' && officeRow['Assigned Business Partner ID'] === 'OITC (OPTIMUS)', 'office repair leaves the school and the partner');
  assert(officeRow['Current Status'] === 'Deployed' && officeRow['Overall Condition'] === 'Functional' && officeRow['Deployability'] === 'Already Deployed', 'office repair sets Deployed and Functional');
  var officeLog = rows(store, 'LEANBOT_MOVEMENT_LOG').pop();
  assert(officeLog['Previous Physical Location'] === 'Black Box A' && officeLog['New Physical Location'] === 'ICA', 'the log records the previous location and the new location');

  setMaster(store, 'SOLD-1', {
    'Overall Condition': 'Defective',
    'Current Status': 'Under Repair',
    'Repair Status': 'Under Repair'
  });
  var stopped = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'SOLD-1', outcome: 'stopTrying' }]
  });
  assert(stopped.ok, 'stop trying posts for a Sold kit');
  var stoppedRow = master(store, 'SOLD-1');
  assert(stoppedRow['Current Status'] === 'Deployed' && stoppedRow['Overall Condition'] === 'Defective' && stoppedRow['Deployability'] === 'Already Deployed', 'stop trying sets Deployed and leaves Defective');
  assert(stoppedRow['Current Physical Location ID'] === 'ICA' && stoppedRow['Assigned School ID'] === 'ICA', 'stop trying leaves the school and the location');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').pop()['Transaction Type'] === 'Repair will not be attempted again', 'the movement type is the Sold stop');

  putMaster(store, {
    serialNumber: 'LEASE-1',
    soldOrLeased: 'Leased',
    assignedSchool: 'MC',
    assignedBusinessPartner: 'OITC (OPTIMUS)',
    physicalLocation: 'MC'
  });
  setMaster(store, 'LEASE-1', {
    'Overall Condition': 'Defective',
    'Current Status': 'Under Repair',
    'Deployability': 'Already Deployed',
    'Repair Status': 'Under Repair'
  });
  var wrongStop = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LEASE-1', outcome: 'stopTrying' }]
  });
  assert(!wrongStop.ok, 'stop trying is rejected for a Leased kit');
  var taken = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LEASE-1', outcome: 'leasedTakeOut', visitLocation: 'MC', storageLocation: 'Black Box B' }]
  });
  assert(taken.ok, 'leased take-out posts');
  var takenRow = master(store, 'LEASE-1');
  assert(takenRow['Assigned School ID'] === '' && takenRow['Current Physical Location ID'] === 'Black Box B', 'take-out clears the school and sets a DHPC place');
  assert(takenRow['Deployability'] === 'Not Deployable' && takenRow['Current Status'] === 'In Storage' && takenRow['Overall Condition'] === 'Defective', 'taken-out leased kit is Not Deployable and In Storage');
  assert(rows(store, 'LEANBOT_MASTER').filter(function (row) { return row['Serial Number'] !== 'SOLD-1' && row['Serial Number'] !== 'LEASE-1'; }).length === 0, 'take-out does not create the replacement serial');

  putMaster(store, { serialNumber: 'BARE-1', physicalLocation: 'Black Box A' });
  setMaster(store, 'BARE-1', { 'Overall Condition': 'Defective' });
  var failedBare = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'BARE-1', outcome: 'failed', visitLocation: 'Black Box A' }]
  });
  assert(failedBare.ok, 'failed visit with no school posts');
  var bareRow = master(store, 'BARE-1');
  assert(bareRow['Current Status'] === 'In Storage' && bareRow['Deployability'] === 'Not Deployable', 'defective kit with no school is not Under Repair');
  assert(bareRow['Current Physical Location ID'] === 'Black Box A', 'the kit stays at the DHPC place');

  var fixedBare = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'BARE-1', outcome: 'succeeded', visitLocation: 'Black Box A' }]
  });
  assert(fixedBare.ok && master(store, 'BARE-1')['Deployability'] === 'Deployable' && master(store, 'BARE-1')['Current Status'] === 'In Storage', 'a functional kit at DHPC with no school is Deployable');
})();

(function inspectionsAndStock() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-1', assignedSchool: 'ICA', physicalLocation: 'ICA' });
  setMaster(store, 'LB-1', {
    'Overall Condition': 'Functional',
    'Latest Inspection ID': 'INS-0009',
    'Current Status': 'Deployed',
    'Deployability': 'Already Deployed'
  });

  var unmapped = context.commitLeanbotInspection_(store, {
    processedBy: 'James Balolong',
    serialNumber: 'LB-1',
    components: [{ materialId: 'MAT-1', word: 'Fixed/Replaced' }]
  });
  assert(!unmapped.ok, 'Fixed/Replaced does not post');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'Fixed/Replaced does not change stock');

  var incomplete = context.commitLeanbotInspection_(store, {
    processedBy: 'James Balolong',
    serialNumber: 'LB-1',
    components: [
      { materialId: 'MAT-1', word: 'Working' },
      { materialId: 'MAT-2', word: 'Present' }
    ]
  });
  assert(!incomplete.ok && incomplete.errors[0].code === 'INSPECTION_INCOMPLETE', 'an untested required part cannot be finalized');

  var draft = context.commitLeanbotInspection_(store, {
    processedBy: 'James Balolong',
    serialNumber: 'LB-1',
    draft: true,
    components: [
      { materialId: 'MAT-1', word: 'Replaced' },
      { materialId: 'MAT-2', presence: 'Present', functionality: 'Not Tested', action: 'None' }
    ]
  });
  assert(draft.ok, 'draft inspection posts');
  assert(master(store, 'LB-1')['Overall Condition'] === 'Functional', 'draft does not overwrite the completed condition');
  assert(master(store, 'LB-1')['Latest Inspection ID'] === 'INS-0009', 'draft does not overwrite the latest inspection id');
  assert(rows(store, 'LEANBOT_INSPECTION_LOG').pop()['Completion'] === 'Draft', 'the draft row is marked Draft');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'a draft does not post stock');

  var finalized = context.commitLeanbotInspection_(store, {
    processedBy: 'James Balolong',
    serialNumber: 'LB-1',
    components: [
      { materialId: 'MAT-1', word: 'Replaced', disposed: true },
      { materialId: 'MAT-2', word: 'Fixed' }
    ]
  });
  assert(finalized.ok, 'final inspection posts');
  var stock = rows(store, 'MATERIALS_TRANSACTION_LOG');
  assert(stock.length === 3, 'Replaced posts the usable release, the damaged line, and disposal; Fixed posts none');
  assert(stock.every(function (line) { return line['Transaction Reference'] === finalized.transactionReference && line['Material ID'] === 'MAT-1'; }), 'stock lines use the inspection reference and the component Material ID');
  assert(stock[0]['Transaction Type'] === 'Releasing' && stock[0]['Stock Bucket'] === 'Usable', 'Replaced releases usable stock');
  assert(stock[1]['Transaction Type'] === 'Recording newly damaged stock' && stock[1]['Stock Bucket'] === 'Damaged', 'Replaced keeps the old part as damaged stock');
  assert(stock[2]['Transaction Type'] === 'Damaged stock disposal', 'Disposed decreases damaged stock on the same post');
  var component = rows(store, 'INSPECTION_COMPONENT_DETAILS').filter(function (line) {
    return line['Transaction ID / Transaction Reference'] === finalized.transactionReference;
  })[0];
  assert(component && component['Serial Number'] === 'LB-1' && !component['Material ID'], 'the inspection stores one wide component row and leaves stock on the materials log');
  assert(!component['Component Line ID'] && !component['Link ID'], 'no extra linking key is written');
  assert(master(store, 'LB-1')['Overall Condition'] === 'Functional', 'final inspection updates the official condition');
  assert(master(store, 'LB-1')['Latest Inspection ID'] !== 'INS-0009', 'final inspection updates the latest id');
  assert(rows(store, 'LEANBOT_INSPECTION_LOG').length === 2, 'the draft row remains');

  var added = context.commitLeanbotInspection_(store, {
    processedBy: 'James Balolong',
    serialNumber: 'LB-1',
    components: [
      { materialId: 'MAT-1', word: 'Working' },
      { materialId: 'MAT-2', word: 'Added' }
    ]
  });
  assert(!added.ok && added.errors[0].code === 'NEGATIVE_STOCK', 'Added cannot take usable stock below zero');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 3, 'a blocked stock post writes nothing');
})();

(function schoolRepairAndBorrow() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-1', assignedSchool: 'ICA', physicalLocation: 'ICA', assignedBusinessPartner: 'OITC (OPTIMUS)' });
  setMaster(store, 'LB-1', {
    'Overall Condition': 'Defective',
    'Current Status': 'Under Repair',
    'Deployability': 'Already Deployed',
    'Repair Status': 'Under Repair'
  });
  var schoolFix = context.commitLeanbotRepair_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', outcome: 'succeeded', visitLocation: 'ICA' }]
  });
  assert(schoolFix.ok, 'school repair posts');
  var fixed = master(store, 'LB-1');
  assert(fixed['Current Physical Location ID'] === 'ICA' && fixed['Assigned School ID'] === 'ICA' && fixed['Assigned Business Partner ID'] === 'OITC (OPTIMUS)', 'school repair leaves location, school, and partner');
  assert(fixed['Current Status'] === 'Deployed' && fixed['Overall Condition'] === 'Functional', 'school repair sets Deployed and Functional');

  putMaster(store, { serialNumber: 'LB-9', physicalLocation: 'Black Box A' });
  setMaster(store, 'LB-9', {
    'Overall Condition': 'Functional',
    'Deployability': 'Deployable',
    'Current Status': 'In Storage'
  });
  var borrowed = context.commitLeanbotMovements_(store, {
    movementType: 'Borrowing for events, demonstrations or temporary use',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-9', newPhysicalLocation: 'ICA' }]
  });
  assert(borrowed.ok && master(store, 'LB-9')['Current Status'] === 'Borrowed' && master(store, 'LB-9')['Assigned School ID'] === '', 'borrowing leaves the school empty');
  var returned = context.commitLeanbotMovements_(store, {
    movementType: 'Returning borrowed Leanbots',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-9', newPhysicalLocation: 'James room' }]
  });
  assert(returned.ok && master(store, 'LB-9')['Current Status'] === 'In Storage' && master(store, 'LB-9')['Current Physical Location ID'] === 'James room', 'return records the kit back at a DHPC place');

  putMaster(store, { serialNumber: 'LB-OFF', physicalLocation: 'ICA' });
  setMaster(store, 'LB-OFF', {
    'Overall Condition': 'Functional',
    'Deployability': 'Not Deployable',
    'Current Status': 'In Storage'
  });
  var offSite = context.commitLeanbotMovements_(store, {
    movementType: 'Borrowing for events, demonstrations or temporary use',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-OFF', newPhysicalLocation: 'Black Box A' }]
  });
  assert(!offSite.ok && /DHPC storage place/.test(offSite.errors[0].message), 'borrowing starts from a DHPC place');
  assert(master(store, 'LB-OFF')['Current Physical Location ID'] === 'ICA' && rows(store, 'LEANBOT_MOVEMENT_LOG').every(function (line) {
    return line['Serial Number'] !== 'LB-OFF';
  }), 'a rejected borrow writes nothing');
})();

(function idsAndLock() {
  var store = fixture({
    LEANBOT_MOVEMENT_LOG: [{ 'Transaction ID / Transaction Reference': 'TXN-0004', 'Serial Number': 'OLD' }]
  });
  putMaster(store, { serialNumber: 'LB-1', physicalLocation: 'Black Box A' });
  var posted = context.commitLeanbotMovements_(store, {
    movementType: 'Receiving new Leanbots',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', newPhysicalLocation: 'Black Box B' }]
  });
  assert(posted.transactionReference === 'TXN-0006', 'the next reference follows registration TXN-0005 and the seeded TXN-0004');

  var inactiveUser = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'Hillard Genovia',
    lines: [{ serialNumber: 'LB-1', newPhysicalLocation: 'Brown Box A' }]
  });
  assert(!inactiveUser.ok && rows(store, 'PENDING_SERIAL_REVIEW').length === 0, 'an inactive name does not post');

  var locked = context.runUnderLeanbotLock_(function () {
    return { ok: true };
  }, {
    tryLock: function () { return { ok: false, release: function () {} }; },
    store: store
  });
  assert(!locked.ok && locked.errors[0].code === 'LOCK_TIMEOUT', 'a missed lock posts nothing');

  var released = false;
  var held = context.runUnderLeanbotLock_(function (memory) {
    return context.commitLeanbotRegistration_(memory, {
      serialNumber: 'LB-LOCK',
      kitType: 'Standard Kit',
      version: 'V1',
      soldOrLeased: 'Leased',
      physicalLocation: 'Black Box A',
      acquisitionDate: '2026-01-15',
      processedBy: 'James Balolong'
    });
  }, {
    tryLock: function () { return { ok: true, release: function () { released = true; } }; },
    store: fixture()
  });
  assert(held.ok && released, 'a held lock runs the post and then releases');
  assert(held.serials[0] === 'LB-LOCK', 'lock path registration returns the serial');
})();

(function existingInactiveVersionCanMove() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-OLD', version: 'V1', physicalLocation: 'Black Box A' });
  setMaster(store, 'LB-OLD', {
    'Version': 'V2',
    'Version ID': 'V2',
    'Overall Condition': 'Functional',
    'Deployability': 'Deployable',
    'Current Status': 'In Storage'
  });
  var moved = context.commitLeanbotMovements_(store, {
    movementType: 'Pull-out',
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-OLD', newPhysicalLocation: 'James room' }]
  });
  assert(moved.ok, 'a kit on an inactive version can still move');
})();

(function officeStockRegistration() {
  var store = fixture();
  var office = register(store, {
    serialNumber: 'OFF-1',
    soldOrLeased: 'N/A',
    assignedSchool: '',
    physicalLocation: 'Black Box A'
  });
  assert(office.ok, 'N/A registration is accepted ' + JSON.stringify(office.errors || office));
  assert(master(store, 'OFF-1')['Sold or Leased'] === 'N/A', 'N/A is stored for stock that is not sold or leased');
  var other = register(store, { serialNumber: 'OFF-2', soldOrLeased: 'Owned' });
  assert(!other.ok && /N\/A/.test(other.errors[0].message), 'a value other than Sold, Leased, or N/A is rejected');
  assert(!master(store, 'OFF-2'), 'rejected registration writes no master');
})();

(function repairCheckingBulk() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-1', physicalLocation: 'Black Box A', remarks: 'Earlier sample note' });
  putMaster(store, { serialNumber: 'LB-2', physicalLocation: 'ICA', assignedSchool: 'ICA' });
  var good = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [
      {
        serialNumber: 'LB-1',
        version: 'V2',
        outcome: 'failed',
        visitLocation: 'Black Box A',
        remarks: 'Sample note: cable reseated',
        cells: [{ component: 'Arduino Nano', word: 'Working' }]
      },
      {
        serialNumber: 'LB-2',
        version: 'V3',
        outcome: 'failed',
        visitLocation: 'ICA',
        cells: [{ component: 'RGB LEDs', word: 'Added' }, { component: 'Left Servo', word: 'Missing' }]
      }
    ]
  });
  assert(good.ok && good.updated.length === 2, 'bulk checking updates both known serials ' + JSON.stringify(good.errors || good));
  assert(master(store, 'LB-1')['Version'] === 'V1', 'the file version is not written onto the master');
  assert(master(store, 'LB-2')['Version'] === 'V1', 'version is not detected or copied from the file');
  assert(!/Arduino Nano/.test(master(store, 'LB-1')['Remarks']), 'the part list is not stored in master remarks');
  assert(/Earlier sample note/.test(master(store, 'LB-1')['Remarks']), 'the earlier remark stays');
  assert(/Sample note: cable reseated/.test(master(store, 'LB-1')['Remarks']), 'the human note is appended');
  assert(!/Arduino Nano|Left Servo|RGB LEDs/.test(master(store, 'LB-2')['Remarks'] || ''), 'a check with no human note does not write a part list onto the master');
  assert(master(store, 'LB-1')['Current Physical Location ID'] === 'Black Box A', 'checking upload does not move the kit');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === 2, 'one repair log row per serial');
  var lb1Repair = rows(store, 'LEANBOT_REPAIR_LOG').filter(function (row) { return row['Serial Number'] === 'LB-1'; })[0];
  assert(!/Arduino Nano/.test(lb1Repair['Remarks']), 'repair remarks keep the human note, not the part list');
  assert(/cable reseated/.test(lb1Repair['Remarks']), 'the repair log keeps the human note');
  assert(lb1Repair['Visit Location'] === 'Black Box A' && lb1Repair.Outcome === 'failed', 'the repair log stores the visit and the outcome');
  var details = rows(store, 'INSPECTION_COMPONENT_DETAILS');
  assert(details.length === 2, 'one wide component row per serial');
  var nano = details.filter(function (row) { return row['Serial Number'] === 'LB-1'; })[0];
  assert(nano && nano['Arduino Nano'] === 'Working' && !nano['Material ID'], 'Working is stored in the part column');
  var added = details.filter(function (row) { return row['Serial Number'] === 'LB-2'; })[0];
  assert(added && added['RGB LEDs'] === 'Added' && added['Left Servo'] === 'Missing', 'each part word is on the same row');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'a checking file has no Material ID, so stock is unchanged');
  assert(good.updated[1].status === 'In progress', 'a missing part stays in progress');
  assert(master(store, 'LB-1')['Repair Status'] === 'In progress', 'a failed check with no school stores In progress');
  assert(!master(store, 'LB-1')['Latest Inspection ID'], 'an incomplete check does not stamp the latest inspection id');
  var draft = rows(store, 'LEANBOT_INSPECTION_LOG').filter(function (row) { return row['Serial Number'] === 'LB-1'; })[0];
  assert(draft && draft.Completion === 'Draft', 'an incomplete check is a draft inspection');
  assert(master(store, 'LB-2')['Repair Status'] === 'Under Repair', 'a failed check at a school stores Under Repair');
  assert(master(store, 'LB-2')['Latest Inspection ID'], 'a defective check stamps the latest inspection id');

  var logCount = rows(store, 'LEANBOT_REPAIR_LOG').length;
  var held = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', version: 'V1', cells: [{ component: 'Arduino Nano', word: 'Fixed/Replaced' }] }]
  });
  assert(!held.ok && /Fixed or Replaced/.test(held.errors[0].message), 'Fixed/Replaced holds the batch');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === logCount, 'a held batch writes no repair log');

  var blankVersion = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', version: '', cells: [{ component: 'Arduino Nano', word: 'Working' }] }]
  });
  assert(!blankVersion.ok && /not detected/.test(blankVersion.errors[0].message), 'a blank version is not detected');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === logCount, 'a blank version writes nothing');

  var missingOutcome = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-1', version: 'V1', visitLocation: 'Black Box A', cells: [{ component: 'Arduino Nano', word: 'Working' }] }]
  });
  assert(!missingOutcome.ok && /Outcome/.test(missingOutcome.errors[0].message), 'a file missing Outcome is rejected');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === logCount, 'a missing Outcome writes nothing');

  var succeededGap = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-2', version: 'V1', outcome: 'succeeded', visitLocation: 'ICA', cells: [{ component: 'Arduino Nano', word: 'Missing' }] }]
  });
  assert(!succeededGap.ok && /Functional/.test(succeededGap.errors[0].message), 'a succeeded row with a missing part is rejected');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === logCount, 'a rejected succeeded row writes nothing');

  var fullCells = context.REPAIR_CHECKING_PARTS_.map(function (name) {
    return { component: name, word: 'Working' };
  });
  var succeeded = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'LB-2', version: 'V1', outcome: 'succeeded', visitLocation: 'ICA', cells: fullCells }]
  });
  assert(succeeded.ok, 'a full working check at the school repairs the kit ' + JSON.stringify(succeeded.errors || succeeded));
  assert(master(store, 'LB-2')['Current Physical Location ID'] === 'ICA' && master(store, 'LB-2')['Overall Condition'] === 'Functional', 'the school repair stays at the school and becomes Functional');
  var schoolRow = rows(store, 'LEANBOT_REPAIR_LOG').filter(function (row) {
    return row['Serial Number'] === 'LB-2' && row.Outcome === 'succeeded';
  })[0];
  assert(schoolRow && schoolRow['Visit Location'] === 'ICA', 'the succeeded repair stores the visit');
  assert(rows(store, 'MATERIALS_TRANSACTION_LOG').length === 0, 'the checking file still posts no stock');
  assert(master(store, 'LB-2')['Repair Status'] === 'Fixed', 'a succeeded check stores Fixed');
  var finished = rows(store, 'LEANBOT_INSPECTION_LOG').filter(function (row) {
    return row['Serial Number'] === 'LB-2' && row.Completion === 'Complete' && row['Overall Condition'] === 'Functional';
  }).pop();
  assert(finished && master(store, 'LB-2')['Latest Inspection ID'] === finished['Inspection ID'], 'the latest inspection id is the completed check');
  assert(master(store, 'LB-2')['Latest Completed Inspection Date'], 'the completed check stores its date');

  var afterSuccess = rows(store, 'LEANBOT_REPAIR_LOG').length;
  var unknown = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'MISSING-1', version: 'V1', outcome: 'failed', visitLocation: 'Black Box A', cells: [{ component: 'Arduino Nano', word: 'Present' }] }]
  });
  assert(!unknown.ok && unknown.errors[0].code === 'UNKNOWN_SERIAL', 'an unknown serial holds the batch');
  assert(rows(store, 'PENDING_SERIAL_REVIEW').length === 0, 'a held checking file does not append pending review');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === afterSuccess, 'an unknown serial writes no repair log');
})();

(function inspectedCheckingLeavesRepairAlone() {
  function sameDay(value, year, month, day) {
    return value instanceof Date && value.getFullYear() === year && value.getMonth() === month - 1 && value.getDate() === day;
  }
  var store = fixture();
  putMaster(store, {
    serialNumber: 'LB-LOOK',
    physicalLocation: 'ICA',
    assignedSchool: 'ICA',
    soldOrLeased: 'Leased',
    remarks: 'Kept'
  });
  setMaster(store, 'LB-LOOK', { 'Repair Status': 'Under Repair', 'Sold or Leased': 'Leased' });
  var cells = context.DHPC_KIT_PARTS['Standard Kit'].map(function (name) {
    return { component: name, word: 'Working' };
  });
  var repairsBefore = rows(store, 'LEANBOT_REPAIR_LOG').length;
  var movesBefore = rows(store, 'LEANBOT_MOVEMENT_LOG').length;
  var posted = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{
      serialNumber: 'LB-LOOK',
      version: 'V1',
      outcome: 'inspected',
      visitLocation: 'ICA',
      inspectionDate: '2026-03-15',
      remarks: 'Checked in class',
      cells: cells
    }]
  });
  assert(posted.ok, 'an Inspected check posts ' + JSON.stringify(posted.errors || posted));
  var row = master(store, 'LB-LOOK');
  assert(row['Current Physical Location ID'] === 'ICA', 'Inspected leaves the location');
  assert(row['Sold or Leased'] === 'Leased', 'Inspected leaves Sold or Leased');
  assert(row['Repair Status'] === 'Under Repair', 'Inspected leaves Repair Status');
  assert(row['Overall Condition'] === 'Functional', 'a complete Inspected check stores the condition');
  assert(sameDay(row['Latest Completed Inspection Date'], 2026, 3, 15), 'the file date is the latest inspection date');
  assert(/Kept/.test(row.Remarks) && /Checked in class/.test(row.Remarks), 'the earlier remark stays and the new note is appended');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === repairsBefore, 'Inspected writes no repair log');
  assert(rows(store, 'LEANBOT_MOVEMENT_LOG').length === movesBefore, 'Inspected writes no movement');
  var finished = rows(store, 'LEANBOT_INSPECTION_LOG').filter(function (item) {
    return item['Serial Number'] === 'LB-LOOK' && item.Completion === 'Complete';
  })[0];
  assert(finished && sameDay(finished['Inspection Date'], 2026, 3, 15), 'the inspection log stores 2026-03-15');
  assert(row['Latest Inspection ID'] === finished['Inspection ID'], 'the latest inspection id is that check');

  var logs = rows(store, 'LEANBOT_INSPECTION_LOG').length;
  var blank = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{
      serialNumber: 'LB-LOOK',
      version: 'V1',
      outcome: 'inspected',
      visitLocation: 'ICA',
      inspectionDate: '',
      cells: [{ component: 'Arduino Nano', word: 'Working' }]
    }]
  });
  assert(blank.ok, 'a blank Inspection Date still posts ' + JSON.stringify(blank.errors || blank));
  var draft = rows(store, 'LEANBOT_INSPECTION_LOG').filter(function (item) {
    return item['Serial Number'] === 'LB-LOOK' && item.Completion === 'Draft';
  }).pop();
  assert(draft && draft['Inspection Date'].getTime() === new Date('2026-12-09T08:00:00.000Z').getTime(), 'a blank date uses the day the file is posted');
  assert(sameDay(master(store, 'LB-LOOK')['Latest Completed Inspection Date'], 2026, 3, 15), 'an incomplete Inspected check does not overwrite the latest date');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === repairsBefore, 'the blank-date check still writes no repair log');

  var bad = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{
      serialNumber: 'LB-LOOK',
      version: 'V1',
      outcome: 'inspected',
      visitLocation: 'ICA',
      inspectionDate: '15/03/2026',
      cells: [{ component: 'Arduino Nano', word: 'Working' }]
    }]
  });
  assert(!bad.ok && /Inspection Date/.test(bad.errors[0].message), 'a bad Inspection Date holds the file');
  assert(rows(store, 'LEANBOT_INSPECTION_LOG').length === logs + 1, 'a bad date writes no inspection log');

  putMaster(store, { serialNumber: 'LB-FORM', physicalLocation: 'Black Box A', soldOrLeased: 'Sold', remarks: 'Form kept' });
  setMaster(store, 'LB-FORM', { 'Repair Status': 'In progress' });
  var form = context.commitLeanbotInspection_(store, {
    processedBy: 'James Balolong',
    outcome: 'inspected',
    recordOnly: true,
    serialNumber: 'LB-FORM',
    inspectionDate: '2026-04-02',
    remarks: 'Looked over the kit',
    components: []
  });
  assert(form.ok, 'the form Inspected post saves ' + JSON.stringify(form.errors || form));
  var formRow = master(store, 'LB-FORM');
  assert(formRow['Current Physical Location ID'] === 'Black Box A', 'the form check leaves the location');
  assert(formRow['Sold or Leased'] === 'Sold', 'the form check leaves Sold or Leased');
  assert(formRow['Repair Status'] === 'In progress', 'the form check leaves Repair Status');
  assert(!formRow['Latest Inspection ID'], 'a form check with no parts does not overwrite the latest inspection');
  assert(/Form kept/.test(formRow.Remarks) && /Looked over the kit/.test(formRow.Remarks), 'the form remark is appended');
  var formLog = rows(store, 'LEANBOT_INSPECTION_LOG').filter(function (item) { return item['Serial Number'] === 'LB-FORM'; })[0];
  assert(formLog && formLog.Completion === 'Draft' && sameDay(formLog['Inspection Date'], 2026, 4, 2), 'the form inspection is a draft on 2026-04-02');
  assert(rows(store, 'LEANBOT_REPAIR_LOG').length === repairsBefore, 'the form check writes no repair log');
})();

(function borrowExpectedReturnDate() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-BRW-1', physicalLocation: 'Black Box A' });
  setMaster(store, 'LB-BRW-1', {
    'Overall Condition': 'Functional',
    'Deployability': 'Deployable',
    'Current Status': 'In Storage'
  });
  var bad = context.commitLeanbotMovements_(store, {
    movementType: 'Borrowing for events, demonstrations or temporary use',
    processedBy: 'James Balolong',
    lines: [{
      serialNumber: 'LB-BRW-1',
      newPhysicalLocation: 'ICA',
      expectedReturnDate: 'not-a-date'
    }]
  });
  assert(!bad.ok && bad.errors[0].code === 'VALIDATION', 'invalid expectedReturnDate is rejected');

  var ok = context.commitLeanbotMovements_(store, {
    movementType: 'Borrowing for events, demonstrations or temporary use',
    processedBy: 'James Balolong',
    lines: [{
      serialNumber: 'LB-BRW-1',
      newPhysicalLocation: 'ICA',
      expectedReturnDate: '2026-12-20'
    }]
  });
  assert(ok.ok, 'borrow with valid expectedReturnDate posts: ' + JSON.stringify(ok.errors || ok));
  var logRow = rows(store, 'LEANBOT_MOVEMENT_LOG').filter(function (r) { return r['Serial Number'] === 'LB-BRW-1'; })[0];
  assert(logRow && logRow['Expected Return Date'] === '2026-12-20', 'Expected Return Date is stored on LEANBOT_MOVEMENT_LOG');
})();

(function registrationBatchWritesOnce() {
  var store = fixture();
  var masterReads = 0;
  var masterWrites = 0;
  var originalList = store.listRows;
  var originalAppend = store.appendObjects;
  store.listRows = function (name) {
    if (name === 'LEANBOT_MASTER') masterReads += 1;
    return originalList(name);
  };
  store.appendObjects = function (name, objects) {
    if (name === 'LEANBOT_MASTER') masterWrites += 1;
    return originalAppend(name, objects);
  };
  var result = context.commitLeanbotRegistrationBatch_(store, {
    processedBy: 'James Balolong',
    rows: [
      { serialNumber: '000010', kitType: 'Standard Kit', version: 'V1', soldOrLeased: 'Sold', physicalLocation: 'Black Box A', acquisitionDate: '2024-06-01' },
      { serialNumber: '000011', kitType: 'Standard Kit', version: 'V1', soldOrLeased: 'Leased', physicalLocation: 'Black Box A', acquisitionDate: '2025-02-02' },
      { serialNumber: '000012', kitType: 'Standard Kit', version: 'V1', soldOrLeased: 'N/A', physicalLocation: 'Black Box A', acquisitionDate: '2026-11-03' },
      { serialNumber: '000010', kitType: 'Standard Kit', version: 'V1', soldOrLeased: 'Sold', physicalLocation: 'Black Box A', acquisitionDate: '2024-06-01' },
      { serialNumber: '000013', kitType: 'Missing Kit', version: 'V1', soldOrLeased: 'Sold', physicalLocation: 'Black Box A', acquisitionDate: '2026-01-04' }
    ]
  });
  assert(result.ok, 'five-row batch returns ' + JSON.stringify(result.errors || result));
  assert(result.added.join(',') === '000010,000011,000012', 'three new serials are added ' + JSON.stringify(result.added));
  assert(result.skipped.length === 2, 'duplicate and unknown kit are skipped ' + JSON.stringify(result.skipped));
  assert(masterReads === 1, 'the serial list is read once, not once per row (' + masterReads + ')');
  assert(masterWrites === 1, 'new rows are written in one append (' + masterWrites + ')');
  var saved = master(store, '000010');
  assert(saved && saved['Serial Number'] === '000010', 'leading zeros stay on the master row');
  assert(rows(store, 'AUDIT_LOG').length > 0, 'the batch still writes the audit log');
})();

(function standardKitCheckIgnoresIotParts() {
  assert(context.DHPC_KIT_PARTS['IoT kit'].length === 27, 'IoT kit has every checking part');
  assert(context.DHPC_KIT_PARTS['Advanced kit'].length === 20, 'Advanced kit drops the seven IoT-only parts');
  assert(context.DHPC_KIT_PARTS['Standard Kit'].length === 17, 'Standard Kit drops the three sensor parts');
  assert(context.DHPC_KIT_PARTS['Advanced kit'].indexOf('WiFi Module ESP-01S') === -1, 'Advanced kit has no WiFi module');
  assert(context.DHPC_KIT_PARTS['Standard Kit'].indexOf('Gyro Sensor MPU6050') === -1, 'Standard Kit has no gyro');
  var config = context.DHPC_SHEET_STRUCTURE.filter(function (sheet) { return sheet.name === 'KIT_COMPONENT_CONFIG'; })[0];
  assert(config.columns.some(function (column) { return column.name === 'Component Name'; }), 'KIT_COMPONENT_CONFIG has Component Name');
  var store = fixture();
  putMaster(store, { serialNumber: 'STD-1', physicalLocation: 'ICA', assignedSchool: 'ICA' });
  var cells = context.DHPC_KIT_PARTS['Standard Kit'].map(function (name) {
    return { component: name, word: 'Working' };
  });
  var posted = context.commitRepairCheckingBulk_(store, {
    processedBy: 'James Balolong',
    lines: [{ serialNumber: 'STD-1', version: 'V1', outcome: 'succeeded', visitLocation: 'ICA', cells: cells }]
  });
  assert(posted.ok, 'a Standard Kit check does not need IoT-only parts ' + JSON.stringify(posted.errors || posted));
  assert(master(store, 'STD-1')['Overall Condition'] === 'Functional', 'the standard parts make the kit Functional');
  assert(master(store, 'STD-1')['Repair Status'] === 'Fixed', 'the succeeded standard check stores Fixed');
})();

(function acquisitionDateSetsYear() {
  var store = fixture();
  var posted = register(store, { serialNumber: 'YR-1', acquisitionDate: '2024-08-19', yearArrived: '1999' });
  assert(posted.ok, 'a dated registration is accepted ' + JSON.stringify(posted.errors || posted));
  assert(master(store, 'YR-1')['Acquisition Date'] === '2024-08-19', 'the acquisition date is stored');
  assert(master(store, 'YR-1')['Year Arrived'] === '2024', 'Year Arrived comes from the acquisition date');
  var missing = register(store, { serialNumber: 'YR-2', acquisitionDate: '' });
  assert(!missing.ok && /Acquisition Date/.test(missing.errors[0].message), 'a missing acquisition date is rejected');
  assert(!master(store, 'YR-2'), 'a rejected date writes no master');
  var fromSerial = register(store, { serialNumber: 'YR-3', acquisitionDate: '44927' });
  assert(fromSerial.ok, 'an Excel date serial is accepted ' + JSON.stringify(fromSerial.errors || fromSerial));
  assert(master(store, 'YR-3')['Year Arrived'] === '2023', 'an Excel date serial becomes the arrival year ' + master(store, 'YR-3')['Acquisition Date']);
})();

(function editStoredFacts() {
  var store = fixture();
  putMaster(store, { serialNumber: 'LB-EDIT', soldOrLeased: 'N/A', physicalLocation: 'Black Box A', remarks: 'Keep this note.' });
  var link = context.commitLeanbotFieldEdit_(store, {
    serialNumber: 'LB-EDIT',
    field: 'acquisitionReference',
    value: 'https://drive.google.com/file/d/sample/view',
    processedBy: 'James Balolong'
  });
  assert(link.ok, 'an acquisition reference edit posts ' + JSON.stringify(link.errors || link));
  assert(master(store, 'LB-EDIT')['Acquisition Reference'] === 'https://drive.google.com/file/d/sample/view', 'the Drive link is stored');
  assert(master(store, 'LB-EDIT')['Remarks'] === 'Keep this note.', 'the reference edit leaves remarks');
  assert(rows(store, 'AUDIT_LOG').some(function (row) { return row.Action === 'Edit Leanbot field'; }), 'the edit writes an audit row');
  var same = context.commitLeanbotFieldEdit_(store, {
    serialNumber: 'LB-EDIT',
    field: 'acquisitionReference',
    value: 'https://drive.google.com/file/d/sample/view',
    processedBy: 'James Balolong'
  });
  assert(same.ok && same.unchanged, 'the same reference does not write again');
  var note = context.commitLeanbotFieldEdit_(store, {
    serialNumber: 'LB-EDIT',
    field: 'remarks',
    value: 'Updated note.',
    processedBy: 'James Balolong'
  });
  assert(note.ok && master(store, 'LB-EDIT')['Remarks'] === 'Updated note.', 'remarks can be replaced');
  var blocked = context.commitLeanbotFieldEdit_(store, {
    serialNumber: 'LB-EDIT',
    field: 'soldOrLeased',
    value: 'Sold',
    processedBy: 'James Balolong'
  });
  assert(!blocked.ok, 'Sold or Leased is not edited from this action');
  assert(master(store, 'LB-EDIT')['Sold or Leased'] === 'N/A', 'a rejected field leaves Sold or Leased');
})();

if (failed) {
  console.error(failed + ' failed, ' + passed + ' passed');
  process.exit(1);
}
console.log(passed + ' passed');
