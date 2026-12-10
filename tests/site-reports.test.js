/**
 * Node tests for the monthly CSV and the checking-file parser.
 * Run from the repo root: node tests/site-reports.test.js
 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');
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
  assert(xml.indexOf('351023') === -1, 'the workbook does not copy a serial from the checking file');
  var oldHeader = bulk.columns.map(function (column) {
    if (column === 'Sound Sensor MAX4466') return 'Sound Sensor MAX4466 (A6)';
    if (column === 'Lithium Battery 3.2V') return 'Battery';
    return column;
  });
  var aliased = bulk.parseRepairCheckingCsv(csvLine(oldHeader) + '\n1,SAMPLE-LB-100,V2,Sample Tech,Working\n');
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
    cells[3] = 'Sample Tech A';
    cells[4] = i % 2 === 0 ? 'Added' : 'Working';
    cells[bulk.columns.length - 1] = 'Sample note ' + i;
    rows.push(csvLine(cells));
  }
  var parsed = bulk.parseRepairCheckingCsv(header + '\n' + rows.join('\n') + '\n');
  assert(parsed.ok && parsed.updates.length === 10, 'ten checking rows parse as one batch ' + JSON.stringify(parsed.errors || parsed));
  assert(parsed.updates[0].version === 'V1' && parsed.updates[1].version === 'V2', 'version comes from the cell');
  assert(parsed.updates[0].summary.indexOf('Arduino Nano: Working') !== -1, 'the notice names the part and the word');

  var ambiguous = bulk.parseRepairCheckingCsv(header + '\n1,SAMPLE-LB-100,V1,Sample Tech,Fixed/Replaced\n');
  assert(!ambiguous.ok && /Fixed\/Replaced/.test(ambiguous.errors[0]), 'Fixed/Replaced holds the file');

  var detected = bulk.parseRepairCheckingCsv(header + '\n1,SAMPLE-LB-100,,Sample Tech,Working\n');
  assert(!detected.ok && /not detected/.test(detected.errors[0]), 'a blank version is not detected');

  var wide = header + ',Extra Column\n1,SAMPLE-LB-100,V1,Sample Tech,Working,\n';
  var extra = bulk.parseRepairCheckingCsv(wide);
  assert(!extra.ok && /not on the checking template/.test(extra.errors[0]), 'an unknown column is rejected');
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
})();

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
  assert(xml.indexOf('Lists!$B$1:$B$3') !== -1, 'version dropdown points at the hidden list');
  assert(xml.indexOf('state="hidden"') !== -1, 'the choice list sheet is hidden');
  assert(xml.indexOf('SAMPLE-NEW') !== -1, 'a filled row is stored as text');
  return sheets.parse(registerBytes);
}).then(function (parsed) {
  assert(parsed.ok && parsed.rows.length === 1, 'a filled template parses one row ' + JSON.stringify(parsed));
  assert(parsed.rows[0]['Serial Number'] === 'SAMPLE-NEW', 'the serial round-trips');
  assert(parsed.rows[0]['Kit Type'] === 'IoT kit' && parsed.rows[0]['Version'] === 'V3', 'dropdown values round-trip');
  return sheets.parse(sheets.workbook({
    sheetName: 'Movement',
    columns: [{ header: 'Serial Number' }, { header: 'Movement Type', list: ['Pull-out'] }],
    notes: ['One row is one Leanbot.']
  }));
}).then(function (parsed) {
  assert(!parsed.ok && /no rows/.test(parsed.errors[0]), 'an empty movement template has no rows ' + JSON.stringify(parsed.errors || parsed));
  if (failed) {
    console.error(failed + ' failed, ' + passed + ' passed');
    process.exit(1);
  }
  console.log(passed + ' passed');
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
