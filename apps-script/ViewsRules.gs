/**
 * Calculated views, dashboard figures, monthly report rows, and transaction
 * search (sections 12, 13, 14, and 15). No SpreadsheetApp.
 *
 * Leanbot view columns are the section 4.1 inventory facts. The plan does
 * not list a separate view schema. Created At and Created By stay on the
 * master. Materials views stay in MaterialsPostingRules.gs.
 *
 * Dashboard date filters do not change the seven section 13 counts. Those
 * counts are the current inventory. Date filters apply to transaction and
 * inspection rows in search and in the monthly report. Historical snapshots
 * stay on MONTHLY_SNAPSHOT.
 *
 * A monthly original is written once. A corrected report is another snapshot.
 * Cancelled transaction references are omitted from monthly operational
 * totals and kept available to search. Unlike units are not added together.
 * Asia/Manila is UTC+8 with no daylight saving.
 *
 * USER_MASTER has no contact column (section 8.1). A failed monthly run is
 * recorded on REPORT_HISTORY and is not emailed.
 */

var LEANBOT_INVENTORY_VIEW_COLUMNS = [
  'Serial Number',
  'Kit Type ID',
  'Kit Type',
  'Version ID',
  'Version',
  'Model',
  'Acquisition Date',
  'Year Arrived',
  'Acquisition Reference',
  'Current Physical Location ID',
  'Assigned School ID',
  'Assigned Business Partner ID',
  'Sold or Leased',
  'Deployability',
  'Current Status',
  'Overall Condition',
  'Latest Completed Inspection Date',
  'Latest Inspection ID',
  'Repair Status',
  'Remarks'
];

var LEANBOT_DEPLOYMENT_VIEW_COLUMNS = [
  'Serial Number',
  'Kit Type',
  'Version',
  'Sold or Leased',
  'Deployability',
  'Current Status',
  'Overall Condition',
  'Current Physical Location ID',
  'Assigned School ID',
  'Assigned Business Partner ID'
];

var TRANSACTION_HISTORY_VIEW_COLUMNS = [
  'Log',
  'Transaction Reference',
  'Line ID',
  'Transaction Type',
  'Transaction Date',
  'Serial Number',
  'Material ID',
  'Quantity',
  'Stock Bucket',
  'Previous Physical Location',
  'New Physical Location',
  'Previous Assigned School',
  'New Assigned School',
  'Previous Assigned Business Partner',
  'New Assigned Business Partner',
  'Received From / Released To',
  'Processed By',
  'Remarks',
  'System Timestamp',
  'Transaction Status'
];

var DASHBOARD_COLUMNS = ['Section', 'Label', 'Detail', 'Value'];

var MONTHLY_REPORT_COLUMNS = [
  'Month',
  'Report Kind',
  'Generated At',
  'Section',
  'Label',
  'Detail',
  'Value',
  'Unit'
];

var REPORT_HISTORY_COLUMNS = [
  'Month',
  'Report Kind',
  'Generated At',
  'Result',
  'Attempt',
  'Requested By',
  'Note'
];

var DHPC_INVENTORY_SPREADSHEET_ID = '1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro';

var EXPORT_MASTER_SHEETS = [
  ['Leanbot Master', 'LEANBOT_MASTER'],
  ['Materials Master', 'MATERIALS_MASTER'],
  ['Location Master', 'LOCATION_MASTER'],
  ['Business Partner Master', 'PARTNER_MASTER'],
  ['Component Master', 'COMPONENT_MASTER'],
  ['Kit Type Master', 'KIT_TYPE_MASTER'],
  ['Version Master', 'VERSION_MASTER'],
  ['Material Category Master', 'MATERIAL_CATEGORY_MASTER'],
  ['UOM Master', 'UOM_MASTER'],
  ['User Master', 'USER_MASTER'],
  ['Kit Component Config', 'KIT_COMPONENT_CONFIG']
];

function viewHeaderChecks_() {
  return [
    { sheet: 'LEANBOT_INVENTORY_VIEW', keys: LEANBOT_INVENTORY_VIEW_COLUMNS },
    { sheet: 'LEANBOT_DEFECTIVES_VIEW', keys: LEANBOT_INVENTORY_VIEW_COLUMNS },
    { sheet: 'LEANBOT_DEPLOYMENT_VIEW', keys: LEANBOT_DEPLOYMENT_VIEW_COLUMNS },
    { sheet: 'TRANSACTION_HISTORY_VIEW', keys: TRANSACTION_HISTORY_VIEW_COLUMNS },
    { sheet: 'DASHBOARD', keys: DASHBOARD_COLUMNS },
    { sheet: 'PENDING_SERIAL_REVIEW', keys: ['Serial Number', 'Source Workbook', 'Source Sheet', 'Source Row', 'User', 'Date/Time'] }
  ];
}

