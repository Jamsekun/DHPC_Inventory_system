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
 * function. Views, the dashboard, and monthly report headers live in this
 * catalog. Backup and migration stay out of this file.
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
    textFormat: 'text',
    patternFixedByPlan: 'MAT-0001',
    planSection: '7.2',
    note: 'Automatic primary key, stored as text MAT-0001. Chosen on 2026-12-14. The blueprint does not name this pattern. An id is not reused.'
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
  materialCategory: ['Components', 'Materials'],
  materialCategoryInactive: [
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

/**
 * Locked component and office material seed lists (DEC-2026-12-10-001).
 * Components are Leanbot parts in checking-column order with no UOM.
 * Office materials are consumed items on MATERIALS_MASTER with one UOM each.
 */
var DHPC_SEED_COMPONENTS = [
  'Arduino Nano',
  'Left Servo',
  'Right Servo',
  'RGB LEDs',
  'Ultrasonic Sensor HC-SR04',
  'Stepper Motor Left',
  'Stepper Motor Right',
  'IR Sensors (8x) ITR20001/T',
  'Bluetooth Module HC-05',
  'Color & Gesture Sensor APDS-9960',
  'Sound Sensor MAX4466',
  'Gyro Sensor MPU6050',
  'WiFi Module ESP-01S',
  'Soil Moisture Sensor HW-390',
  'Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)',
  'Pulse Oximeter MAX30102',
  'OLED Display SSD1306 128×64 I2C',
  'Motion Detector HC-SR501',
  'IOT Extension',
  'Type C Converter',
  'Download Cable',
  'Red Remover',
  'Power Bank',
  'Main Board',
  'Power Meter',
  'Lithium Battery 3.2V',
  'Power Button'
];

var DHPC_ADVANCED_EXCLUDED_PARTS = [
  'WiFi Module ESP-01S',
  'Soil Moisture Sensor HW-390',
  'Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)',
  'Pulse Oximeter MAX30102',
  'OLED Display SSD1306 128\u00d764 I2C',
  'Motion Detector HC-SR501',
  'IOT Extension'
];

var DHPC_STANDARD_EXCLUDED_PARTS = DHPC_ADVANCED_EXCLUDED_PARTS.concat([
  'Color & Gesture Sensor APDS-9960',
  'Sound Sensor MAX4466',
  'Gyro Sensor MPU6050'
]);

function dhpcPartsExcept_(excluded) {
  var skip = {};
  (excluded || []).forEach(function (name) { skip[name] = true; });
  return DHPC_SEED_COMPONENTS.filter(function (name) { return !skip[name]; });
}

var DHPC_KIT_PARTS = {
  'IoT kit': DHPC_SEED_COMPONENTS.slice(),
  'Advanced kit': dhpcPartsExcept_(DHPC_ADVANCED_EXCLUDED_PARTS),
  'Standard Kit': dhpcPartsExcept_(DHPC_STANDARD_EXCLUDED_PARTS)
};

var DHPC_SEED_OFFICE_MATERIALS = [
  'Masking Tape',
  'Packaging Tape',
  'Double Sided Tape',
  'Ballpen',
  'AIROC 2025 Field Model Kits',
  'AIROC 2026 Field Model Kits',
  'Green Jenga Block',
  'Blue Jenga Block',
  'Dgital Nexus Tarp 4x4 (FT 2024)',
  'Number Grid 2x4',
  'Line Follower 2x4',
  'Mars Line Follower 2x4',
  'Terra Protocol Tarp 4x4 (FT 2025)',
  'Smart AgricultureTarp 2x4',
  'ACSI + DHPC Banner',
  'Line follow AgricultureTarp 2x4',
  'DHPC Banner',
  'Smart Parking Tarp 2x4',
  'Brochure DHPC 2025 version'
];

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
    note: 'Serial Number is the text primary key (section 3.1). Physical location, assigned school, and assigned business partner are separate stored facts. Sold or Leased is stored text on the kit, not a sheet dropdown (sections 4.1 and 6.3). Allowed values are Sold, Leased, and N/A (DEC-2026-12-09-012). Deployability, Current Status, and Overall Condition are the calculated fields. Retired is a Current Status value, not its own column (section 4.1).',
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
      column_('Sold or Leased', '4.1', 'stored', { note: 'Stored text on the kit. Not a sheet dropdown (section 6.3). Allowed values are Sold, Leased, and N/A. N/A is explicit and is not inferred from an empty school (DEC-2026-12-09-012).' }),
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
    note: 'Material ID is the automatic primary key, stored as text MAT-0001 (chosen 2026-12-14; the blueprint does not name the pattern). An id is not reused and is not edited. Beginning Stock is the master presentation of the opening balance. Section 7.2 prefers that balance as an opening-balance transaction as well. Active/Inactive deactivates the row (section 10.3). Blank stays Active. Inactive blocks a new stock line and keeps the row.',
    columns: [
      column_('Material ID', '7.2', 'stored', { primaryKey: true, textFormat: 'text', idPattern: 'MAT-0001' }),
      column_('Material Name', '7.2', 'stored'),
      column_('Category', '7.2', 'stored', { allowedValues: ['Materials'], note: 'Office materials only. Components stay on COMPONENT_MASTER and have no unit (DEC-2026-12-10-001).' }),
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
      column_('Updated By', '7.2', 'stored'),
      column_('Active/Inactive', '10.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.activeInactive, note: 'Blank stays Active. Inactive keeps the row and blocks a new stock line (section 10.3).' })
    ]
  }),
  fieldedSheet_({
    name: 'COMPONENT_MASTER',
    group: 'Master data',
    planSection: '5',
    protection: DHPC_PROTECTION.master,
    primaryKey: ['Component Name'],
    headersAreComplete: false,
    note: 'DEC-2026-12-10-001 names the part. DEC-2026-12-14-001 counts it. A component has no unit of measurement. Category is Components. On Hand remains the usable mirror until a later lock replaces it. Usable and Damaged are the two balances. A blank Usable is not counted. Location is one typed place shared by both balances. Inactive rows stay and are hidden from new stock posts. This catalog addition is not a new Decision Log lock.',
    columns: [
      column_('Component Name', '5', 'stored', { primaryKey: true }),
      column_('Category', '7.3', 'stored', { allowedValues: ['Components'] }),
      column_('Notes', '5', 'stored', { optional: true }),
      column_('On Hand', '5', 'stored', { optional: true, note: 'Mirror of Usable once Usable is present. Blank means this part is not counted. A number, including 0, is the counted quantity.' }),
      column_('Usable', '5', 'stored', { optional: true, note: 'Counted good quantity. A blank Usable is not counted. Opening quantity is posted on the component form.' }),
      column_('Damaged', '5', 'stored', { optional: true, note: 'Counted damaged quantity. Starts at 0. Replaced and a storeroom transfer increase it. Disposal and a damaged count correction decrease it.' }),
      column_('Location', '5', 'stored', { optional: true, note: 'One typed place for the usable and damaged quantities. Create may set it. A quantity row does not change it. A later page edit overwrites it and writes no stock log line.' }),
      column_('Minimum', '5', 'stored', { optional: true }),
      column_('Active/Inactive', '10.3', 'stored', { optional: true, allowedValues: DHPC_FIXED_VALUES.activeInactive })
    ]
  }),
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
    note: 'Section 5.1 checklist by Kit Type + Version. Component Name is the checking-column part. The same parts apply to V1, V2, and V3. Material ID stays the optional stock link from section 5.2 and is blank until a part is linked. Required Yes means the part is on that kit and counts toward completion.',
    columns: [
      column_('Kit Type', '5.1', 'stored'),
      column_('Version', '5.1', 'stored'),
      column_('Material ID', '5.2', 'stored', { optional: true }),
      column_('Component Name', '5.1', 'stored', { optional: true }),
      column_('Required', '5.1', 'stored', { note: 'Yes marks a part the kit includes. Only those parts affect completion and overall condition. A blank cell on a part the kit does not include does not make the check Incomplete.' })
    ]
  }),
  fieldedSheet_({
    name: 'MATERIAL_CATEGORY_MASTER',
    group: 'Master data',
    planSection: '7.3',
    protection: DHPC_PROTECTION.master,
    primaryKey: ['Category'],
    headersAreComplete: false,
    note: 'DEC-2026-12-10-001. Active categories are Components and Materials. Components have no unit. Materials are office materials and have a unit. The section 7.3 names stay on this sheet as Inactive so older rows remain understandable.',
    columns: [
      column_('Category', '7.3', 'stored', { primaryKey: true }),
      column_('Kind', '7.3', 'stored'),
      column_('Unit of Measurement', '7.5', 'stored', { optional: true }),
      column_('Active/Inactive', '10.3', 'stored', { allowedValues: DHPC_FIXED_VALUES.activeInactive })
    ]
  }),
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
    note: 'Append-only. One system reference is shared by every line in a bulk movement, and each serial number has its own line (section 6.2). Previous and new physical location, assigned school, and assigned business partner are separate columns. Sold or Leased is stored on a delivery line (DEC-2026-12-11-002) and is blank on other movement types. The plan does not name a separate line primary key. The site posts nothing into this log.',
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
      column_('Sold or Leased', '6.3', 'stored', { optional: true, allowedValues: ['Sold', 'Leased', 'N/A'], note: 'Resulting Sold or Leased on a delivery (DEC-2026-12-11-002). Blank on other movement types.' }),
      column_('Reference Document', '6.2', 'stored', { optional: true }),
      column_('Expected Return Date', '6.4', 'stored', { optional: true, note: 'Optional for Borrowing movements (DEC-2026-12-10-003). Blank for other movement types.' }),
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
    note: 'One row per repair. Each locked part is a column and the cell stores the checking word. Code maps that word to Presence, Functionality, and Action. The human note stays on LEANBOT_REPAIR_LOG. Stock stays on MATERIALS_TRANSACTION_LOG. A checking upload does not post stock (DEC-2026-12-09-013).',
    columns: [
      column_('Transaction ID / Transaction Reference', '5.2', 'stored'),
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Arduino Nano', '5', 'stored', { optional: true }),
      column_('Left Servo', '5', 'stored', { optional: true }),
      column_('Right Servo', '5', 'stored', { optional: true }),
      column_('RGB LEDs', '5', 'stored', { optional: true }),
      column_('Ultrasonic Sensor HC-SR04', '5', 'stored', { optional: true }),
      column_('Stepper Motor Left', '5', 'stored', { optional: true }),
      column_('Stepper Motor Right', '5', 'stored', { optional: true }),
      column_('IR Sensors (8x) ITR20001/T', '5', 'stored', { optional: true }),
      column_('Bluetooth Module HC-05', '5', 'stored', { optional: true }),
      column_('Color & Gesture Sensor APDS-9960', '5', 'stored', { optional: true }),
      column_('Sound Sensor MAX4466', '5', 'stored', { optional: true }),
      column_('Gyro Sensor MPU6050', '5', 'stored', { optional: true }),
      column_('WiFi Module ESP-01S', '5', 'stored', { optional: true }),
      column_('Soil Moisture Sensor HW-390', '5', 'stored', { optional: true }),
      column_('Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)', '5', 'stored', { optional: true }),
      column_('Pulse Oximeter MAX30102', '5', 'stored', { optional: true }),
      column_('OLED Display SSD1306 128×64 I2C', '5', 'stored', { optional: true }),
      column_('Motion Detector HC-SR501', '5', 'stored', { optional: true }),
      column_('IOT Extension', '5', 'stored', { optional: true }),
      column_('Type C Converter', '5', 'stored', { optional: true }),
      column_('Download Cable', '5', 'stored', { optional: true }),
      column_('Red Remover', '5', 'stored', { optional: true }),
      column_('Power Bank', '5', 'stored', { optional: true }),
      column_('Main Board', '5', 'stored', { optional: true }),
      column_('Power Meter', '5', 'stored', { optional: true }),
      column_('Lithium Battery 3.2V', '5', 'stored', { optional: true }),
      column_('Power Button', '5', 'stored', { optional: true })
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
      column_('Visit Location', '6.3', 'stored', { optional: true }),
      column_('Outcome', '6.1', 'stored', { optional: true, allowedValues: ['succeeded', 'failed', 'stopTrying', 'leasedTakeOut'] }),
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
    name: 'COMPONENT_STOCK_LOG',
    group: 'Transaction database',
    planSection: '5',
    protection: DHPC_PROTECTION.log,
    primaryKey: [],
    headersAreComplete: false,
    note: 'DEC-2026-12-14-001. Append-only log for component On Hand. Change Type is Opening, Adjustment, Repair release, or Deactivate. Quantity Change is signed. A repair release is -1 for each Replaced or Added on a counted part. The row is not overwritten or deleted.',
    columns: [
      column_('Transaction Reference', '5', 'stored'),
      column_('Line ID', '5', 'stored'),
      column_('Date', '5', 'stored'),
      column_('Component Name', '5', 'stored'),
      column_('Change Type', '5', 'stored', { allowedValues: ['Opening', 'Adjustment', 'Repair release', 'Deactivate'] }),
      column_('Quantity Change', '5', 'stored'),
      column_('Previous On Hand', '5', 'stored'),
      column_('New On Hand', '5', 'stored'),
      column_('Processed By', '8.2', 'stored'),
      column_('Remarks', '5', 'stored', { optional: true }),
      column_('System Timestamp', '17', 'stored')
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

  fieldedSheet_({
    name: 'LEANBOT_INPUT',
    group: 'Input interfaces',
    planSection: '11',
    protection: DHPC_PROTECTION.input,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 11 bulk registration. Headers are the registration facts the form already collects, plus Year Arrived. This sheet is staging. It is not the inventory record.',
    columns: [
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Kit Type', '4.1', 'stored'),
      column_('Version', '4.1', 'stored'),
      column_('Year Arrived', '4.1', 'stored'),
      column_('Sold or Leased', '4.1', 'stored'),
      column_('Physical Location', '6.3', 'stored'),
      column_('Assigned School', '6.3', 'stored'),
      column_('Assigned Business Partner', '6.3', 'stored'),
      column_('Remarks', '4.1', 'stored', { optional: true })
    ]
  }),
  fieldedSheet_({
    name: 'LEANBOT_CHECKING_INPUT',
    group: 'Input interfaces',
    planSection: '11',
    protection: DHPC_PROTECTION.input,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 11 bulk checking. Headers match the checking workbook: identity columns, Outcome, Visit Location, then the locked component names, then Action Required and Remarks. Staging only.',
    columns: [
      column_('No.', '5', 'stored', { optional: true }),
      column_('Leanbot Serial No.', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Version', '4.1', 'stored'),
      column_('Outcome', '6.1', 'stored'),
      column_('Visit Location', '6.3', 'stored'),
      column_('Inspection by: [Name]', '5', 'stored', { optional: true }),
      column_('Arduino Nano', '5', 'stored', { optional: true }),
      column_('Left Servo', '5', 'stored', { optional: true }),
      column_('Right Servo', '5', 'stored', { optional: true }),
      column_('RGB LEDs', '5', 'stored', { optional: true }),
      column_('Ultrasonic Sensor HC-SR04', '5', 'stored', { optional: true }),
      column_('Stepper Motor Left', '5', 'stored', { optional: true }),
      column_('Stepper Motor Right', '5', 'stored', { optional: true }),
      column_('IR Sensors (8x) ITR20001/T', '5', 'stored', { optional: true }),
      column_('Bluetooth Module HC-05', '5', 'stored', { optional: true }),
      column_('Color & Gesture Sensor APDS-9960', '5', 'stored', { optional: true }),
      column_('Sound Sensor MAX4466', '5', 'stored', { optional: true }),
      column_('Gyro Sensor MPU6050', '5', 'stored', { optional: true }),
      column_('WiFi Module ESP-01S', '5', 'stored', { optional: true }),
      column_('Soil Moisture Sensor HW-390', '5', 'stored', { optional: true }),
      column_('Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)', '5', 'stored', { optional: true }),
      column_('Pulse Oximeter MAX30102', '5', 'stored', { optional: true }),
      column_('OLED Display SSD1306 128×64 I2C', '5', 'stored', { optional: true }),
      column_('Motion Detector HC-SR501', '5', 'stored', { optional: true }),
      column_('IOT Extension', '5', 'stored', { optional: true }),
      column_('Type C Converter', '5', 'stored', { optional: true }),
      column_('Download Cable', '5', 'stored', { optional: true }),
      column_('Red Remover', '5', 'stored', { optional: true }),
      column_('Power Bank', '5', 'stored', { optional: true }),
      column_('Main Board', '5', 'stored', { optional: true }),
      column_('Power Meter', '5', 'stored', { optional: true }),
      column_('Lithium Battery 3.2V', '5', 'stored', { optional: true }),
      column_('Power Button', '5', 'stored', { optional: true }),
      column_('Action Required (Auto)', '5', 'stored', { optional: true }),
      column_('Remarks', '5', 'stored', { optional: true })
    ]
  }),
  fieldedSheet_({
    name: 'LEANBOT_MOVEMENT_INPUT',
    group: 'Input interfaces',
    planSection: '11',
    protection: DHPC_PROTECTION.input,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 11 bulk movement staging. Headers are the movement facts the form collects. This sheet is not the movement log.',
    columns: [
      column_('Serial Number', '3.1', 'stored', { textFormat: 'text', idPattern: 'text' }),
      column_('Movement Type', '6.1', 'stored', { allowedValues: DHPC_FIXED_VALUES.movementType }),
      column_('Transaction Date', '6.2', 'stored', { optional: true }),
      column_('New Physical Location', '6.3', 'stored', { optional: true }),
      column_('New Assigned School', '6.3', 'stored', { optional: true }),
      column_('New Assigned Business Partner', '6.3', 'stored', { optional: true }),
      column_('Sold or Leased', '6.3', 'stored', { optional: true, allowedValues: ['Sold', 'Leased', 'N/A'], note: 'Delivery only. Blank on other movement types (DEC-2026-12-11-002).' }),
      column_('Reference Document', '6.2', 'stored', { optional: true }),
      column_('Remarks', '6.2', 'stored', { optional: true })
    ]
  }),
  fieldedSheet_({
    name: 'MATERIALS_INPUT',
    group: 'Input interfaces',
    planSection: '11',
    protection: DHPC_PROTECTION.input,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 11 bulk materials staging. Headers follow section 7.4. This sheet is not the transaction log. Components are not entered here because they have no unit of measurement.',
    columns: [
      column_('Material ID', '7.4', 'stored'),
      column_('Transaction Type', '7.4', 'stored', { allowedValues: DHPC_FIXED_VALUES.materialTransactionType }),
      column_('Quantity', '7.4', 'stored'),
      column_('Stock Bucket', '7.4', 'stored', { allowedValues: DHPC_FIXED_VALUES.stockBucket }),
      column_('Date', '7.4', 'stored', { optional: true }),
      column_('Received From / Released To', '7.4', 'stored', { optional: true }),
      column_('Remarks', '7.4', 'stored', { optional: true })
    ]
  }),

  fieldedSheet_({
    name: 'LEANBOT_INVENTORY_VIEW',
    group: 'Automated views',
    planSection: '12',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view (section 12). Columns are the section 4.1 inventory facts, including the three location facts in section 6.3. Created At and Created By stay on LEANBOT_MASTER. The plan does not call this a complete column list.',
    calculated: true,
    columns: [
      column_('Serial Number', '3.1', 'calculated', { textFormat: 'text', idPattern: 'text' }),
      column_('Kit Type ID', '4.1', 'calculated'),
      column_('Kit Type', '4.1', 'calculated'),
      column_('Version ID', '4.1', 'calculated'),
      column_('Version', '4.1', 'calculated'),
      column_('Model', '4.1', 'calculated'),
      column_('Acquisition Date', '4.1', 'calculated'),
      column_('Year Arrived', '4.1', 'calculated'),
      column_('Acquisition Reference', '4.1', 'calculated'),
      column_('Current Physical Location ID', '4.1', 'calculated'),
      column_('Assigned School ID', '4.1', 'calculated'),
      column_('Assigned Business Partner ID', '4.1', 'calculated'),
      column_('Sold or Leased', '4.1', 'calculated'),
      column_('Deployability', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.deployability }),
      column_('Current Status', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.currentStatus }),
      column_('Overall Condition', '4.3', 'calculated', { allowedValues: DHPC_FIXED_VALUES.overallCondition }),
      column_('Latest Completed Inspection Date', '4.1', 'calculated'),
      column_('Latest Inspection ID', '4.1', 'calculated'),
      column_('Repair Status', '4.1', 'calculated'),
      column_('Remarks', '4.1', 'calculated')
    ]
  }),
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
  fieldedSheet_({
    name: 'LEANBOT_DEFECTIVES_VIEW',
    group: 'Automated views',
    planSection: '12',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view. Rows are inventory rows whose Overall Condition is Defective (sections 4.3 and 12). Same columns as LEANBOT_INVENTORY_VIEW. The plan does not call this a complete column list.',
    calculated: true,
    columns: [
      column_('Serial Number', '3.1', 'calculated', { textFormat: 'text', idPattern: 'text' }),
      column_('Kit Type ID', '4.1', 'calculated'),
      column_('Kit Type', '4.1', 'calculated'),
      column_('Version ID', '4.1', 'calculated'),
      column_('Version', '4.1', 'calculated'),
      column_('Model', '4.1', 'calculated'),
      column_('Acquisition Date', '4.1', 'calculated'),
      column_('Year Arrived', '4.1', 'calculated'),
      column_('Acquisition Reference', '4.1', 'calculated'),
      column_('Current Physical Location ID', '4.1', 'calculated'),
      column_('Assigned School ID', '4.1', 'calculated'),
      column_('Assigned Business Partner ID', '4.1', 'calculated'),
      column_('Sold or Leased', '4.1', 'calculated'),
      column_('Deployability', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.deployability }),
      column_('Current Status', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.currentStatus }),
      column_('Overall Condition', '4.3', 'calculated', { allowedValues: DHPC_FIXED_VALUES.overallCondition }),
      column_('Latest Completed Inspection Date', '4.1', 'calculated'),
      column_('Latest Inspection ID', '4.1', 'calculated'),
      column_('Repair Status', '4.1', 'calculated'),
      column_('Remarks', '4.1', 'calculated')
    ]
  }),
  fieldedSheet_({
    name: 'LEANBOT_DEPLOYMENT_VIEW',
    group: 'Automated views',
    planSection: '12',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view of every registered Leanbot. Deployability, Current Status, and the three location facts stay separate (sections 4.2 and 6.3). Already Deployed includes a Sold kit that will not be repaired again. The plan does not call this a complete column list.',
    calculated: true,
    columns: [
      column_('Serial Number', '3.1', 'calculated', { textFormat: 'text', idPattern: 'text' }),
      column_('Kit Type', '4.1', 'calculated'),
      column_('Version', '4.1', 'calculated'),
      column_('Sold or Leased', '4.1', 'calculated'),
      column_('Deployability', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.deployability }),
      column_('Current Status', '4.2', 'calculated', { allowedValues: DHPC_FIXED_VALUES.currentStatus }),
      column_('Overall Condition', '4.3', 'calculated', { allowedValues: DHPC_FIXED_VALUES.overallCondition }),
      column_('Current Physical Location ID', '6.3', 'calculated'),
      column_('Assigned School ID', '6.3', 'calculated'),
      column_('Assigned Business Partner ID', '6.3', 'calculated')
    ]
  }),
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
  fieldedSheet_({
    name: 'TRANSACTION_HISTORY_VIEW',
    group: 'Automated views',
    planSection: '15.1',
    protection: DHPC_PROTECTION.view,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Calculated view of LEANBOT_MOVEMENT_LOG and MATERIALS_TRANSACTION_LOG. Users may view it without editing those logs (section 15.1). Transaction Status is Cancelled only when the reference is in the cancelled set. Inspection history is not in this view and is not exported (section 15.2). The plan does not call this a complete column list.',
    calculated: true,
    columns: [
      column_('Log', '15.1', 'calculated'),
      column_('Transaction Reference', '15.1', 'calculated'),
      column_('Line ID', '7.4', 'calculated'),
      column_('Transaction Type', '15.1', 'calculated'),
      column_('Transaction Date', '15.1', 'calculated'),
      column_('Serial Number', '3.1', 'calculated', { textFormat: 'text', idPattern: 'text' }),
      column_('Material ID', '7.4', 'calculated'),
      column_('Quantity', '7.4', 'calculated'),
      column_('Stock Bucket', '7.4', 'calculated'),
      column_('Previous Physical Location', '6.2', 'calculated'),
      column_('New Physical Location', '6.2', 'calculated'),
      column_('Previous Assigned School', '6.2', 'calculated'),
      column_('New Assigned School', '6.2', 'calculated'),
      column_('Previous Assigned Business Partner', '6.2', 'calculated'),
      column_('New Assigned Business Partner', '6.2', 'calculated'),
      column_('Received From / Released To', '7.4', 'calculated'),
      column_('Processed By', '15.1', 'calculated'),
      column_('Remarks', '15.1', 'calculated'),
      column_('System Timestamp', '6.2', 'calculated'),
      column_('Transaction Status', '15.1', 'calculated')
    ]
  }),

  fieldedSheet_({
    name: 'DASHBOARD',
    group: 'Reports',
    planSection: '13',
    protection: DHPC_PROTECTION.report,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Section 13 seven areas as rows: Section, Label, Detail, and Value. The sheet shows current inventory. Kit type, version, location, school, partner, condition, deployability, and status filters narrow the Leanbot rows. A date range does not change these counts. The plan does not list dashboard columns.',
    calculated: true,
    columns: [
      column_('Section', '13', 'calculated'),
      column_('Label', '13', 'calculated'),
      column_('Detail', '13', 'calculated'),
      column_('Value', '13', 'calculated')
    ]
  }),
  fieldedSheet_({
    name: 'MONTHLY_REPORT',
    group: 'Reports',
    planSection: '14',
    protection: DHPC_PROTECTION.report,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Latest monthly report display (sections 14.1 and 14.2). Replaced when a new run or a corrected run is saved. Chart series rows feed the Functional vs Defective and per-unit materials charts. The permanent copy is MONTHLY_SNAPSHOT. The plan does not list these columns.',
    columns: [
      column_('Month', '14.3', 'calculated'),
      column_('Report Kind', '14.3', 'calculated'),
      column_('Generated At', '14.3', 'calculated'),
      column_('Section', '14.1', 'calculated'),
      column_('Label', '14.1', 'calculated'),
      column_('Detail', '14.1', 'calculated'),
      column_('Value', '14.1', 'calculated'),
      column_('Unit', '14.1', 'calculated')
    ]
  }),
  fieldedSheet_({
    name: 'MONTHLY_SNAPSHOT',
    group: 'Reports',
    planSection: '14.3',
    protection: DHPC_PROTECTION.snapshot,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Permanent snapshots (section 14.3). An original month is appended once. A corrected report is appended and does not replace the original rows. Time zone is Asia/Manila. The plan does not list these columns.',
    columns: [
      column_('Month', '14.3', 'stored'),
      column_('Report Kind', '14.3', 'stored'),
      column_('Generated At', '14.3', 'stored'),
      column_('Section', '14.1', 'stored'),
      column_('Label', '14.1', 'stored'),
      column_('Detail', '14.1', 'stored'),
      column_('Value', '14.1', 'stored'),
      column_('Unit', '14.1', 'stored')
    ]
  }),
  fieldedSheet_({
    name: 'REPORT_HISTORY',
    group: 'Reports',
    planSection: '14.4',
    protection: DHPC_PROTECTION.snapshot,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Report generation history (sections 14.3 and 14.4). Failed retries are recorded here. USER_MASTER has no contact column, so a failed run is not emailed. The plan does not list these columns.',
    columns: [
      column_('Month', '14.3', 'stored'),
      column_('Report Kind', '14.3', 'stored'),
      column_('Generated At', '14.3', 'stored'),
      column_('Result', '14.3', 'stored'),
      column_('Attempt', '14.3', 'stored'),
      column_('Requested By', '14.3', 'stored'),
      column_('Note', '14.3', 'stored')
    ]
  }),

  fieldedSheet_({
    name: 'SYSTEM_CONFIG',
    group: 'System',
    planSection: '18',
    protection: DHPC_PROTECTION.system,
    primaryKey: ['Setting'],
    headersAreComplete: false,
    note: 'Section 18 settings the page and the reports already use. Setting and Value are the headings chosen so the tab can be read. Time zone Asia/Manila belongs to monthly reports (section 14.3).',
    columns: [
      column_('Setting', '18', 'stored', { primaryKey: true }),
      column_('Value', '18', 'stored')
    ]
  }),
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
  fieldedSheet_({
    name: 'BACKUP_HISTORY',
    group: 'System',
    planSection: '16',
    protection: DHPC_PROTECTION.snapshot,
    primaryKey: [],
    headersAreComplete: false,
    note: 'Sections 16 and 19. Records backup creation and restoration. Date/Time, Action, and Note are the headings chosen so the tab can be read. Backup itself is not part of step 2.',
    columns: [
      column_('Date/Time', '16', 'stored'),
      column_('Action', '16', 'stored'),
      column_('Note', '16', 'stored', { optional: true })
    ]
  })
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

/**
 * Plan 01 Phase D: protect every tab marked lockFromOrdinaryEdit in DHPC_SHEET_STRUCTURE.
 * Idempotent: skips tabs that already have a whole-sheet protection.
 * Uses strict protection (warningOnly = false) so only the owner / Apps Script can edit.
 */
function applySheetProtections() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var protectedNames = [];
  DHPC_SHEET_STRUCTURE.forEach(function (spec) {
    if (!spec.lockFromOrdinaryEdit) return;
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) return;
    var existing = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    if (existing && existing.length) return;
    var protection = sheet.protect().setDescription('DHPC Plan 01 Phase D: ' + spec.protectionIntent);
    protection.setWarningOnly(false);
    var me = Session.getEffectiveUser();
    protection.addEditor(me);
    protection.removeEditors(protection.getEditors());
    if (protection.canDomainEdit()) {
      protection.setDomainEdit(false);
    }
    protectedNames.push(spec.name);
  });
  return protectedNames;
}
