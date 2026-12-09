/**
 * DHPC inventory sheet structure, plan implementation step 2.
 *
 * Source: docs/DHPC_Inventory_Complete_Plan.md section 19, plus the field
 * sections cited on each sheet. One tab per section 19 name. Section 18
 * names that also appear in section 19 are not created twice.
 *
 * A slash in a field bullet that joins two facts (an id and its name, or a
 * timestamp and a person) is stored as those two columns. "Transaction ID /
 * Transaction Reference" stays one column: section 6.2 describes one shared
 * system reference. "Access Level / Role", "Active/Inactive", and
 * "Received From / Released To" stay one column each: each bullet is one fact.
 *
 * This file does not call ensureSheetStructure. The live spreadsheet is
 * the one named in DEC-2026-12-09-006. Running ensureSheetStructure waits
 * for an explicit yes. Leanbot posting lives in LeanbotPosting.gs.
 * Materials posting lives in MaterialsPosting.gs. Neither calls this
 * function. The dashboard, reports, exports, backup, and migration stay
 * out of this file.
 */

var DHPC_ID_FORMATS = {
  serialNumber: {
    column: 'Serial Number',
    sheet: 'LEANBOT_MASTER',
    textFormat: 'text',
    patternFixedByPlan: 'text, preserve leading zeros',
    planSection: '3.1'
  },
  userId: {
    column: 'User ID',
    sheet: 'USER_MASTER',
    textFormat: 'text',
    patternFixedByPlan: 'USR-0001',
    planSection: '8.1'
  },
  materialId: {
    column: 'Material ID',
    sheet: 'MATERIALS_MASTER',
    textFormat: '',
    patternFixedByPlan: '',
    planSection: '7.2',
    note: 'Automatic primary key. The plan does not fix a text pattern.'
  }
};

var DHPC_FIXED_VALUES = {
  deployability: ['Deployable', 'Not Deployable', 'Already Deployed'],
  currentStatus: ['In Storage', 'Deployed', 'Borrowed', 'Under Repair', 'Retired'],
  overallCondition: ['Functional', 'Defective', 'Incomplete'],
  movementType: [
    'Receiving new Leanbots',
    'Delivery to schools/business partners',
    'Borrowing for events, demonstrations or temporary use',
    'Returning borrowed Leanbots',
    'Pull-out',
    'Repair/maintenance',
    'Repair will not be attempted again',
    'Retirement/disposal',
    'Transfer between schools, offices, or storage locations'
  ],
  presence: ['Present', 'Missing', 'N/A'],
  functionality: ['Working', 'Defective', 'Not Tested', 'N/A'],
  action: ['None', 'Fixed', 'Replaced', 'Added', 'Removed'],
  materialCategory: [
    'Consumables',
    'Electronic Components',
    'Tools',
    'Equipment',
    'Accessories',
    'Other'
  ],
  materialTransactionType: [
    'Receiving',
    'Releasing',
    'Good-condition returns',
    'Damaged returns',
    'Recording newly damaged stock',
    'Damaged stock disposal',
    'Stock adjustments',
    'Opening balances'
  ],
  stockBucket: ['Usable', 'Damaged'],
  stockStatus: ['Normal', 'Low Stock', 'Out of Stock'],
  activeInactive: ['Active', 'Inactive'],
  partnerKind: ['School', 'Business Partner'],
  uom: ['Boxes', 'pieces', 'sets', 'packs', 'rolls', 'meters', 'liters']
};