function monthlyHeaderChecks_() {
  return [
    { sheet: 'MONTHLY_REPORT', keys: MONTHLY_REPORT_COLUMNS },
    { sheet: 'MONTHLY_SNAPSHOT', keys: MONTHLY_REPORT_COLUMNS },
    { sheet: 'REPORT_HISTORY', keys: REPORT_HISTORY_COLUMNS }
  ];
}

function blankRow_(columns) {
  var row = {};
  columns.forEach(function (column) { row[column] = ''; });
  return row;
}

function copyColumns_(source, columns) {
  var row = blankRow_(columns);
  columns.forEach(function (column) {
    if (source && Object.prototype.hasOwnProperty.call(source, column)) row[column] = source[column];
  });
  return row;
}

function rowTime_(value) {
  if (value instanceof Date) return value.getTime();
  if (value === '' || value === null || value === undefined) return NaN;
  var date = new Date(value);
  return date.getTime();
}

function manilaParts_(date) {
  var shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds()
  };
}

function monthKey_(year, month) {
  var text = String(month);
  if (text.length < 2) text = '0' + text;
  return year + '-' + text;
}

function parseMonthKey_(value) {
  var match = /^(\d{4})-(\d{2})$/.exec(String(value || '').trim());
  if (!match) return null;
  var month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year: Number(match[1]), month: month, key: monthKey_(Number(match[1]), month) };
}

function manilaMonthStart_(year, month) {
  return new Date(Date.UTC(year, month - 1, 1, -8, 0, 0, 0));
}

function nextManilaMonthStart_(year, month) {
  var nextMonth = month + 1;
  var nextYear = year;
  if (nextMonth === 13) {
    nextMonth = 1;
    nextYear += 1;
  }
  return manilaMonthStart_(nextYear, nextMonth);
}

function manilaDeadline_(year, month) {
  var last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1, last, 15, 59, 0, 0));
}

function inManilaMonth_(value, year, month) {
  var time = rowTime_(value);
  if (!isFinite(time)) return false;
  return time >= manilaMonthStart_(year, month).getTime() && time < nextManilaMonthStart_(year, month).getTime();
}

function latestCompletedMonth_(now) {
  var parts = manilaParts_(now);
  var year = parts.year;
  var month = parts.month;
  if (now.getTime() < manilaDeadline_(year, month).getTime()) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return monthKey_(year, month);
}

function eachMonth_(startKey, endKey) {
  var start = parseMonthKey_(startKey);
  var end = parseMonthKey_(endKey);
  if (!start || !end) return [];
  var months = [];
  var year = start.year;
  var month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    months.push(monthKey_(year, month));
    month += 1;
    if (month === 13) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

function monthsToRecover_(now, originalMonths) {
  var due = latestCompletedMonth_(now);
  var have = {};
  (originalMonths || []).forEach(function (key) { have[key] = true; });
  if (!originalMonths || !originalMonths.length) return have[due] ? [] : [due];
  var earliest = originalMonths.slice().sort()[0];
  var start = earliest <= due ? earliest : due;
  return eachMonth_(start, due).filter(function (key) { return !have[key]; });
}

function manilaDateKey_(date) {
  var parts = manilaParts_(date);
  var day = String(parts.day);
  if (day.length < 2) day = '0' + day;
  return monthKey_(parts.year, parts.month) + '-' + day;
}

function rangeInstant_(value, end) {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) return value.getTime();
  var text = String(value).trim();
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match) {
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var start = new Date(Date.UTC(year, month - 1, day, -8, 0, 0, 0));
    if (!end) return start.getTime();
    return start.getTime() + 24 * 60 * 60 * 1000 - 1;
  }
  var time = rowTime_(text);
  return isFinite(time) ? time : null;
}

function registeredLeanbots_(rows) {
  return (rows || []).filter(function (row) {
    return serialKey_(row['Serial Number']);
  }).sort(function (left, right) {
    return serialKey_(left['Serial Number']).localeCompare(serialKey_(right['Serial Number']));
  });
}

