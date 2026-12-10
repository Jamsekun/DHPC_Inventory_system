/**
 * Views, dashboard, monthly snapshots, search, and export (sections 12–15).
 *
 * refreshCalculatedViews_ rewrites calculated sheets from masters and logs.
 * It appends missing pending serials and does not clear PENDING_SERIAL_REVIEW.
 * Search reads history and does not write the logs.
 *
 * generateMonthlyReport, runMonthlyReportCheck, installMonthlyReportTrigger,
 * and the Excel and PDF exports refuse every spreadsheet except
 * DHPC_INVENTORY_SPREADSHEET_ID. None of those functions run from this file.
 * Installing the trigger and writing a snapshot still wait for an explicit yes.
 *
 * The daily trigger uses the Apps Script project's timezone at hour 23.
 * Set that timezone to Asia/Manila. The month itself is chosen by the
 * Manila deadline, including when the trigger runs late.
 *
 * This file does not call ensureSheetStructure and does not protect ranges.
 */

function refreshViews() {
  return runUnderLeanbotLock_(function (store) {
    return refreshCalculatedViews_(store, {});
  });
}

function previewDashboard(filters) {
  return runUnderLeanbotLock_(function (store) {
    return { ok: true, rows: dashboardRows_(readViewSource_(store, {}), filters || {}) };
  });
}

function searchTransactions(request) {
  return runUnderLeanbotLock_(function (store) {
    return searchTransactionsResult_(store, request || {});
  });
}

function generateMonthlyReport(request) {
  var gate = namedInventorySpreadsheet_();
  if (!gate.ok) return gate;
  return runUnderLeanbotLock_(function (store) {
    var result = commitMonthlyReport_(store, request || {});
    if (!result.ok || result.alreadyExists) return result;
    try {
      result.charts = attachMonthlyCharts_(gate.spreadsheet);
    } catch (error) {
      result.charts = { ok: false, message: String(error && error.message ? error.message : error) };
    }
    return result;
  });
}

function runMonthlyReportCheck() {
  var gate = namedInventorySpreadsheet_();
  if (!gate.ok) return gate;
  return runUnderLeanbotLock_(function (store) {
    return recoverMonthlyReports_(store, { requestedBy: 'Monthly trigger' });
  });
}

function installMonthlyReportTrigger() {
  var gate = namedInventorySpreadsheet_();
  if (!gate.ok) return gate;
  var triggers = ScriptApp.getProjectTriggers();
  var exists = false;
  triggers.forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'runMonthlyReportCheck') exists = true;
  });
  if (!exists) {
    ScriptApp.newTrigger('runMonthlyReportCheck').timeBased().everyDays(1).atHour(23).create();
  }
  return { ok: true, installed: !exists };
}

function exportMasterData(request) {
  return exportWorkbook_(request, 'masters');
}

function exportTransactionHistory(request) {
  return exportWorkbook_(request, 'transactions');
}

function exportMonthlyReportPdf() {
  var gate = namedInventorySpreadsheet_();
  if (!gate.ok) return gate;
  var source = gate.spreadsheet.getSheetByName('MONTHLY_REPORT');
  if (!source || source.getLastRow() < 2) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'MONTHLY_REPORT has no generated rows to export.')] };
  }
  var title = 'DHPC Monthly Report ' + manilaDateKey_(new Date());
  var temp = SpreadsheetApp.create(title);
  var copied = source.copyTo(temp);
  copied.setName('Monthly Report');
  temp.getSheets().forEach(function (sheet) {
    if (sheet.getSheetId() !== copied.getSheetId()) temp.deleteSheet(sheet);
  });
  var blob = temp.getAs('application/pdf').setName(title + '.pdf');
  var file = DriveApp.createFile(blob);
  DriveApp.getFileById(temp.getId()).setTrashed(true);
  return { ok: true, fileId: file.getId(), fileName: title + '.pdf' };
}

function exportWorkbook_(request, kind) {
  var gate = namedInventorySpreadsheet_();
  if (!gate.ok) return gate;
  return runUnderLeanbotLock_(function (store) {
    var body = request || {};
    body.kind = kind;
    var built = commitExport_(store, body);
    if (!built.ok) return built;
    var saved = saveWorkbookFile_(built.workbook);
    saved.requestedBy = built.requestedBy;
    saved.exportedAt = built.exportedAt;
    return saved;
  });
}

function namedInventorySpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss || ss.getId() !== DHPC_INVENTORY_SPREADSHEET_ID) {
    return {
      ok: false,
      errors: [leanbotError_('', 'WRONG_SPREADSHEET', 'Reports, snapshots, and exports run only on the named inventory spreadsheet.')]
    };
  }
  return { ok: true, spreadsheet: ss };
}

