/**
 * Correction, cancellation, master-change, backup, and migration rules
 * (sections 9, 10.3, 16, and 3.3).
 *
 * Original log cells are not rewritten. A cancel is an AUDIT_LOG row whose
 * Action is "Cancel transaction" and whose New Value is "Cancelled".
 * After 24 hours the same-user path stops. An administrator is not inferred
 * from USER_MASTER, because section 8 does not prove one.
 * mapHistoricalWords_ and flagHistoricalConflicts_ only classify old words.
 * They do not read a workbook and they do not post stock. STATUS Complete
 * becomes Functional only when the condition is Functional.
 */

var CORRECTION_WINDOW_MS = 24 * 60 * 60 * 1000;

var BACKUP_UNVERIFIED_NOTE = 'Manual backup. Integrity was not checked, so a file on Drive is not proof that the backup is valid (section 16).';

var RESTORE_WARNING = 'Restoration replaces current inventory with the backup you send. A safety backup is written first. Integrity is not checked automatically (section 16). Send confirmRestore "RESTORE" to continue.';

var MOVEMENT_CORRECTION_FIELDS = {
  'New Physical Location': 'physicalLocation',
  'New Assigned School': 'assignedSchool',
  'New Assigned Business Partner': 'assignedBusinessPartner',
  'Remarks': ''
};

var MASTER_NAME_COLUMNS = {
  LOCATION_MASTER: 'Location Name',
  PARTNER_MASTER: 'Partner Name',
  KIT_TYPE_MASTER: 'Kit Type',
  USER_MASTER: 'Display Name',
  UOM_MASTER: 'Unit of Measurement',
  COMPONENT_MASTER: 'Component Name',
  MATERIAL_CATEGORY_MASTER: 'Category',
  VERSION_MASTER: 'Version'
};

function auditCancelledMap_(auditRows) {
  var map = {};
  (auditRows || []).forEach(function (row) {
    if (row['Action'] !== 'Cancel transaction') return;
    if (String(row['New Value'] || '') !== 'Cancelled') return;
    var key = String(row['Affected Record'] || '').trim();
    if (key) map[key] = true;
  });
  return map;
}

function transactionRefOf_(row) {
  return String(row['Transaction Reference'] || row['Transaction ID / Transaction Reference'] || '').trim();
}

function rowTimeMs_(value) {
  if (value instanceof Date) return value.getTime();
  var parsed = new Date(value);
  return isNaN(parsed.getTime()) ? NaN : parsed.getTime();
}

function isAuthenticatedAdmin_(callerEmail, adminEmails) {
  var email = String(callerEmail || '').trim().toLowerCase();
  if (!email) return false;
  var list = Array.isArray(adminEmails) ? adminEmails : [];
  return list.some(function (entry) {
    return String(entry || '').trim().toLowerCase() === email;
  });
}

function correctionAccess_(lines, userName, now, adminContext) {
  if (!lines.length) {
    return { ok: false, errors: [leanbotError_('', 'NOT_FOUND', 'That transaction reference is not on a movement, inspection, repair, or materials log.')] };
  }
  var actors = {};
  var earliest = null;
  lines.forEach(function (line) {
    var name = String(line.values['Processed By'] || '').trim();
    if (name) actors[name] = true;
    var time = rowTimeMs_(line.values['System Timestamp']);
    if (!isNaN(time) && (earliest === null || time < earliest)) earliest = time;
  });
  var names = Object.keys(actors);
  if (names.length !== 1 || earliest === null) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'The transaction needs one Processed By and one system timestamp before it can be corrected or cancelled.')] };
  }
  var isAdmin = !!(adminContext && isAuthenticatedAdmin_(adminContext.callerEmail, adminContext.adminEmails));
  var elapsed = now.getTime() - earliest;
  if (elapsed > CORRECTION_WINDOW_MS) {
    if (isAdmin) {
      return { ok: true, submittedAt: earliest, actor: names[0], isAdmin: true };
    }
    return {
      ok: false,
      errors: [leanbotError_('', 'ADMIN_UNPROVEN', 'This transaction is older than 24 hours. Only an authenticated administrator (Google account in SYSTEM_CONFIG ADMIN_EMAILS, DEC-2026-12-10-002) may correct or cancel it. Nothing was posted.')]
    };
  }
  if (names[0] !== userName && !isAdmin) {
    return {
      ok: false,
      errors: [leanbotError_('', 'NOT_ACTOR', 'Only the person who posted this transaction may correct or cancel it within 24 hours (section 9).')]
    };
  }
  return { ok: true, submittedAt: earliest, actor: names[0], isAdmin: isAdmin };
}