function leanbotInventoryRows_(masterRows) {
  return registeredLeanbots_(masterRows).map(function (row) {
    return copyColumns_(row, LEANBOT_INVENTORY_VIEW_COLUMNS);
  });
}

function leanbotDefectivesRows_(masterRows) {
  return leanbotInventoryRows_(masterRows).filter(function (row) {
    return row['Overall Condition'] === 'Defective';
  });
}

function leanbotDeploymentRows_(masterRows) {
  return registeredLeanbots_(masterRows).map(function (row) {
    return copyColumns_(row, LEANBOT_DEPLOYMENT_VIEW_COLUMNS);
  });
}

function matchesLeanbotFilters_(row, filters) {
  if (!filters) return true;
  if (filters.kitType && row['Kit Type'] !== filters.kitType) return false;
  if (filters.version && row['Version'] !== filters.version) return false;
  if (filters.physicalLocation && row['Current Physical Location ID'] !== filters.physicalLocation) return false;
  if (filters.assignedSchool && row['Assigned School ID'] !== filters.assignedSchool) return false;
  if (filters.assignedBusinessPartner && row['Assigned Business Partner ID'] !== filters.assignedBusinessPartner) return false;
  if (filters.overallCondition && row['Overall Condition'] !== filters.overallCondition) return false;
  if (filters.deployability && row['Deployability'] !== filters.deployability) return false;
  if (filters.currentStatus && row['Current Status'] !== filters.currentStatus) return false;
  return true;
}