var DHPC_PROTECTION = {
  master: {
    intent: 'Registered users may edit. No permanent deletion (sections 10.2 and 10.3). The sheet is not locked, because registered edits are allowed. Deletion control is later application logic.',
    lockFromOrdinaryEdit: false,
    appendOnly: false
  },
  log: {
    intent: 'Append-only log. Protected from ordinary direct editing (sections 2 and 10.3).',
    lockFromOrdinaryEdit: true,
    appendOnly: true
  },
  input: {
    intent: 'Bulk input sheet. Editable staging (section 11). Not a system of record.',
    lockFromOrdinaryEdit: false,
    appendOnly: false
  },
  view: {
    intent: 'Calculated view. Protected from direct editing (section 12).',
    lockFromOrdinaryEdit: true,
    appendOnly: false
  },
  report: {
    intent: 'Generated report. Protected from ordinary editing (section 14).',
    lockFromOrdinaryEdit: true,
    appendOnly: false
  },
  snapshot: {
    intent: 'Permanent snapshot or history. Do not overwrite an original. Protected from ordinary editing (sections 14.3 and 16).',
    lockFromOrdinaryEdit: true,
    appendOnly: true
  },
  system: {
    intent: 'System sheet. Protected from ordinary direct editing (section 18).',
    lockFromOrdinaryEdit: true,
    appendOnly: false
  }
};

function column_(name, planSection, storage, extras) {
  var column = {
    name: name,
    planSection: planSection,
    stored: storage === 'stored',
    calculated: storage === 'calculated',
    primaryKey: false,
    identifier: false,
    optional: false,
    textFormat: '',
    idPattern: '',
    allowedValues: []
  };
  if (extras) {
    Object.keys(extras).forEach(function (key) {
      column[key] = extras[key];
    });
  }
  return column;
}

function bareSheet_(name, group, planSection, protection, note, extra) {
  var sheet = {
    name: name,
    group: group,
    planSection: planSection,
    inventorySection: '19',
    columns: [],
    columnsSpecified: false,
    headersAreComplete: false,
    primaryKey: [],
    protectionIntent: protection.intent,
    lockFromOrdinaryEdit: protection.lockFromOrdinaryEdit,
    appendOnly: protection.appendOnly,
    note: note
  };
  if (extra) {
    Object.keys(extra).forEach(function (key) {
      sheet[key] = extra[key];
    });
  }
  return sheet;
}

function fieldedSheet_(spec) {
  spec.inventorySection = '19';
  spec.columnsSpecified = true;
  spec.protectionIntent = spec.protection.intent;
  spec.lockFromOrdinaryEdit = spec.protection.lockFromOrdinaryEdit;
  spec.appendOnly = spec.protection.appendOnly;
  delete spec.protection;
  return spec;
}