function refreshCalculatedViews_(store, meta) {
  meta = meta || {};
  if (typeof refreshMaterialsCalculated_ === 'function') {
    var materials = refreshMaterialsCalculated_(store, meta.user ? { user: meta.user, now: meta.now } : null);
    if (!materials.ok) return materials;
  }
  var missing = missingSheetHeaders_(store, viewHeaderChecks_());
  if (missing.length) return missingColumnResult_(missing);
  var source = readViewSource_(store, meta);
  var views = [
    ['LEANBOT_INVENTORY_VIEW', leanbotInventoryRows_(source.leanbots)],
    ['LEANBOT_DEFECTIVES_VIEW', leanbotDefectivesRows_(source.leanbots)],
    ['LEANBOT_DEPLOYMENT_VIEW', leanbotDeploymentRows_(source.leanbots)]
  ];
  var index;
  for (index = 0; index < views.length; index++) {
    var replaced = store.replaceRows(views[index][0], views[index][1]);
    if (!replaced.ok) return missingColumnResult_(replaced.missing);
  }
  var gaps = pendingSerialGaps_(source);
  if (gaps.length) {
    var appended = store.appendObjects('PENDING_SERIAL_REVIEW', gaps);
    if (!appended.ok) return missingColumnResult_(appended.missing);
    source.pending = source.pending.concat(gaps);
  }
  var history = store.replaceRows('TRANSACTION_HISTORY_VIEW', transactionHistoryRows_(source));
  if (!history.ok) return missingColumnResult_(history.missing);
  var dashboard = store.replaceRows('DASHBOARD', dashboardRows_(source, meta.filters || {}));
  if (!dashboard.ok) return missingColumnResult_(dashboard.missing);
  return { ok: true, pendingAdded: gaps.map(function (row) { return row['Serial Number']; }) };
}

function cancelledReferences_(store, meta) {
  var fromAudit = typeof auditCancelledMap_ === 'function'
    ? auditCancelledMap_(sheetValues_(store, 'AUDIT_LOG'))
    : {};
  var cancelled = cancelledMap_(meta && meta.cancelledReferences);
  Object.keys(fromAudit).forEach(function (key) { cancelled[key] = true; });
  return cancelled;
}

function readViewSource_(store, meta) {
  meta = meta || {};
  return {
    leanbots: sheetValues_(store, 'LEANBOT_MASTER'),
    movements: sheetValues_(store, 'LEANBOT_MOVEMENT_LOG'),
    inspections: sheetValues_(store, 'LEANBOT_INSPECTION_LOG'),
    components: sheetValues_(store, 'INSPECTION_COMPONENT_DETAILS'),
    repairs: sheetValues_(store, 'LEANBOT_REPAIR_LOG'),
    materials: sheetValues_(store, 'MATERIALS_MASTER'),
    materialTransactions: sheetValues_(store, 'MATERIALS_TRANSACTION_LOG'),
    pending: sheetValues_(store, 'PENDING_SERIAL_REVIEW'),
    cancelled: cancelledReferences_(store, meta),
    gapUser: meta.user || '',
    gapAt: meta.now || store.now()
  };
}

function sheetValues_(store, name) {
  return store.listRows(name).map(function (row) { return row.values; });
}

function searchTransactionsResult_(store, request) {
  var source = readViewSource_(store, request || {});
  return { ok: true, rows: searchHistory_(transactionHistoryRows_(source), request || {}) };
}

function commitMonthlyReport_(store, request) {
  request = request || {};
  var now = request.now ? new Date(request.now) : store.now();
  if (isNaN(now.getTime())) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Generated At is not a valid date.')] };
  }
  var requestedBy = String(request.requestedBy || '').trim();
  if (requestedBy !== 'Monthly trigger') {
    var user = findActiveUser_(buildLeanbotContext_(store), requestedBy);
    if (!user.ok) return { ok: false, errors: [user.error] };
    requestedBy = user.user.displayName;
  }
  var month = parseMonthKey_(request.month || latestCompletedMonth_(now));
  if (!month) return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Month must be YYYY-MM.')] };
  if (manilaMonthStart_(month.year, month.month).getTime() > now.getTime()) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'That month has not started.')] };
  }
  var missing = missingSheetHeaders_(store, monthlyHeaderChecks_());
  if (missing.length) return missingColumnResult_(missing);
  var exists = originalMonths_(store).indexOf(month.key) !== -1;
  var kind = request.corrected && exists ? 'Corrected' : 'Original';
  if (kind === 'Original' && exists) {
    return { ok: true, alreadyExists: true, month: month.key, reportKind: 'Original' };
  }
  var source = readViewSource_(store, request);
  source.priorSnapshots = sheetValues_(store, 'MONTHLY_SNAPSHOT');
  var built = buildMonthlyReport_(source, month.key, now, kind);
  if (!built.ok) return built;
  var attempts = Number(request.attempts);
  if (!isFinite(attempts) || attempts < 1) attempts = 3;
  var last = null;
  var attempt;
  for (attempt = 1; attempt <= attempts; attempt++) {
    last = writeMonthlySnapshot_(store, built, attempt, requestedBy, attempt === attempts);
    if (last.ok) return last;
  }
  return last;
}