function countBy_(rows, field) {
  var counts = {};
  rows.forEach(function (row) {
    var key = row[field] || '';
    counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}

function countRows_(section, label, counts, order) {
  var seen = {};
  var rows = [];
  (order || []).forEach(function (name) {
    seen[name] = true;
    rows.push({ Section: section, Label: label, Detail: name, Value: counts[name] || 0 });
  });
  Object.keys(counts).sort().forEach(function (name) {
    if (seen[name]) return;
    rows.push({ Section: section, Label: label, Detail: name, Value: counts[name] });
  });
  return rows;
}

function dashboardRows_(source, filters) {
  var leanbots = registeredLeanbots_(source.leanbots).filter(function (row) {
    return matchesLeanbotFilters_(row, filters || {});
  });
  var rows = [];
  rows.push({ Section: 'Leanbot Summary', Label: 'Total', Detail: '', Value: leanbots.length });
  var byKit = {};
  leanbots.forEach(function (row) {
    var key = (row['Kit Type'] || '') + '\n' + (row['Version'] || '');
    byKit[key] = (byKit[key] || 0) + 1;
  });
  Object.keys(byKit).sort().forEach(function (key) {
    var parts = key.split('\n');
    rows.push({ Section: 'Leanbot Summary', Label: parts[0], Detail: parts[1], Value: byKit[key] });
  });
  countRows_('Deployability', 'Deployability', countBy_(leanbots, 'Deployability'), DHPC_FIXED_VALUES.deployability)
    .forEach(function (row) { rows.push(row); });
  countRows_('Current Status', 'Current Status', countBy_(leanbots, 'Current Status'), DHPC_FIXED_VALUES.currentStatus)
    .forEach(function (row) { rows.push(row); });
  countRows_('Condition Summary', 'Overall Condition', countBy_(leanbots, 'Overall Condition'), DHPC_FIXED_VALUES.overallCondition)
    .forEach(function (row) { rows.push(row); });
  [
    ['Assigned School', 'Assigned School ID'],
    ['Business Partner', 'Assigned Business Partner ID'],
    ['Physical Location', 'Current Physical Location ID']
  ].forEach(function (pair) {
    var counts = countBy_(leanbots, pair[1]);
    Object.keys(counts).sort().forEach(function (name) {
      rows.push({ Section: 'Location Summary', Label: pair[0], Detail: name, Value: counts[name] });
    });
  });
  var stock = materialsSnapshot_(source, null);
  rows.push({ Section: 'Materials Summary', Label: 'Material types', Detail: '', Value: stock.materials.length });
  rows.push({ Section: 'Materials Summary', Label: 'Low stock', Detail: '', Value: stock.low.length });
  rows.push({ Section: 'Materials Summary', Label: 'Out of stock', Detail: '', Value: stock.out.length });
  stock.materials.forEach(function (item) {
    if (!item.damaged) return;
    rows.push({
      Section: 'Materials Summary',
      Label: 'Damaged quantity',
      Detail: item.id + ' | ' + item.unit,
      Value: item.damaged
    });
  });
  var pending = source.pending || [];
  rows.push({ Section: 'Alerts', Label: 'Unknown serials', Detail: '', Value: pending.length });
  pending.forEach(function (row) {
    rows.push({ Section: 'Alerts', Label: 'Unknown serial', Detail: serialKey_(row['Serial Number']), Value: 1 });
  });
  rows.push({ Section: 'Alerts', Label: 'Low-stock materials', Detail: '', Value: stock.low.length });
  stock.low.forEach(function (item) {
    rows.push({
      Section: 'Alerts',
      Label: 'Low stock',
      Detail: item.id + ' | ' + item.unit,
      Value: item.usable
    });
  });
  return rows.map(function (row) { return copyColumns_(row, DASHBOARD_COLUMNS); });
}

function materialsSnapshot_(source, month) {
  var masters = (source.materials || []).filter(function (row) {
    return String(row['Material ID'] || '').trim();
  });
  var txRows = (source.materialTransactions || []).filter(function (row) {
    return !rowCancelled_(row, source.cancelled);
  });
  var beginningTx = txRows;
  var endingTx = txRows;
  if (month) {
    beginningTx = txRows.filter(function (row) {
      var time = rowTime_(row['Date']);
      return isFinite(time) && time < manilaMonthStart_(month.year, month.month).getTime();
    });
    endingTx = txRows.filter(function (row) {
      var time = rowTime_(row['Date']);
      return isFinite(time) && time < nextManilaMonthStart_(month.year, month.month).getTime();
    });
  }
  var beginning = foldMaterialBalances_(masters, beginningTx);
  var ending = foldMaterialBalances_(masters, endingTx);
  var materials = masters.map(function (row) {
    var id = String(row['Material ID'] || '').trim();
    var end = ending[id] || { usable: 0, damaged: 0, unreadAdjustment: false };
    var start = beginning[id] || { usable: 0, damaged: 0, unreadAdjustment: false };
    var readable = !end.unreadAdjustment && !start.unreadAdjustment;
    return {
      id: id,
      name: row['Material Name'] || '',
      unit: row['Unit of Measurement'] || '',
      minimum: row['Minimum Stock'],
      beginningUsable: readable ? start.usable : '',
      beginningDamaged: readable ? start.damaged : '',
      usable: readable ? end.usable : '',
      damaged: readable ? end.damaged : '',
      status: readable ? materialStockStatus_(end.usable, row['Minimum Stock']) : '',
      received: 0,
      released: 0
    };
  }).sort(function (left, right) { return left.id.localeCompare(right.id); });
  if (month) {
    var byId = {};
    materials.forEach(function (item) { byId[item.id] = item; });
    txRows.forEach(function (row) {
      if (!inManilaMonth_(row['Date'], month.year, month.month)) return;
      var item = byId[String(row['Material ID'] || '').trim()];
      if (!item || item.usable === '') return;
      var quantity = Number(row['Quantity']);
      if (!isFinite(quantity)) return;
      if (row['Transaction Type'] === 'Receiving') item.received += quantity;
      if (row['Transaction Type'] === 'Releasing') item.released += quantity;
    });
  }
  return {
    materials: materials,
    low: materials.filter(function (item) { return item.status === 'Low Stock'; }),
    out: materials.filter(function (item) { return item.status === 'Out of Stock'; })
  };
}

function rowCancelled_(row, cancelled) {
  if (!cancelled) return false;
  var reference = transactionReference_(row);
  return !!reference && !!cancelled[reference];
}

function transactionReference_(row) {
  return String(row['Transaction ID / Transaction Reference'] || row['Transaction Reference'] || '').trim();
}

function cancelledMap_(list) {
  var map = {};
  (list || []).forEach(function (reference) {
    var key = String(reference || '').trim();
    if (key) map[key] = true;
  });
  return map;
}

function historyFromMovement_(row, cancelled) {
  var built = blankRow_(TRANSACTION_HISTORY_VIEW_COLUMNS);
  var reference = transactionReference_(row);
  built['Log'] = 'LEANBOT_MOVEMENT_LOG';
  built['Transaction Reference'] = reference;
  built['Transaction Type'] = row['Transaction Type'] || '';
  built['Transaction Date'] = row['Transaction Date'] || '';
  built['Serial Number'] = serialKey_(row['Serial Number']);
  built['Previous Physical Location'] = row['Previous Physical Location'] || '';
  built['New Physical Location'] = row['New Physical Location'] || '';
  built['Previous Assigned School'] = row['Previous Assigned School'] || '';
  built['New Assigned School'] = row['New Assigned School'] || '';
  built['Previous Assigned Business Partner'] = row['Previous Assigned Business Partner'] || '';
  built['New Assigned Business Partner'] = row['New Assigned Business Partner'] || '';
  built['Processed By'] = row['Processed By'] || '';
  built['Remarks'] = row['Remarks'] || '';
  built['System Timestamp'] = row['System Timestamp'] || '';
  built['Transaction Status'] = cancelled && cancelled[reference] ? 'Cancelled' : '';
  return built;
}

function historyFromMaterial_(row, cancelled) {
  var built = blankRow_(TRANSACTION_HISTORY_VIEW_COLUMNS);
  var reference = transactionReference_(row);
  built['Log'] = 'MATERIALS_TRANSACTION_LOG';
  built['Transaction Reference'] = reference;
  built['Line ID'] = row['Line ID'] || '';
  built['Transaction Type'] = row['Transaction Type'] || '';
  built['Transaction Date'] = row['Date'] || '';
  built['Material ID'] = String(row['Material ID'] || '').trim();
  built['Quantity'] = row['Quantity'];
  built['Stock Bucket'] = row['Stock Bucket'] || '';
  built['Received From / Released To'] = row['Received From / Released To'] || '';
  built['Processed By'] = row['Processed By'] || '';
  built['Remarks'] = row['Remarks'] || '';
  built['System Timestamp'] = row['System Timestamp'] || '';
  built['Transaction Status'] = cancelled && cancelled[reference] ? 'Cancelled' : '';
  return built;
}

function transactionHistoryRows_(source) {
  var cancelled = source.cancelled || {};
  var rows = [];
  (source.movements || []).forEach(function (row) { rows.push(historyFromMovement_(row, cancelled)); });
  (source.materialTransactions || []).forEach(function (row) { rows.push(historyFromMaterial_(row, cancelled)); });
  rows.sort(function (left, right) {
    var time = rowTime_(left['Transaction Date']) - rowTime_(right['Transaction Date']);
    if (time) return time;
    var reference = String(left['Transaction Reference']).localeCompare(String(right['Transaction Reference']));
    if (reference) return reference;
    return String(left['Line ID']).localeCompare(String(right['Line ID']));
  });
  return rows;
}

function textEquals_(value, expected) {
  return String(value || '').trim() === expected;
}

function searchHistory_(rows, filters) {
  var query = filters || {};
  return rows.filter(function (row) {
    if (query.transactionType && row['Transaction Type'] !== query.transactionType) return false;
    if (query.user && row['Processed By'] !== query.user) return false;
    if (query.reference && row['Transaction Reference'] !== String(query.reference).trim()) return false;
    if (Object.prototype.hasOwnProperty.call(query, 'transactionStatus')) {
      if ((row['Transaction Status'] || '') !== String(query.transactionStatus || '')) return false;
    }
    if (query.location) {
      var location = String(query.location).trim();
      var locationFields = [
        row['Previous Physical Location'],
        row['New Physical Location'],
        row['Received From / Released To']
      ];
      if (!locationFields.some(function (value) { return textEquals_(value, location); })) return false;
    }
    if (query.businessPartner) {
      var partner = String(query.businessPartner).trim();
      var partnerFields = [
        row['Previous Assigned Business Partner'],
        row['New Assigned Business Partner'],
        row['Received From / Released To']
      ];
      if (!partnerFields.some(function (value) { return textEquals_(value, partner); })) return false;
    }
    var when = rowTime_(row['Transaction Date']);
    var from = rangeInstant_(query.dateFrom, false);
    var to = rangeInstant_(query.dateTo, true);
    if (from !== null && (!isFinite(when) || when < from)) return false;
    if (to !== null && (!isFinite(when) || when > to)) return false;
    return true;
  });
}

function pendingSerialGaps_(source) {
  var known = {};
  registeredLeanbots_(source.leanbots).forEach(function (row) {
    known[serialKey_(row['Serial Number'])] = true;
  });
  var queued = {};
  (source.pending || []).forEach(function (row) {
    var serial = serialKey_(row['Serial Number']);
    if (serial) queued[serial] = true;
  });
  var found = {};
  ['movements', 'inspections', 'repairs', 'components'].forEach(function (key) {
    (source[key] || []).forEach(function (row) {
      var serial = serialKey_(row['Serial Number']);
      if (!serial || known[serial] || queued[serial]) return;
      found[serial] = true;
    });
  });
  return Object.keys(found).sort().map(function (serial) {
    return {
      'Serial Number': serial,
      'Source Workbook': '',
      'Source Sheet': '',
      'Source Row': '',
      'User': source.gapUser || '',
      'Date/Time': source.gapAt || ''
    };
  });
}

function metricRow_(month, kind, at, section, label, detail, value, unit) {
  return {
    'Month': month,
    'Report Kind': kind,
    'Generated At': at,
    'Section': section,
    'Label': label,
    'Detail': detail || '',
    'Value': value,
    'Unit': unit || ''
  };
}

function fixedCountMetrics_(month, kind, at, section, field, rows, order) {
  var counts = countBy_(rows, field);
  return countRows_(section, field, counts, order).map(function (row) {
    return metricRow_(month, kind, at, section, row.Label === field ? row.Detail : row.Label, '', row.Value, '');
  });
}

function movementLines_(source, month) {
  return (source.movements || []).filter(function (row) {
    if (rowCancelled_(row, source.cancelled)) return false;
    return inManilaMonth_(row['Transaction Date'], month.year, month.month);
  });
}

function buildMonthlyReport_(source, monthText, generatedAt, reportKind) {
  var month = parseMonthKey_(monthText);
  if (!month) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Month must be YYYY-MM.')] };
  }
  var at = generatedAt instanceof Date ? generatedAt : new Date(generatedAt);
  if (isNaN(at.getTime())) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Generated At is not a valid date.')] };
  }
  var kind = reportKind || 'Original';
  var leanbots = registeredLeanbots_(source.leanbots);
  var rows = [];
  rows.push(metricRow_(month.key, kind, at, 'Leanbots', 'Total', '', leanbots.length, ''));
  var byKit = {};
  leanbots.forEach(function (row) {
    var key = (row['Kit Type'] || '') + '\n' + (row['Version'] || '');
    byKit[key] = (byKit[key] || 0) + 1;
  });
  Object.keys(byKit).sort().forEach(function (key) {
    var parts = key.split('\n');
    rows.push(metricRow_(month.key, kind, at, 'Leanbots', parts[0], parts[1], byKit[key], ''));
  });
  fixedCountMetrics_(month.key, kind, at, 'Deployability', 'Deployability', leanbots, DHPC_FIXED_VALUES.deployability)
    .forEach(function (row) { rows.push(row); });
  fixedCountMetrics_(month.key, kind, at, 'Current Status', 'Current Status', leanbots, DHPC_FIXED_VALUES.currentStatus)
    .forEach(function (row) { rows.push(row); });
  var conditionCounts = countBy_(leanbots, 'Overall Condition');
  DHPC_FIXED_VALUES.overallCondition.forEach(function (name) {
    rows.push(metricRow_(month.key, kind, at, 'Condition', name, '', conditionCounts[name] || 0, ''));
  });
  var movements = movementLines_(source, month);
  var deliveryType = 'Delivery to schools/business partners';
  var deliveries = movements.filter(function (row) { return row['Transaction Type'] === deliveryType; });
  rows.push(metricRow_(month.key, kind, at, 'Deliveries', deliveryType, '', deliveries.length, ''));
  var schools = {};
  var partners = {};
  deliveries.forEach(function (row) {
    var school = String(row['New Assigned School'] || '').trim();
    var partner = String(row['New Assigned Business Partner'] || '').trim();
    if (school) schools[school] = (schools[school] || 0) + 1;
    if (partner) partners[partner] = (partners[partner] || 0) + 1;
  });
  Object.keys(schools).sort().forEach(function (name) {
    rows.push(metricRow_(month.key, kind, at, 'Deliveries', 'Assigned School', name, schools[name], ''));
  });
  Object.keys(partners).sort().forEach(function (name) {
    rows.push(metricRow_(month.key, kind, at, 'Deliveries', 'Business Partner', name, partners[name], ''));
  });
  [
    ['Borrowing for events, demonstrations or temporary use', 'Borrowed'],
    ['Returning borrowed Leanbots', 'Returned']
  ].forEach(function (pair) {
    var count = movements.filter(function (row) { return row['Transaction Type'] === pair[0]; }).length;
    rows.push(metricRow_(month.key, kind, at, 'Borrowing', pair[1], '', count, ''));
  });
  var defectCounts = componentDefectCounts_(source, month);
  var defectTotal = 0;
  Object.keys(defectCounts).sort().forEach(function (key) {
    defectTotal += defectCounts[key];
    var parts = key.split('\n');
    rows.push(metricRow_(month.key, kind, at, 'Component defects', parts[1], parts[0], defectCounts[key], ''));
  });
  rows.push(metricRow_(month.key, kind, at, 'Component defects', 'Total', '', defectTotal, ''));
  var repaired = movements.filter(function (row) { return row['Transaction Type'] === 'Repair/maintenance'; }).length;
  var underRepair = leanbots.filter(function (row) { return row['Current Status'] === 'Under Repair'; }).length;
  rows.push(metricRow_(month.key, kind, at, 'Repair', 'Repaired', '', repaired, ''));
  rows.push(metricRow_(month.key, kind, at, 'Repair', 'Under Repair', '', underRepair, ''));
  var stock = materialsSnapshot_(source, month);
  stock.materials.forEach(function (item) {
    [
      ['Beginning usable', item.beginningUsable],
      ['Ending usable', item.usable],
      ['Usable change', item.usable === '' ? '' : item.usable - item.beginningUsable],
      ['Beginning damaged', item.beginningDamaged],
      ['Ending damaged', item.damaged],
      ['Received', item.received],
      ['Released', item.released]
    ].forEach(function (pair) {
      rows.push(metricRow_(month.key, kind, at, 'Materials', pair[0], item.id, pair[1], item.unit));
    });
    if (item.status === 'Low Stock' || item.status === 'Out of Stock') {
      rows.push(metricRow_(month.key, kind, at, 'Materials', item.status, item.id, item.usable, item.unit));
    }
  });
  var chartSeries = chartSeries_(source.priorSnapshots || [], month.key, {
    functional: conditionCounts.Functional || 0,
    defective: conditionCounts.Defective || 0
  }, stock.materials);
  var chartRows = [];
  chartSeries.condition.forEach(function (point) {
    chartRows.push(metricRow_(month.key, kind, at, 'Chart series', 'Functional', point.month, point.functional, ''));
    chartRows.push(metricRow_(month.key, kind, at, 'Chart series', 'Defective', point.month, point.defective, ''));
  });
  chartSeries.materials.forEach(function (point) {
    chartRows.push(metricRow_(month.key, kind, at, 'Chart series', point.materialId, point.month, point.endingUsable, point.unit));
  });
  return {
    ok: true,
    month: month.key,
    reportKind: kind,
    generatedAt: at,
    rows: rows,
    chartRows: chartRows,
    chartSeries: chartSeries
  };
}