function laterActivity_(rows, keyColumn, key, afterMs, reference, cancelled) {
  var wanted = String(key || '').trim();
  if (!wanted) return false;
  return (rows || []).some(function (row) {
    if (String(row[keyColumn] || '').trim() !== wanted) return false;
    var ref = transactionRefOf_(row);
    if (!ref || ref === reference) return false;
    if (cancelled && cancelled[ref]) return false;
    var time = rowTimeMs_(row['System Timestamp'] || row['Date'] || row['Inspection Date']);
    return !isNaN(time) && time > afterMs;
  });
}

function normalizeMasterName_(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function masterNameClash_(rows, nameColumn, nextName, skipRowNumber) {
  var norm = normalizeMasterName_(nextName);
  var similar = [];
  var index;
  for (index = 0; index < rows.length; index++) {
    var row = rows[index];
    if (row.rowNumber === skipRowNumber) continue;
    var other = String(row.values[nameColumn] || '').trim();
    if (!other) continue;
    var otherNorm = normalizeMasterName_(other);
    if (otherNorm === norm) return { duplicate: other, similar: [] };
    if (otherNorm.indexOf(norm) !== -1 || norm.indexOf(otherNorm) !== -1) {
      if (Math.abs(otherNorm.length - norm.length) <= 4) similar.push(other);
    }
  }
  return { duplicate: '', similar: similar };
}

function mapHistoricalWords_(source) {
  var input = source || {};
  var flags = [];
  var remarks = [];
  var availability = String(input.availability || '').trim();
  var status = String(input.status || '').trim();
  var school = String(input.assignedSchool || '').trim();
  var note = String(input.remarks || input.note || '').trim();
  var checking = String(input.checkingCell || '').trim();
  var condition = String(input.condition || '').trim();
  var deployability = '';
  var currentStatus = '';
  var overall = '';
  if (/for demo/i.test(note) || input.forDemo) remarks.push('FOR DEMO');
  if (availability === 'Available' && !school) {
    deployability = 'Deployable';
    currentStatus = 'In Storage';
  }
  if (input.deliveredToSchool) {
    deployability = 'Already Deployed';
    currentStatus = 'Deployed';
  }
  if (input.borrow && !school) {
    deployability = 'Deployable';
    currentStatus = 'Borrowed';
  }
  if (input.openRepair && school) {
    deployability = 'Already Deployed';
    currentStatus = 'Under Repair';
  }
  if (status === 'Complete') {
    if (/^functional$/i.test(condition)) overall = 'Functional';
    else flags.push('STATUS Complete without a functional condition was not mapped to Functional.');
  }
  if (status === 'Incomplete') {
    overall = 'Defective';
    flags.push('Incomplete means missing parts and lands as Defective.');
  }
  if (!overall && (/unrecorded|not tested/i.test(status) || /unrecorded|not tested/i.test(condition) || !status)) {
    overall = 'Incomplete';
  }
  var knownStatus = !status || status === 'Complete' || status === 'Incomplete' || /unrecorded|not tested/i.test(status);
  if (status && !knownStatus) flags.push('Status "' + status + '" is unmappable.');
  if (note && !/for demo/i.test(note)) remarks.push(note);
  var sold = String(input.soldOrLeased || '').trim();
  var knownSold = sold === 'Sold' || sold === 'Leased' || sold === 'N/A';
  if (!knownSold) flags.push('Sold or Leased cannot be determined. It was not invented.');
  if (/fixed\s*\/\s*replac/i.test(checking)) {
    flags.push('A Fixed/Replaced checking cell does not post stock until someone classifies it.');
  }
  return {
    ok: true,
    writesStock: false,
    deployability: deployability,
    currentStatus: currentStatus,
    overallCondition: overall,
    remarks: remarks.join(' ').trim(),
    soldOrLeased: knownSold ? sold : '',
    flags: flags
  };
}

function flagHistoricalConflicts_(rows) {
  var list = Array.isArray(rows) ? rows : [];
  var seen = {};
  var flags = [];
  list.forEach(function (row, index) {
    var source = row || {};
    var serial = String(source.serial || source.serialNumber || '').trim();
    var label = serial || ('row ' + (index + 1));
    if (!serial) flags.push(label + ': missing serial number.');
    else if (seen[serial]) flags.push(serial + ': duplicate serial. Rows were not merged.');
    else seen[serial] = true;
    if (Object.prototype.hasOwnProperty.call(source, 'date') || Object.prototype.hasOwnProperty.call(source, 'inspectionDate')) {
      var rawDate = source.date || source.inspectionDate;
      var parsed = rawDate instanceof Date ? rawDate : new Date(rawDate);
      if (!rawDate || isNaN(parsed.getTime())) flags.push(label + ': unclear date.');
    }
    mapHistoricalWords_(source).flags.forEach(function (flag) {
      flags.push(label + ': ' + flag);
    });
  });
  return { ok: true, writesStock: false, merged: false, flags: flags };
}