function recoverMonthlyReports_(store, request) {
  request = request || {};
  var now = request.now ? new Date(request.now) : store.now();
  var due = monthsToRecover_(now, originalMonths_(store));
  var results = [];
  var index;
  for (index = 0; index < due.length; index++) {
    var result = commitMonthlyReport_(store, {
      month: due[index],
      requestedBy: request.requestedBy || 'Monthly trigger',
      cancelledReferences: request.cancelledReferences || [],
      now: now,
      attempts: request.attempts
    });
    results.push(result);
    if (!result.ok) return { ok: false, months: due, results: results, errors: result.errors };
  }
  return { ok: true, months: due, results: results };
}

function writeMonthlySnapshot_(store, built, attempt, requestedBy, lastAttempt) {
  var reportRows = built.rows.concat(built.chartRows);
  var replaced = store.replaceRows('MONTHLY_REPORT', reportRows);
  if (!replaced.ok) {
    recordMonthlyFailure_(store, built, attempt, requestedBy, lastAttempt);
    return missingColumnResult_(replaced.missing);
  }
  var appended = store.appendObjects('MONTHLY_SNAPSHOT', built.rows);
  if (!appended.ok) {
    recordMonthlyFailure_(store, built, attempt, requestedBy, lastAttempt);
    return missingColumnResult_(appended.missing);
  }
  var note = built.reportKind === 'Corrected'
    ? 'Corrected snapshot appended beside the original.'
    : 'Original snapshot appended.';
  var history = store.appendObjects('REPORT_HISTORY', [
    historyRow_(built.month, built.reportKind, built.generatedAt, 'Generated', attempt, requestedBy, note)
  ]);
  if (!history.ok) return missingColumnResult_(history.missing);
  return {
    ok: true,
    month: built.month,
    reportKind: built.reportKind,
    generatedAt: built.generatedAt.toISOString(),
    attempt: attempt,
    alreadyExists: false
  };
}

function recordMonthlyFailure_(store, built, attempt, requestedBy, lastAttempt) {
  var note = lastAttempt
    ? 'All retries failed. No designated contact is stored on USER_MASTER, so no notification was sent.'
    : 'Retrying.';
  store.appendObjects('REPORT_HISTORY', [
    historyRow_(built.month, built.reportKind, built.generatedAt, 'Failed', attempt, requestedBy, note)
  ]);
}

function originalMonths_(store) {
  var seen = {};
  sheetValues_(store, 'MONTHLY_SNAPSHOT').forEach(function (row) {
    if (row['Report Kind'] === 'Original' && row['Month']) seen[row['Month']] = true;
  });
  return Object.keys(seen).sort();
}

function commitExport_(store, request) {
  request = request || {};
  var kind = String(request.kind || '').trim();
  if (kind === 'inspection' || kind === 'materials-stock') {
    return {
      ok: false,
      errors: [leanbotError_('', 'VALIDATION', 'Inspection history and materials stock reports stay inside the sheet. They are not exported (section 15.2).')]
    };
  }
  var user = findActiveUser_(buildLeanbotContext_(store), request.processedBy);
  if (!user.ok) return { ok: false, errors: [user.error] };
  var now = request.now ? new Date(request.now) : store.now();
  var workbook;
  var record;
  if (kind === 'transactions') {
    var found = searchTransactionsResult_(store, request);
    workbook = transactionExportWorkbook_(found.rows, now);
    record = 'Transaction history';
  } else if (kind === 'masters') {
    var sheets = {};
    EXPORT_MASTER_SHEETS.forEach(function (pair) {
      sheets[pair[1]] = { headers: store.headers(pair[1]), rows: sheetValues_(store, pair[1]) };
    });
    workbook = masterExportWorkbook_(sheets, now);
    record = 'Master data';
  } else {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Export kind must be masters or transactions.')] };
  }
  var audit = {
    'User': user.user.displayName,
    'Date/Time': now,
    'Action': 'Export',
    'Affected Record': record,
    'Previous Value': '',
    'New Value': workbook.fileName,
    'Reason': ''
  };
  var missing = missingSheetHeaders_(store, [{ sheet: 'AUDIT_LOG', keys: Object.keys(audit) }]);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = store.appendObjects('AUDIT_LOG', [audit]);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  var movementCount = store.listRows('LEANBOT_MOVEMENT_LOG').length;
  var materialCount = store.listRows('MATERIALS_TRANSACTION_LOG').length;
  return {
    ok: true,
    workbook: workbook,
    requestedBy: user.user.displayName,
    exportedAt: now.toISOString(),
    movementRows: movementCount,
    materialRows: materialCount
  };
}