function componentDefectCounts_(source, month) {
  var inspections = {};
  (source.inspections || []).forEach(function (row) {
    if (row['Completion'] !== 'Complete') return;
    if (rowCancelled_(row, source.cancelled)) return;
    if (!inManilaMonth_(row['Inspection Date'], month.year, month.month)) return;
    inspections[transactionReference_(row)] = true;
  });
  var counts = {};
  (source.components || []).forEach(function (row) {
    var reference = transactionReference_(row);
    if (!inspections[reference]) return;
    var parts = typeof partsFromWideRow_ === 'function' ? partsFromWideRow_(row) : [];
    if (!parts.length && row['Component Name']) {
      var legacy = partWordFromDetail_(row);
      if (legacy) parts = [{ component: String(row['Component Name']).trim(), word: legacy }];
    }
    parts.forEach(function (part) {
      var kind = '';
      if (part.word === 'Missing' || part.word === 'Not Present' || part.presence === 'Missing') kind = 'Missing';
      else if (part.word === 'Defective' || part.word === 'Not Working' || part.functionality === 'Defective') kind = 'Defective';
      if (!kind || !part.component) return;
      var key = part.component + '\n' + kind;
      counts[key] = (counts[key] || 0) + 1;
    });
  });
  return counts;
}

function chartSeries_(priorRows, month, condition, materials) {
  var conditionByMonth = {};
  var materialByPoint = {};
  (priorRows || []).forEach(function (row) {
    if (row['Report Kind'] !== 'Original') return;
    if (row['Month'] === month) return;
    if (row['Section'] === 'Condition' && (row['Label'] === 'Functional' || row['Label'] === 'Defective')) {
      if (!conditionByMonth[row['Month']]) {
        conditionByMonth[row['Month']] = { month: row['Month'], functional: 0, defective: 0 };
      }
      if (row['Label'] === 'Functional') conditionByMonth[row['Month']].functional = Number(row['Value']) || 0;
      else conditionByMonth[row['Month']].defective = Number(row['Value']) || 0;
    }
    if (row['Section'] === 'Materials' && row['Label'] === 'Ending usable') {
      var pointKey = row['Month'] + '\n' + row['Detail'];
      materialByPoint[pointKey] = {
        month: row['Month'],
        materialId: row['Detail'],
        unit: row['Unit'] || '',
        endingUsable: Number(row['Value']) || 0
      };
    }
  });
  conditionByMonth[month] = { month: month, functional: condition.functional, defective: condition.defective };
  materials.forEach(function (item) {
    if (item.usable === '') return;
    materialByPoint[month + '\n' + item.id] = {
      month: month,
      materialId: item.id,
      unit: item.unit,
      endingUsable: item.usable
    };
  });
  return {
    condition: Object.keys(conditionByMonth).sort().map(function (key) { return conditionByMonth[key]; }),
    materials: Object.keys(materialByPoint).sort().map(function (key) { return materialByPoint[key]; })
  };
}