var DHPC_SHEET_STRUCTURE = [
  fieldedSheet_({
    name: 'LEANBOT_MASTER',
    group: 'Master data',
    planSection: '4.1',
    protection: DHPC_PROTECTION.master,
    primaryKey: ['Serial Number'],
    headersAreComplete: true,
    note: 'Serial Number is the text primary key (section 3.1). Physical location, assigned school, and assigned business partner are separate stored facts. Sold or Leased is stored on the kit and is not a dropdown (sections 4.1 and 6.3). Deployability, Current Status, and Overall Condition are the calculated fields. Retired is a Current Status value, not its own column (section 4.1).',
    columns: [
      column_('Serial Number', '3.1', 'stored', { primaryKey: true, textFormat: 'text', idPattern: 'text' }),
      column_('Kit Type ID', '4.1', 'stored'),
      column_('Kit Type', '4.1', 'stored'),
      column_('Version ID', '4.1', 'stored'),
      column_('Version', '4.1', 'stored'),
      column_('Model', '4.1', 'stored'),
      column_('Acquisition Date', '4.1', 'stored'),
      column_('Year Arrived', '4.1', 'stored'),
      column_('Acquisition Reference', '4.1', 'stored'),
      column_('Current Physical Location ID', '4.1', 'stored'),
      column_('Assigned School ID', '4.1', 'stored'),
      column_('Assigned Business Partner ID', '4.1', 'stored'),
      column_('Sold or Leased', '4.1', 'stored', { note: 'Stored on the kit. Not a dropdown list (section 6.3).' }),
      column_('Deployability', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.deployability, derivationNote: 'Section 4.2. Precedence is not implemented in step 2.' }),
      column_('Current Status', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.currentStatus, derivationNote: 'Section 4.2. Precedence is not implemented in step 2.' }),
      column_('Overall Condition', '4.3', 'calculated', { allowedValues: DHPC_FIXED_VALUES.overallCondition, derivationNote: 'Section 4.3. Only a finalized complete inspection updates official condition. Not implemented in step 2.' }),
      column_('Latest Completed Inspection Date', '4.1', 'stored', { derivationNote: 'Section 5.3. The master reflects the latest completed inspection. Step 2 does not calculate it.' }),
      column_('Latest Inspection ID', '4.1', 'stored', { derivationNote: 'Section 5.3. The plan does not fix an inspection id pattern.' }),
      column_('Repair Status', '4.1', 'stored'),
      column_('Remarks', '4.1', 'stored'),
      column_('Created At', '4.1', 'stored'),
      column_('Created By', '4.1', 'stored'),
      column_('Updated At', '4.1', 'stored'),
      column_('Updated By', '4.1', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'MATERIALS_MASTER',
    group: 'Master data',
    planSection: '7.2',
    protection: DHPC_PROTECTION.master,
    primaryKey: ['Material ID'],
    headersAreComplete: true,
    note: 'Material ID is the automatic primary key. The plan does not fix its text pattern. Beginning Stock is the master presentation of the opening balance. Section 7.2 prefers that balance as an opening-balance transaction as well.',
    columns: [
      column_('Material ID', '7.2', 'stored', { primaryKey: true, idPattern: '' }),
      column_('Material Name', '7.2', 'stored'),
      column_('Category', '7.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.materialCategory }),
      column_('Unit of Measurement', '7.2', 'stored'),
      column_('Beginning Stock', '7.2', 'stored'),
      column_('Minimum Stock', '7.2', 'stored'),
      column_('Current Usable Stock', '7.5', 'calculated', { derivationNote: 'Beginning Usable Stock + Receipts + Good Returns + Positive Usable Adjustments - Releases - Transfers to Damaged - Negative Usable Adjustments. MaterialsPosting refreshes this from MATERIALS_TRANSACTION_LOG.' }),
      column_('Damaged Stock', '7.5', 'calculated', { derivationNote: 'Beginning Damaged Stock + Damaged Returns + Newly Damaged Quantities + Positive Damaged Adjustments - Disposal - Negative Damaged Adjustments. A storeroom transfer deducts usable as well. MaterialsPosting refreshes this from the log.' }),
      column_('Stock Status', '7.6', 'calculated', { allowedValues: DHPC_FIXED_VALUES.stockStatus, derivationNote: 'Compare minimum stock with usable stock only. Zero usable is Out of Stock. MaterialsPosting refreshes this from the log.' }),
      column_('Location ID', '7.2', 'stored'),
      column_('Remarks', '7.2', 'stored'),
      column_('Created At', '7.2', 'stored'),
      column_('Created By', '7.2', 'stored'),
      column_('Updated At', '7.2', 'stored'),
      column_('Updated By', '7.2', 'stored')
    ]
  }),
  bareSheet_('COMPONENT_MASTER', 'Master data', '5', DHPC_PROTECTION.master, 'Section 19 lists the sheet. Section 5 describes components and checklists. The plan does not list COMPONENT_MASTER columns, so no headers are written.'),
  fieldedSheet_({
    name: 'LOCATION_MASTER',
    group: 'Master data',
    planSection: '6.3',
    protection: DHPC_PROTECTION.master,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Physical-location list (section 6.3). Location Name is the heading chosen for the 2026-12-09 seed. The seed holds the four DHPC places and each school name. The plan does not list LOCATION_MASTER columns.',
    columns: [
      column_('Location Name', '6.3', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'PARTNER_MASTER',
    group: 'Master data',
    planSection: '6.3',
    protection: DHPC_PROTECTION.master,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Schools and business partners are separate rows (section 6.3). Partner Name and Partner Kind are the headings chosen for the 2026-12-09 seed. The plan does not list PARTNER_MASTER columns.',
    columns: [
      column_('Partner Name', '6.3', 'stored'),
      column_('Partner Kind', '6.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.partnerKind })
    ]
  }),
  fieldedSheet_({
    name: 'USER_MASTER',
    group: 'Master data',
    planSection: '8.1',
    protection: DHPC_PROTECTION.master,
    primaryKey: ['User ID'],
    headersAreComplete: true,
    note: 'User ID is the generated id stored on records. The plan fixes the text form USR-0001 and does not use the phrase primary key. Selecting Display Name attributes an action. It is not a login (section 8.2).',
    columns: [
      column_('User ID', '8.1', 'stored', { primaryKey: true, identifier: true, textFormat: 'text', idPattern: 'USR-0001' }),
      column_('Display Name', '8.1', 'stored'),
      column_('Access Level / Role', '8.1', 'stored'),
      column_('Active/Inactive', '8.1', 'stored', { allowedValues: DHPC_FIXED_VALUES.activeInactive }),
      column_('Created Date', '8.1', 'stored'),
      column_('Created By', '8.1', 'stored'),
      column_('Updated Date', '8.1', 'stored'),
      column_('Updated By', '8.1', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'KIT_TYPE_MASTER',
    group: 'Master data',
    planSection: '10.1',
    protection: DHPC_PROTECTION.master,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 10.1. Kit Type is the heading chosen for the 2026-12-09 seed. Active/Inactive is the section 10.3 flag. A blank cell stays Active for new registration until a value is stored. The plan does not list a full KIT_TYPE_MASTER column set.',
    columns: [
      column_('Kit Type', '10.1', 'stored'),
      column_('Active/Inactive', '10.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.activeInactive, optional: true })
    ]
  }),
  fieldedSheet_({
    name: 'VERSION_MASTER',
    group: 'Master data',
    planSection: '10.1',
    protection: DHPC_PROTECTION.master,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 10.1. Kit Type and Version are the headings chosen for the 2026-12-09 seed. Each kit type has V1, V2, and V3. Active/Inactive is the section 10.3 flag. A blank cell stays Active. An Inactive version blocks new registration and still allows inspection and movement of kits that already use it.',
    columns: [
      column_('Kit Type', '10.1', 'stored'),
      column_('Version', '10.1', 'stored'),
      column_('Active/Inactive', '10.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.activeInactive, optional: true })
    ]
  }),
  fieldedSheet_({
    name: 'KIT_COMPONENT_CONFIG',
    group: 'Master data',
    planSection: '5.1',
    protection: DHPC_PROTECTION.master,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 5.1 checklist by Kit Type + Version. Material ID is the component link from section 5.2. Required marks the components that affect completion and overall condition. The plan does not list a component-name column, so none is added.',
    columns: [
      column_('Kit Type', '5.1', 'stored'),
      column_('Version', '5.1', 'stored'),
      column_('Material ID', '5.2', 'stored'),
      column_('Required', '5.1', 'stored', { note: 'Yes marks a required component. Only required components affect completion and overall condition.' })
    ]
  }),
  bareSheet_('MATERIAL_CATEGORY_MASTER', 'Master data', '7.3', DHPC_PROTECTION.master, 'Section 7.3 names the initial categories. They are planNamedValues, not header columns and not seeded rows. The plan does not list columns, so no headers are written.', { planNamedValues: DHPC_FIXED_VALUES.materialCategory }),
  fieldedSheet_({
    name: 'UOM_MASTER',
    group: 'Master data',
    planSection: '7.5',
    protection: DHPC_PROTECTION.master,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 7.5. Unit of Measurement is the heading chosen for the 2026-12-09 seed. Boxes and pieces were named by the user. sets, packs, rolls, meters, and liters were added in that seed. The plan does not list UOM_MASTER columns.',
    columns: [
      column_('Unit of Measurement', '7.5', 'stored', { allowedValues: DHPC_FIXED_VALUES.uom })
    ]
  }),

  fieldedSheet_({
    name: 'LEANBOT_MOVEMENT_LOG',
    group: 'Transaction database',
    planSection: '6.2',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: true,
    note: 'Append-only. One system reference is shared by every line in a bulk movement, and each serial number has its own line (section 6.2). Previous and new physical location, assigned school, and assigned business partner are separate columns. The plan does not name a separate line primary key. The site posts nothing into this log.',
    columns: [
      column_('Transaction ID / Transaction Reference', '6.2', 'stored'),
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Transaction Type', '6.1', 'stored', { allowedValues: DHPC_FIXED_VALUES.movementType }),
      column_('Transaction Date', '6.2', 'stored'),
      column_('Previous Physical Location', '6.2', 'stored'),
      column_('New Physical Location', '6.2', 'stored'),
      column_('Previous Assigned School', '6.2', 'stored'),
      column_('New Assigned School', '6.2', 'stored'),
      column_('Previous Assigned Business Partner', '6.2', 'stored'),
      column_('New Assigned Business Partner', '6.2', 'stored'),
      column_('Reference Document', '6.2', 'stored', { optional: true }),
      column_('Processed By', '6.2', 'stored'),
      column_('Remarks', '6.2', 'stored'),
      column_('System Timestamp', '6.2', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'LEANBOT_INSPECTION_LOG',
    group: 'Transaction database',
    planSection: '5.3',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 5.3. Append-only. Completion Complete is a finalized inspection and may update the master. Completion Draft is an incomplete draft and must not overwrite the latest completed inspection. The plan does not fix an inspection id pattern.',
    columns: [
      column_('Inspection ID', '4.1', 'stored'),
      column_('Transaction ID / Transaction Reference', '5.2', 'stored'),
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Inspection Date', '4.1', 'stored'),
      column_('Completion', '5.3', 'stored', { allowedValues: ['Complete', 'Draft'] }),
      column_('Overall Condition', '4.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.overallCondition }),
      column_('Processed By', '8.2', 'stored'),
      column_('System Timestamp', '17', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'INSPECTION_COMPONENT_DETAILS',
    group: 'Transaction database',
    planSection: '5.2',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 5.2 names Presence, Functionality, Action, and Remarks. The shared transaction reference ties the lines to the inspection and to the stock lines. Material ID is the only component link. No other linking key is added.',
    columns: [
      column_('Presence', '5.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.presence }),
      column_('Functionality', '5.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.functionality }),
      column_('Action', '5.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.action }),
      column_('Remarks', '5.2', 'stored'),
      column_('Transaction ID / Transaction Reference', '5.2', 'stored'),
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Material ID', '5.2', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'LEANBOT_REPAIR_LOG',
    group: 'Transaction database',
    planSection: '19',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 19 lists this log. Section 6.1 also has Repair/maintenance as a movement type. Both stay. The row uses the shared transaction reference, the serial, and the movement type. It is not merged into the movement log.',
    columns: [
      column_('Transaction ID / Transaction Reference', '6.2', 'stored'),
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Transaction Type', '6.1', 'stored', { allowedValues: ['Repair/maintenance', 'Repair will not be attempted again'] }),
      column_('Processed By', '8.2', 'stored'),
      column_('Remarks', '6.2', 'stored'),
      column_('System Timestamp', '17', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'MATERIALS_TRANSACTION_LOG',
    group: 'Transaction database',
    planSection: '7.4',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: true,
    note: 'Append-only. MaterialsPosting applies the section 7.5 stock math when it appends. A storeroom unit that becomes damaged writes Recording newly damaged stock on Usable and on Damaged. Line ID is a field the plan names. It is not labeled a primary key. Material ID keeps whatever automatic key is already on the master.',
    columns: [
      column_('Transaction Reference', '7.4', 'stored'),
      column_('Line ID', '7.4', 'stored'),
      column_('Date', '7.4', 'stored'),
      column_('Material ID', '7.4', 'stored'),
      column_('Transaction Type', '7.4', 'stored', { allowedValues: DHPC_FIXED_VALUES.materialTransactionType }),
      column_('Quantity', '7.4', 'stored'),
      column_('Stock Bucket', '7.4', 'stored', { allowedValues: DHPC_FIXED_VALUES.stockBucket }),
      column_('Reference Number', '7.4', 'stored', { derivationNote: 'System reference. An external reference is optional (section 7.4).' }),
      column_('Received From / Released To', '7.4', 'stored'),
      column_('Processed By', '7.4', 'stored'),
      column_('Remarks', '7.4', 'stored'),
      column_('System Timestamp', '7.4', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'AUDIT_LOG',
    group: 'Transaction database',
    planSection: '18',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: true,
    note: 'Section 18 records user, date/time, action, affected record, previous and new values, and an optional reason. Previous and new values are the two facts in that pair. Not editable through normal forms (section 10.3).',
    columns: [
      column_('User', '18', 'stored'),
      column_('Date/Time', '18', 'stored'),
      column_('Action', '18', 'stored'),
      column_('Affected Record', '18', 'stored'),
      column_('Previous Value', '18', 'stored'),
      column_('New Value', '18', 'stored'),
      column_('Reason', '18', 'stored', { optional: true })
    ]
  }),
  fieldedSheet_({
    name: 'MASTER_DATA_CHANGE_LOG',
    group: 'Transaction database',
    planSection: '10.3',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 10.3 records field, old value, new value, user ID and name, date/time, and an optional reason. The plan does not name a record-identifier column. That column is not invented here.',
    columns: [
      column_('Field', '10.3', 'stored'),
      column_('Old Value', '10.3', 'stored'),
      column_('New Value', '10.3', 'stored'),
      column_('User ID', '10.3', 'stored', { textFormat: 'text', idPattern: 'USR-0001' }),
      column_('User Name', '10.3', 'stored'),
      column_('Date/Time', '10.3', 'stored'),
      column_('Reason', '10.3', 'stored', { optional: true })
    ]
  }),

  bareSheet_('LEANBOT_INPUT', 'Input interfaces', '11', DHPC_PROTECTION.input, 'Section 11 bulk input for Leanbot registration. Section 4 lists the master fields. This sheet has no separate column list, so no headers are written.'),
  bareSheet_('LEANBOT_CHECKING_INPUT', 'Input interfaces', '11', DHPC_PROTECTION.input, 'Section 11 bulk checking. Section 5 describes the inspection. This sheet has no separate column list, so no headers are written.'),
  bareSheet_('LEANBOT_MOVEMENT_INPUT', 'Input interfaces', '11', DHPC_PROTECTION.input, 'Section 11 bulk movement input. Section 6.2 lists the movement fields. This sheet has no separate column list, so no headers are written.'),
  bareSheet_('MATERIALS_INPUT', 'Input interfaces', '11', DHPC_PROTECTION.input, 'Section 11 bulk materials input. Section 7.4 lists the transaction fields. This sheet has no separate column list, so no headers are written.'),

  bareSheet_('LEANBOT_INVENTORY_VIEW', 'Automated views', '12', DHPC_PROTECTION.view, 'Calculated view. The plan does not list columns, so no headers are written.', { calculated: true }),
  fieldedSheet_({
    name: 'MATERIALS_INVENTORY_VIEW',
    group: 'Automated views',
    planSection: '12',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view (section 12). Refreshed from MATERIALS_TRANSACTION_LOG. Columns are the section 7.2 inventory facts the view has to show. The plan does not call this a complete column list.',
    calculated: true,
    columns: [
      column_('Material ID', '7.2', 'calculated'),
      column_('Material Name', '7.2', 'calculated'),
      column_('Category', '7.2', 'calculated'),
      column_('Unit of Measurement', '7.2', 'calculated'),
      column_('Beginning Stock', '7.2', 'calculated'),
      column_('Minimum Stock', '7.2', 'calculated'),
      column_('Current Usable Stock', '7.5', 'calculated'),
      column_('Damaged Stock', '7.5', 'calculated'),
      column_('Stock Status', '7.6', 'calculated', { allowedValues: DHPC_FIXED_VALUES.stockStatus }),
      column_('Location ID', '7.2', 'calculated')
    ]
  }),
  bareSheet_('LEANBOT_DEFECTIVES_VIEW', 'Automated views', '12', DHPC_PROTECTION.view, 'Calculated view. The plan does not list columns, so no headers are written.', { calculated: true }),
  bareSheet_('LEANBOT_DEPLOYMENT_VIEW', 'Automated views', '12', DHPC_PROTECTION.view, 'Calculated view. The plan does not list columns, so no headers are written.', { calculated: true }),
  fieldedSheet_({
    name: 'LOW_STOCK_VIEW',
    group: 'Automated views',
    planSection: '7.6',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view. Section 7.6 says the dashboard shows Material ID, name, usable stock, minimum stock, and damaged quantity. Refreshed from usable stock only. Equal to minimum, and below minimum but above zero, land here.',
    calculated: true,
    columns: [
      column_('Material ID', '7.6', 'calculated'),
      column_('Material Name', '7.6', 'calculated'),
      column_('Current Usable Stock', '7.6', 'calculated'),
      column_('Minimum Stock', '7.6', 'calculated'),
      column_('Damaged Stock', '7.6', 'calculated')
    ]
  }),
  fieldedSheet_({
    name: 'OUT_OF_STOCK_VIEW',
    group: 'Automated views',
    planSection: '7.6',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view. Zero usable stock lands here, including when the minimum is also zero (section 7.6). Damaged quantity is shown and is not counted as usable.',
    calculated: true,
    columns: [
      column_('Material ID', '7.6', 'calculated'),
      column_('Material Name', '7.6', 'calculated'),
      column_('Current Usable Stock', '7.6', 'calculated'),
      column_('Minimum Stock', '7.6', 'calculated'),
      column_('Damaged Stock', '7.6', 'calculated')
    ]
  }),
  fieldedSheet_({
    name: 'PENDING_SERIAL_REVIEW',
    group: 'Automated views',
    planSection: '3.2',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Sections 3.2 and 12. The posting engine appends a review row for an unknown serial. It does not create a LEANBOT_MASTER row. Source workbook, sheet, and row are kept when the submission has them. User and Date/Time are the section 18 audit facts for who flagged it and when.',
    columns: [
      column_('Serial Number', '3.2', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Source Workbook', '3.2', 'stored', { optional: true }),
      column_('Source Sheet', '3.2', 'stored', { optional: true }),
      column_('Source Row', '3.2', 'stored', { optional: true }),
      column_('User', '18', 'stored'),
      column_('Date/Time', '18', 'stored')
    ]
  }),
  bareSheet_('TRANSACTION_HISTORY_VIEW', 'Automated views', '12', DHPC_PROTECTION.view, 'Calculated view. Users may view history without editing the logs (section 15.1). The plan does not list columns, so no headers are written.', { calculated: true }),

  bareSheet_('DASHBOARD', 'Reports', '13', DHPC_PROTECTION.report, 'Section 13 names seven sections and the advanced filters. Those are not written as columns. Dashboard figures are not implemented in step 2.', { calculated: true }),
  bareSheet_('MONTHLY_REPORT', 'Reports', '14', DHPC_PROTECTION.report, 'Section 14. Columns are not listed, so no headers are written. Report generation is not part of step 2.'),
  bareSheet_('MONTHLY_SNAPSHOT', 'Reports', '14.3', DHPC_PROTECTION.snapshot, 'Section 14.3. Snapshots are permanent. A corrected report is saved separately and does not overwrite the original. Columns are not listed, so no headers are written.'),
  bareSheet_('REPORT_HISTORY', 'Reports', '14.4', DHPC_PROTECTION.snapshot, 'Sections 14.4 and 18. Report generation history. Columns are not listed, so no headers are written.'),

  bareSheet_('SYSTEM_CONFIG', 'System', '18', DHPC_PROTECTION.system, 'Section 18. Columns are not listed, so no headers are written. Step 2 does not write settings. Time zone Asia/Manila belongs to monthly reports (section 14.3), which are out of step 2.'),
  fieldedSheet_({
    name: 'DROPDOWN_OPTIONS',
    group: 'System',
    planSection: '18',
    protection: DHPC_PROTECTION.system,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 18. One column per closed list from sections 4.2, 4.3, 5.2, 6.1, 7.4, and 7.6. Locations, schools, partners, kit types, versions, units, and users stay on their own lists. Sold or Leased, material categories, and Active/Inactive are not columns here. These headings were chosen for the 2026-12-09 seed. The plan does not list DROPDOWN_OPTIONS columns.',
    columns: [
      column_('Deployability', '4.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.deployability }),
      column_('Current Status', '4.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.currentStatus }),
      column_('Overall Condition', '4.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.overallCondition }),
      column_('Presence', '5.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.presence }),
      column_('Functionality', '5.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.functionality }),
      column_('Action', '5.2', 'stored', { allowedValues: DHPC_FIXED_VALUES.action }),
      column_('Movement Type', '6.1', 'stored', { allowedValues: DHPC_FIXED_VALUES.movementType }),
      column_('Material Transaction Type', '7.4', 'stored', { allowedValues: DHPC_FIXED_VALUES.materialTransactionType }),
      column_('Stock Bucket', '7.4', 'stored', { allowedValues: DHPC_FIXED_VALUES.stockBucket }),
      column_('Stock Status', '7.6', 'stored', { allowedValues: DHPC_FIXED_VALUES.stockStatus })
    ]
  }),
  bareSheet_('BACKUP_HISTORY', 'System', '16', DHPC_PROTECTION.snapshot, 'Sections 16 and 19. Records backup creation and restoration. Columns are not listed, so no headers are written. Backup is not part of step 2.')
];

/**
 * Creates missing tabs and writes the header row where the plan lists columns.
 * Sets the text format on columns whose text format the plan already fixed.
 * Does not seed rows, delete unknown tabs, or clear columns to the right of
 * the plan headers. Does not apply protection. protectionIntent on each sheet
 * is data for a later bound script.
 *
 * Not called by this file. The spreadsheet is already named. Do not run
 * this until a later message asks for the run.
 */
function ensureSheetStructure() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  DHPC_SHEET_STRUCTURE.forEach(function (spec) {
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) {
      sheet = ss.insertSheet(spec.name);
    }
    if (!spec.columnsSpecified || !spec.columns || !spec.columns.length) {
      return;
    }
    writeHeaderRow_(sheet, spec.columns);
  });
}

function writeHeaderRow_(sheet, columns) {
  var headers = columns.map(function (column) {
    return column.name;
  });
  var width = headers.length;
  var existing = sheet.getRange(1, 1, 1, width).getValues()[0];
  var same = existing.every(function (value, index) {
    return value === headers[index];
  });
  if (!same) {
    sheet.getRange(1, 1, 1, width).setValues([headers]);
  }
  sheet.setFrozenRows(1);
  applyFixedTextFormats_(sheet, columns);
}

function applyFixedTextFormats_(sheet, columns) {
  var rows = Math.max(sheet.getMaxRows() - 1, 1);
  columns.forEach(function (column, index) {
    if (column.textFormat === 'text') {
      sheet.getRange(2, index + 1, rows, 1).setNumberFormat('@');
    }
  });
}