function saveWorkbookFile_(workbook) {
  var created = SpreadsheetApp.create(workbook.fileName);
  workbook.sheets.forEach(function (spec, index) {
    var sheet = index === 0 ? created.getSheets()[0] : created.insertSheet(spec.name);
    if (index === 0) sheet.setName(spec.name);
    if (!spec.headers.length) return;
    sheet.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers]);
    spec.headers.forEach(function (header, column) {
      if (header === 'Serial Number' || header === 'User ID') {
        sheet.getRange(1, column + 1, Math.max(spec.rows.length + 1, 1), 1).setNumberFormat('@');
      }
    });
    if (!spec.rows.length) return;
    var grid = spec.rows.map(function (row) {
      return spec.headers.map(function (header) {
        return Object.prototype.hasOwnProperty.call(row, header) ? row[header] : '';
      });
    });
    sheet.getRange(2, 1, grid.length, spec.headers.length).setValues(grid);
  });
  var blob = created.getAs('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').setName(workbook.fileName);
  var file = DriveApp.createFile(blob);
  DriveApp.getFileById(created.getId()).setTrashed(true);
  return { ok: true, fileId: file.getId(), fileName: workbook.fileName };
}

function attachMonthlyCharts_(ss) {
  var sheet = ss.getSheetByName('MONTHLY_REPORT');
  if (!sheet || sheet.getLastRow() < 2) return { ok: true, charts: 0 };
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var section = headers.indexOf('Section');
  var label = headers.indexOf('Label');
  var detail = headers.indexOf('Detail');
  var amount = headers.indexOf('Value');
  var unit = headers.indexOf('Unit');
  if (section < 0 || label < 0 || detail < 0 || amount < 0) return { ok: false, charts: 0 };
  var condition = [];
  var materials = [];
  var row;
  for (row = 1; row < values.length; row++) {
    if (values[row][section] !== 'Chart series') continue;
    if (values[row][label] === 'Functional' || values[row][label] === 'Defective') {
      var month = String(values[row][detail] || '');
      var point = condition.filter(function (item) { return item.month === month; })[0];
      if (!point) {
        point = { month: month, functional: 0, defective: 0 };
        condition.push(point);
      }
      if (values[row][label] === 'Functional') point.functional = Number(values[row][amount]) || 0;
      else point.defective = Number(values[row][amount]) || 0;
    } else {
      materials.push({
        month: String(values[row][detail] || ''),
        materialId: String(values[row][label] || ''),
        unit: unit < 0 ? '' : String(values[row][unit] || ''),
        endingUsable: Number(values[row][amount]) || 0
      });
    }
  }
  sheet.getCharts().forEach(function (chart) { sheet.removeChart(chart); });
  var charts = 0;
  var originRow = 1;
  var conditionGrid = conditionChartGrid_(condition);
  if (conditionGrid.length > 1) {
    writeChartGrid_(sheet, originRow, conditionGrid);
    sheet.insertChart(lineChart_(sheet, originRow, conditionGrid[0].length, conditionGrid.length, 'Functional vs Defective', 2));
    charts += 1;
    originRow += conditionGrid.length + 2;
  }
  materialsChartGrids_(materials).forEach(function (block) {
    if (block.grid.length < 2) return;
    writeChartGrid_(sheet, originRow, block.grid);
    var title = 'Monthly materials inventory';
    if (block.unit) title += ' (' + block.unit + ')';
    sheet.insertChart(lineChart_(sheet, originRow, block.grid[0].length, block.grid.length, title, 2 + charts * 16));
    charts += 1;
    originRow += block.grid.length + 2;
  });
  return { ok: true, charts: charts };
}

function writeChartGrid_(sheet, startRow, grid) {
  var height = Math.max(grid.length, 1);
  var width = grid[0].length;
  if (sheet.getMaxRows() < startRow + height) return;
  sheet.getRange(startRow, 9, height, width).setValues(grid);
}

function lineChart_(sheet, startRow, width, height, title, anchorRow) {
  return sheet.newChart()
    .setChartType(Charts.ChartType.LINE)
    .addRange(sheet.getRange(startRow, 9, height, width))
    .setPosition(anchorRow, 14, 0, 0)
    .setOption('title', title)
    .build();
}