function historyRow_(month, kind, at, result, attempt, requestedBy, note) {
  return {
    'Month': month || '',
    'Report Kind': kind || '',
    'Generated At': at || '',
    'Result': result,
    'Attempt': attempt,
    'Requested By': requestedBy || '',
    'Note': note || ''
  };
}

function masterExportWorkbook_(sheets, generatedAt) {
  var when = manilaDateKey_(generatedAt);
  var workbook = {
    fileName: 'DHPC Master Data ' + when + '.xlsx',
    sheets: []
  };
  EXPORT_MASTER_SHEETS.forEach(function (pair) {
    var table = sheets[pair[1]] || { headers: [], rows: [] };
    if (pair[1] === 'MATERIAL_CATEGORY_MASTER' && !table.rows.length) {
      workbook.sheets.push({
        name: pair[0],
        headers: ['Category'],
        rows: DHPC_FIXED_VALUES.materialCategory.map(function (name) { return { Category: name }; })
      });
      return;
    }
    workbook.sheets.push({
      name: pair[0],
      headers: table.headers.slice(),
      rows: table.rows.map(function (row) { return copyColumns_(row, table.headers); })
    });
  });
  return workbook;
}

function transactionExportWorkbook_(rows, generatedAt) {
  return {
    fileName: 'DHPC Transaction History ' + manilaDateKey_(generatedAt) + '.xlsx',
    sheets: [{
      name: 'Transaction History',
      headers: TRANSACTION_HISTORY_VIEW_COLUMNS.slice(),
      rows: rows.map(function (row) { return copyColumns_(row, TRANSACTION_HISTORY_VIEW_COLUMNS); })
    }]
  };
}

function conditionChartGrid_(points) {
  var grid = [['Month', 'Functional', 'Defective']];
  (points || []).forEach(function (point) {
    grid.push([point.month, point.functional, point.defective]);
  });
  return grid;
}

function materialsChartGrids_(points) {
  var byUnit = {};
  (points || []).forEach(function (point) {
    var unit = point.unit || '';
    if (!byUnit[unit]) byUnit[unit] = [];
    byUnit[unit].push(point);
  });
  return Object.keys(byUnit).sort().map(function (unit) {
    var rows = byUnit[unit];
    var ids = [];
    var months = [];
    rows.forEach(function (point) {
      if (ids.indexOf(point.materialId) === -1) ids.push(point.materialId);
      if (months.indexOf(point.month) === -1) months.push(point.month);
    });
    ids.sort();
    months.sort();
    var grid = [['Month'].concat(ids)];
    months.forEach(function (month) {
      var line = [month];
      ids.forEach(function (id) {
        var found = rows.filter(function (point) {
          return point.month === month && point.materialId === id;
        })[0];
        line.push(found ? found.endingUsable : '');
      });
      grid.push(line);
    });
    return { unit: unit, grid: grid };
  });
}
