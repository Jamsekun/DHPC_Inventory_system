/**
 * Node tests for the monthly CSV and the checking-file parser.
 * Run from the repo root: node tests/site-reports.test.js
 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');
var zlib = require('zlib');
var bulk = require('../site/js/repair-bulk.js');
var monthly = require('../site/js/monthly-report.js');
var sheets = require('../site/js/sheet-template.js');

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

(function templateAndParse() {
  var template = bulk.templateCsv();
  assert(template.indexOf('351023') === -1, 'the template does not copy a serial from the checking workbook');
  assert(template.indexOf('Leanbot Serial No.') !== -1, 'the template has the serial column');
  assert(template.indexOf('Arduino Nano') !== -1, 'the template has the ICA part columns');
  assert(template.indexOf('Lithium Battery 3.2V') !== -1, 'the template uses the locked battery name');
  var bytes = bulk.templateXlsx();
  assert(bytes[0] === 0x50 && bytes[1] === 0x4b, 'the checking download is an xlsx zip');
  var xml = Buffer.from(bytes).toString('latin1');
  assert(xml.indexOf('Leanbot Serial No.') !== -1, 'the workbook has the serial header');
  assert(xml.indexOf('dataValidation') !== -1, 'the workbook has dropdowns');
  assert(xml.indexOf('V1,V2,V3') !== -1, 'version dropdown is V1, V2, or V3');
  assert(xml.indexOf('Inspection Date') !== -1, 'the workbook has Inspection Date');
  assert(xml.indexOf('Type dd/mm/yyyy') !== -1, 'the checking note asks for dd/mm/yyyy');
  assert(xml.indexOf('Inspected') !== -1, 'the outcome list includes Inspected');
  var dated = bulk.parseRepairCheckingCsv('Leanbot Serial No.,Version,Inspection Date,Outcome *,Visit Location *,Remarks\n000001,V1,2026-03-15,Inspected,Black Box A,Looked over\n');
  assert(dated.ok && dated.updates[0].outcome === 'inspected' && dated.updates[0].inspectionDate === '2026-03-15', 'Inspected and Inspection Date parse ' + JSON.stringify(dated.errors || dated));
  var slashDate = bulk.parseRepairCheckingCsv('Leanbot Serial No.,Version,Inspection Date,Outcome *,Visit Location *,Remarks\n000001,V1,15/03/2026,Inspected,Black Box A,Looked over\n');
  assert(slashDate.ok && slashDate.updates[0].inspectionDate === '2026-03-15', 'a dd/mm/yyyy Inspection Date becomes yyyy-mm-dd ' + JSON.stringify(slashDate.errors || slashDate));
  var shortSlash = bulk.parseRepairCheckingCsv('Leanbot Serial No.,Version,Inspection Date,Outcome *,Visit Location *,Remarks\n000001,V1,5/3/2026,Inspected,Black Box A,Looked over\n');
  assert(shortSlash.ok && shortSlash.updates[0].inspectionDate === '2026-03-05', 'a d/m/yyyy Inspection Date becomes yyyy-mm-dd ' + JSON.stringify(shortSlash.errors || shortSlash));
  var badDate = bulk.parseRepairCheckingCsv('Leanbot Serial No.,Version,Inspection Date,Outcome *,Visit Location *\n000001,V1,32/13/2026,Inspected,Black Box A\n');
  assert(!badDate.ok && /dd\/mm\/yyyy/.test(badDate.errors[0]), 'an impossible Inspection Date holds the file ' + JSON.stringify(badDate.errors || badDate));
  var oldFile = bulk.parseRepairCheckingCsv('Leanbot Serial No.,Version,Outcome *,Visit Location *,Remarks\n000001,V1,Repaired (Functional),Black Box A,Cable\n');
  assert(oldFile.ok && oldFile.updates[0].inspectionDate === '' && oldFile.updates[0].outcome === 'succeeded', 'a file without Inspection Date still parses');
  assert(xml.indexOf('351023') === -1, 'the workbook does not copy a serial from the checking file');
  var oldHeader = bulk.columns.map(function (column) {
    if (column === 'Sound Sensor MAX4466') return 'Sound Sensor MAX4466 (A6)';
    if (column === 'Lithium Battery 3.2V') return 'Battery';
    return column;
  });
  var aliased = bulk.parseRepairCheckingCsv(csvLine(oldHeader) + '\n1,SAMPLE-LB-100,V2,,Repaired (Functional),Black Box A,Sample Tech,Working\n');
  assert(aliased.ok && aliased.updates[0].cells[0].component === 'Arduino Nano', 'older ICA headers still parse ' + JSON.stringify(aliased.errors || aliased));
  bulk.columns.forEach(function (column) {
    assert(template.indexOf(column) !== -1, 'template includes ' + column);
  });

  function csvLine(values) {
    return values.map(function (value) {
      var text = String(value == null ? '' : value);
      if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
      return text;
    }).join(',');
  }

  var header = csvLine(bulk.columns);
  var rows = [];
  var i;
  for (i = 1; i <= 10; i++) {
    var version = ['V1', 'V2', 'V3'][(i - 1) % 3];
    var cells = bulk.columns.map(function () { return ''; });
    cells[0] = String(i);
    cells[1] = 'SAMPLE-LB-' + (100 + i);
    cells[2] = version;
    cells[3] = '2026-03-15';
    cells[4] = 'Failed visit (stays Under Repair / Defective)';
    cells[5] = 'Black Box A';
    cells[6] = 'Sample Tech A';
    cells[7] = i % 2 === 0 ? 'Added' : 'Working';
    cells[bulk.columns.length - 1] = 'Sample note ' + i;
    rows.push(csvLine(cells));
  }
  var parsed = bulk.parseRepairCheckingCsv(header + '\n' + rows.join('\n') + '\n');
  assert(parsed.ok && parsed.updates.length === 10, 'ten checking rows parse as one batch ' + JSON.stringify(parsed.errors || parsed));
  assert(parsed.updates[0].version === 'V1' && parsed.updates[1].version === 'V2', 'version comes from the cell');
  assert(parsed.updates[0].summary.indexOf('Arduino Nano: Working') !== -1, 'the notice names the part and the word');

  var ambiguous = bulk.parseRepairCheckingCsv(header + '\n1,SAMPLE-LB-100,V1,,Repaired (Functional),Black Box A,Sample Tech,Fixed/Replaced\n');
  assert(!ambiguous.ok && /Fixed\/Replaced/.test(ambiguous.errors[0]), 'Fixed/Replaced holds the file');

  var detected = bulk.parseRepairCheckingCsv(header + '\n1,SAMPLE-LB-100,,,Repaired (Functional),Black Box A,Sample Tech,Working\n');
  assert(!detected.ok && /not detected/.test(detected.errors[0]), 'a blank version is not detected');

  var missingOutcome = bulk.parseRepairCheckingCsv(header + '\n1,SAMPLE-LB-100,V1,,,Black Box A,Sample Tech,Working\n');
  assert(!missingOutcome.ok && /Outcome/.test(missingOutcome.errors[0]), 'a row missing Outcome is rejected');

  var wide = header + ',Extra Column\n1,SAMPLE-LB-100,V1,,Repaired (Functional),Black Box A,Sample Tech,Working,\n';
  var extra = bulk.parseRepairCheckingCsv(wide);
  assert(!extra.ok && /not on the checking template/.test(extra.errors[0]), 'an unknown column is rejected');
})();

(function checklistDisplay() {
  var blob = '12/10/2026: Arduino Nano: Missing; Left Servo: Present; RGB LEDs: Working. Remarks: cable reseated';
  var parsed = bulk.parseChecklistRemark(blob);
  assert(parsed.checklist && parsed.parts.length === 3, 'a remarks blob splits into parts');
  assert(parsed.note === 'cable reseated', 'the human note is kept');
  var view = bulk.checklistView(parsed.parts, parsed.note);
  assert(view.issue.indexOf('Missing: Arduino Nano') === 0, 'missing parts lead the line');
  assert(view.issue.indexOf('Left Servo') === -1 && view.issue.indexOf('RGB LEDs') === -1, 'present parts are not named');
  assert(view.issue.indexOf('2 present') !== -1, 'present parts are a count');
  assert(view.timelineNote === 'cable reseated' && view.partsLine === view.issue, 'history keeps the note and the short list apart');
  var earlier = bulk.shapeCheckingDisplay('Earlier sample note\n' + blob, []);
  assert(earlier.note.indexOf('Earlier sample note') !== -1 && earlier.note.indexOf('cable reseated') !== -1, 'an older note stays with the human remark');
  assert(earlier.issue.indexOf('Arduino Nano: Missing') === -1, 'the shaped issue is not the raw sentence');
})();

(function monthlyCsv() {
  var csv = monthly.buildMonthlyReportCsv({
    leanbots: [
      { serialNumber: 'SAMPLE-LB-001', kitType: 'Standard Kit', version: 'V1' },
      { serialNumber: 'SAMPLE-LB-002', kitType: 'Advanced kit', version: 'V2' }
    ],
    repairs: [
      { status: 'Fixed' },
      { status: 'In progress' }
    ],
    inventory: [
      { category: 'Motors', qty: 0, reorder: 4 }
    ]
  }, new Date('2026-12-09T00:00:00.000Z'));
  assert(csv.indexOf('Month,Report Kind,Generated At,Section,Label,Detail,Value,Unit') === 0, 'CSV uses the monthly report columns');
  assert(csv.indexOf('Sample') !== -1, 'the report kind says Sample');
  assert(csv.indexOf('Standard Kit V1') !== -1, 'kit type and version are counted');
  assert(csv.indexOf('does not write MONTHLY_REPORT') !== -1, 'the CSV says it does not write the sheet');
  assert(csv.indexOf('Deliveries') === -1, 'the CSV does not invent a delivery total');
  assert(csv.indexOf('Available and complete') !== -1, 'the CSV includes the available and complete count');
  var preview = monthly.previewMonthlyReport({
    leanbots: [
      { kitType: 'Standard Kit', version: 'V2', overallCondition: 'Functional', deployability: 'Deployable' },
      { kitType: 'Standard Kit', version: 'V2', overallCondition: 'Functional', deployability: 'Already Deployed' },
      { kitType: 'IoT kit', version: 'V3', overallCondition: 'Defective', deployability: 'Not Deployable' },
      { kitType: 'IoT kit', version: 'V3', overallCondition: 'Incomplete', deployability: 'Already Deployed' }
    ]
  });
  assert(preview.functional === 2 && preview.rows.length === 1 && preview.rows[0].count === 2, 'available and complete keeps Functional units only');
  assert(preview.defective === 1 && preview.incomplete === 1, 'defective and incomplete are left out of the available count');
  assert(preview.deployableComplete === 1, 'deployable and complete is counted separately');
  assert(monthly.filename(new Date('2026-12-09T00:00:00.000Z')) === 'dhpc-monthly-report-2026-12.csv', 'the download name is the report month');
})();

(function repairBulkRoute() {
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
    RegExp: RegExp
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'WebApp.gs'), 'utf8'), context, { filename: 'WebApp.gs' });
  var seen = null;
  var routed = context.routeWebAppPost_({
    action: 'repairBulk',
    data: { processedBy: 'Sample Tech', lines: [{ serialNumber: 'SAMPLE-LB-100' }] }
  }, {
    repairBulk: function (data) {
      seen = data;
      return { ok: true, updated: [{ serialNumber: 'SAMPLE-LB-100' }] };
    }
  });
  assert(routed.ok && seen.lines.length === 1, 'repairBulk routes to the local handler');
  assert(context.WEB_APP_ACTIONS_.repairBulk === 'postLeanbotRepairBulk', 'the action name is postLeanbotRepairBulk');
  assert(context.WEB_APP_ACTIONS_.materials === 'postMaterialsTransactions', 'materials routes to postMaterialsTransactions');
  assert(context.WEB_APP_ACTIONS_.componentStock === 'postComponentStock', 'componentStock routes to postComponentStock');
  var materialsRouted = context.routeWebAppPost_({
    action: 'materials',
    data: { lines: [{ materialId: 'MAT-1' }] }
  }, {
    materials: function (data) { return { ok: true, lines: data.lines.length }; }
  });
  assert(materialsRouted.ok && materialsRouted.lines === 1, 'materials routes to the local handler');
  var componentRouted = context.routeWebAppPost_({
    action: 'componentStock',
    data: { mode: 'create', componentName: 'Clip' }
  }, {
    componentStock: function (data) { return { ok: true, mode: data.mode }; }
  });
  assert(componentRouted.ok && componentRouted.mode === 'create', 'componentStock routes to the local handler');
  var reader = context.readBoundSheet_.toString();
  assert(reader.indexOf("table_('LEANBOT_MASTER')") !== -1, 'the sheet read lists LEANBOT_MASTER');
  assert(reader.indexOf("table_('INSPECTION_COMPONENT_DETAILS')") !== -1, 'the sheet read lists component rows');
  assert(reader.indexOf('LEANBOT_INVENTORY_VIEW') === -1, 'the sheet read does not list the inventory view');
})();

function zipSheets(parts) {
  function utf8(text) { return Buffer.from(text, 'utf8'); }
  var files = parts.map(function (part) {
    return { name: part.name, data: zlib.deflateRawSync(utf8(part.xml)) };
  });
  var locals = [];
  var central = [];
  var offset = 0;
  files.forEach(function (file) {
    var name = utf8(file.name);
    var data = file.data;
    var local = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04, 20, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.alloc(8),
      Buffer.from([name.length, 0, 0, 0]),
      name,
      data
    ]);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    locals.push(local);
    var centralRow = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x01, 0x02, 20, 0, 20, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.alloc(8),
      Buffer.from([name.length, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.alloc(4),
      name
    ]);
    centralRow.writeUInt32LE(data.length, 20);
    centralRow.writeUInt32LE(data.length, 24);
    centralRow.writeUInt32LE(offset, 42);
    central.push(centralRow);
    offset += local.length;
  });
  var centralBytes = Buffer.concat(central);
  var end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat(locals.concat([centralBytes, end]));
}

function deflatedSheet(rows) {
  function utf8(text) { return Buffer.from(text, 'utf8'); }
  function xmlEscape(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  var body = rows.map(function (row, index) {
    var line = index + 2;
    return '<row r="' + line + '"><c r="A' + line + '" t="inlineStr"><is><t>' + xmlEscape(row[0]) + '</t></is></c><c r="B' + line + '" t="inlineStr"><is><t>' + xmlEscape(row[1]) + '</t></is></c></row>';
  }).join('');
  var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Serial Number</t></is></c><c r="B1" t="inlineStr"><is><t>Kit Type</t></is></c></row>' + body + '</sheetData></worksheet>';
  var files = [
    { name: 'xl/worksheets/sheet1.xml', data: zlib.deflateRawSync(utf8(sheet)) }
  ];
  var locals = [];
  var central = [];
  var offset = 0;
  files.forEach(function (file) {
    var name = utf8(file.name);
    var data = file.data;
    var local = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04, 20, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.alloc(8),
      Buffer.from([name.length, 0, 0, 0]),
      name,
      data
    ]);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    locals.push(local);
    var centralRow = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x01, 0x02, 20, 0, 20, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.alloc(8),
      Buffer.from([name.length, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.alloc(4),
      name
    ]);
    centralRow.writeUInt32LE(data.length, 20);
    centralRow.writeUInt32LE(data.length, 24);
    centralRow.writeUInt32LE(offset, 42);
    central.push(centralRow);
    offset += local.length;
  });
  var centralBytes = Buffer.concat(central);
  var end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat(locals.concat([centralBytes, end]));
}

bulk.parseRepairCheckingFile(bulk.templateXlsx()).then(function (parsed) {
  assert(!parsed.ok && /no Leanbot rows/.test(parsed.errors[0]), 'an empty workbook has headers and no serials ' + JSON.stringify(parsed.errors || parsed));
  var registerBytes = sheets.workbook({
    sheetName: 'Register',
    columns: [
      { header: 'Serial Number' },
      { header: 'Kit Type', list: ['Standard Kit', 'IoT kit'] },
      { header: 'Version', list: ['V1', 'V2', 'V3'] }
    ],
    notes: ['One row is one new Leanbot.'],
    rows: [['SAMPLE-NEW', 'IoT kit', 'V3']]
  });
  var xml = Buffer.from(registerBytes).toString('latin1');
  assert(registerBytes[0] === 0x50 && registerBytes[1] === 0x4b, 'the register template is an xlsx zip');
  assert(xml.indexOf('dataValidation') !== -1, 'the register template has dropdowns');
  assert(xml.indexOf('<dimension') < xml.indexOf('<sheetViews'), 'Excel keeps cells only when dimension comes before the sheet view');
  assert(xml.indexOf('<cols>') !== -1 && xml.indexOf('width="15"') !== -1, 'header columns are wide enough to read');
  var hosted = fs.readFileSync(path.join(__dirname, '../site/templates/leanbot-register-template.xlsx'));
  assert(hosted[0] === 0x50 && hosted[1] === 0x4b, 'the hosted register template is an xlsx file');
  assert(xml.indexOf('Lists!$B$1:$B$3') !== -1, 'version dropdown points at the hidden list');
  assert(xml.indexOf('state="hidden"') !== -1, 'the choice list sheet is hidden');
  assert(xml.indexOf('SAMPLE-NEW') !== -1, 'a filled row is stored as text');
  return sheets.parse(registerBytes);
}).then(function (parsed) {
  assert(parsed.ok && parsed.rows.length === 1, 'a filled template parses one row ' + JSON.stringify(parsed));
  assert(parsed.rows[0]['Serial Number'] === 'SAMPLE-NEW', 'the serial round-trips');
  assert(parsed.rows[0]['Kit Type'] === 'IoT kit' && parsed.rows[0]['Version'] === 'V3', 'dropdown values round-trip');
  return sheets.parse(sheets.workbook({
    sheetName: 'Register',
    columns: [{ header: 'Serial Number' }, { header: 'Kit Type', list: ['IoT kit'] }],
    rows: [['000000', 'IoT kit'], ['000001', 'IoT kit']]
  }));
}).then(function (parsed) {
  assert(parsed.ok && parsed.rows.length === 2, 'leading-zero serials parse ' + JSON.stringify(parsed));
  assert(parsed.rows[0]['Serial Number'] === '000000' && parsed.rows[1]['Serial Number'] === '000001', 'zeros stay on the serial');
  return sheets.parse(deflatedSheet([['000000', 'IoT kit']]));
}).then(function (parsed) {
  assert(parsed.ok && parsed.rows[0]['Serial Number'] === '000000', 'a compressed Excel file still returns the text serial ' + JSON.stringify(parsed));
  var shared = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Leanbot Serial No.</t></si><si><t>Version</t></si><si><t>Outcome *</t></si><si><t>Visit Location *</t></si><si><t>Remarks</t></si><si><t>000000</t></si><si><t>V1</t></si><si><t>Repaired (Functional)</t></si><si><t>Black Box A</t></si><si><t>Sample note</t></si></sst>';
  var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row>' +
    '<row r="3"><c r="A3" t="s"><v>5</v></c><c r="B3" t="s"><v>6</v></c><c r="C3" t="s"><v>7</v></c><c r="D3" t="s"><v>8</v></c><c r="E3" t="s"><v>9</v></c></row>' +
    '</sheetData></worksheet>';
  return bulk.parseRepairCheckingFile(zipSheets([
    { name: 'xl/sharedStrings.xml', xml: shared },
    { name: 'xl/worksheets/sheet1.xml', xml: sheet }
  ]));
}).then(function (parsed) {
  assert(parsed.ok && parsed.updates.length === 1, 'a compressed checking file reads shared strings ' + JSON.stringify(parsed.errors || parsed));
  assert(parsed.updates[0].serialNumber === '000000' && parsed.updates[0].version === 'V1', 'the checking serial stays text');
  assert(parsed.updates[0].summary.indexOf('Sample note') !== -1, 'the checking remark comes from the shared string');
  return sheets.parse(sheets.workbook({
    sheetName: 'Movement',
    columns: [{ header: 'Serial Number' }, { header: 'Movement Type', list: ['Pull-out'] }],
    notes: ['One row is one Leanbot.']
  }));
}).then(function (parsed) {
  assert(!parsed.ok && /no rows/.test(parsed.errors[0]), 'an empty movement template has no rows ' + JSON.stringify(parsed.errors || parsed));
  var hostedRegister = fs.readFileSync(path.join(__dirname, '../site/templates/leanbot-register-template.xlsx'));
  var hostedMove = fs.readFileSync(path.join(__dirname, '../site/templates/leanbot-movement-template.xlsx'));
  var hostedCheck = fs.readFileSync(path.join(__dirname, '../site/templates/leanbot-repair-checking.xlsx'));
  return Promise.all([
    sheets.parse(hostedRegister),
    sheets.parse(hostedMove),
    bulk.parseRepairCheckingFile(hostedCheck)
  ]);
}).then(function (hosted) {
  assert(!hosted[0].ok && /no rows/.test(hosted[0].errors[0]), 'the hosted register file has headers and no rows ' + JSON.stringify(hosted[0]));
  assert(!hosted[1].ok && /no rows/.test(hosted[1].errors[0]), 'the hosted movement file has headers and no rows ' + JSON.stringify(hosted[1]));
  assert(!hosted[2].ok && /no Leanbot rows/.test(hosted[2].errors[0]), 'the hosted checking file has headers and no serials ' + JSON.stringify(hosted[2]));
  if (failed) {
    console.error(failed + ' failed, ' + passed + ' passed');
    process.exit(1);
  }
  console.log(passed + ' passed');
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
