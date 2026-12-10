/**
 * Corrections, cancellations, master-data changes, and manual backup
 * (Plan 05 phases A–B). Sample rules are exercised in tests, not on the
 * named spreadsheet. Historical migration refuses until a chat says yes.
 *
 * This file does not call ensureSheetStructure and does not deploy.
 */

function correctLeanbotTransaction(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitCorrectTransaction_(store, request || {});
  });
}

function cancelLeanbotTransaction(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitCancelTransaction_(store, request || {});
  });
}

function changeMasterData(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitMasterDataChange_(store, request || {});
  });
}

function createInventoryBackup(request) {
  var live = typeof SpreadsheetApp !== 'undefined';
  if (live) {
    var gate = namedInventorySpreadsheet_();
    if (!gate.ok) return gate;
  }
  return runUnderLeanbotLock_(function (store) {
    var copied = null;
    if (live) {
      copied = copyNamedSpreadsheetFile_((request || {}).folderId);
      if (!copied.ok) return copied;
    }
    var result = commitInventoryBackup_(store, request || {}, 'Create backup', copied);
    if (!result.ok) return result;
    result.verified = false;
    result.message = BACKUP_UNVERIFIED_NOTE;
    return result;
  });
}

function restoreInventoryBackup(request) {
  var body = request || {};
  if (body.confirmRestore !== 'RESTORE') {
    return { ok: false, errors: [leanbotError_('', 'RESTORE_NOT_CONFIRMED', RESTORE_WARNING)] };
  }
  var live = typeof SpreadsheetApp !== 'undefined';
  if (live) {
    var gate = namedInventorySpreadsheet_();
    if (!gate.ok) return gate;
    var safety = copyNamedSpreadsheetFile_(body.folderId);
    if (!safety.ok) return safety;
    body = objectCopy_(body);
    body.driveSafetyFileId = safety.fileId;
  }
  return runUnderLeanbotLock_(function (store) {
    var result = commitInventoryRestore_(store, body);
    if (result && result.ok) {
      result.verified = false;
      result.message = RESTORE_WARNING;
    }
    return result;
  });
}

function migrateHistoricalInventory() {
  return {
    ok: false,
    migrated: false,
    errors: [leanbotError_('', 'MIGRATION_GATE', 'Historical migration has not started. It waits for a passed sample test and an explicit yes in chat (Plan 05 Phase D). The original Excel files were not read.')]
  };
}

function adminContext_(store, request) {
  var callerEmail = request && request.callerEmail ? String(request.callerEmail).trim() : '';
  if (!callerEmail && typeof Session !== 'undefined' && Session && typeof Session.getActiveUser === 'function') {
    try {
      callerEmail = String(Session.getActiveUser().getEmail() || '').trim();
    } catch (e) {
      callerEmail = '';
    }
  }
  var adminEmails = [];
  if (store && typeof store.listRows === 'function') {
    store.listRows('SYSTEM_CONFIG').forEach(function (row) {
      var key = String(row.values['Setting'] || row.values['Config Key'] || row.values['Key'] || '').trim();
      if (key === 'ADMIN_EMAILS') {
        var raw = String(row.values['Value'] || row.values['Config Value'] || '');
        raw.split(',').forEach(function (item) {
          var email = item.trim().toLowerCase();
          if (email) adminEmails.push(email);
        });
      }
    });
  }
  return { callerEmail: callerEmail, adminEmails: adminEmails };
}

function commitCorrectTransaction_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var reference = String(request.transactionReference || '').trim();
  var lines = linesForReference_(store, reference);
  var access = correctionAccess_(lines, begun.user.displayName, begun.now, adminContext_(store, request));
  if (!access.ok) return access;
  var corrections = request.corrections;
  if (!Array.isArray(corrections) || !corrections.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A correction needs at least one field.')] };
  }
  var cancelled = auditCancelledMap_(auditValues_(store));
  if (cancelled[reference]) {
    return { ok: false, errors: [leanbotError_(reference, 'ALREADY_CANCELLED', 'A cancelled transaction is not corrected. Cancel remains the record (section 9).')] };
  }
  var planned = planCorrectionEdits_(store, begun, reference, lines, corrections, access.submittedAt, cancelled);
  if (!planned.ok) return planned;
  var audits = correctionAuditRows_(begun, reference, planned.diffs, request.reason);
  var missing = missingSheetHeaders_(store, [{ sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) }]);
  if (missing.length) return missingColumnResult_(missing);
  var serials = Object.keys(planned.patches);
  var index;
  for (index = 0; index < serials.length; index++) {
    var serial = serials[index];
    var master = findLeanbot_(store, serial);
    if (!master) {
      return { ok: false, errors: [leanbotError_(serial, 'NOT_FOUND', 'That serial is not on LEANBOT_MASTER.')] };
    }
    var committed = commitMasterFields_(master.values, planned.patches[serial], begun.context.dhpcPlaces, {
      now: begun.now,
      user: begun.user.displayName
    });
    var saved = store.updateObject('LEANBOT_MASTER', master.rowNumber, committed.values);
    if (!saved.ok) return missingColumnResult_(saved.missing);
  }
  var wrote = store.appendObjects('AUDIT_LOG', audits);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  return finishLeanbotCommit_(store, begun, request, reference, serials, {
    transactionReference: reference,
    corrected: true,
    message: 'Correction stored. The original log line was left as it was posted.'
  });
}

function commitCancelTransaction_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var reference = String(request.transactionReference || '').trim();
  var lines = linesForReference_(store, reference);
  var access = correctionAccess_(lines, begun.user.displayName, begun.now, adminContext_(store, request));
  if (!access.ok) return access;
  var cancelled = auditCancelledMap_(auditValues_(store));
  if (cancelled[reference]) {
    return { ok: false, errors: [leanbotError_(reference, 'ALREADY_CANCELLED', 'That transaction is already cancelled.')] };
  }
  var blocked = downstreamBlock_(store, reference, lines, access.submittedAt, cancelled);
  if (blocked) return blocked;
  var serials = [];
  var index;
  for (index = 0; index < lines.length; index++) {
    var line = lines[index];
    if (line.sheet !== 'LEANBOT_MOVEMENT_LOG' && line.sheet !== 'LEANBOT_INSPECTION_LOG') continue;
    var serial = serialKey_(line.values['Serial Number']);
    if (serial && serials.indexOf(serial) === -1) serials.push(serial);
  }
  var reversals = [];
  for (index = 0; index < serials.length; index++) {
    var restored = restoreSerialAfterCancel_(store, begun, serials[index], reference, lines);
    if (!restored.ok) return restored;
    if (restored.reversal) reversals.push(restored.reversal);
  }
  if (lines.some(function (line) { return line.sheet === 'MATERIALS_TRANSACTION_LOG'; })) {
    reversals.push('Materials stock follows the lines that remain.');
  }
  var mark = {
    'User': begun.user.displayName,
    'Date/Time': begun.now,
    'Action': 'Cancel transaction',
    'Affected Record': reference,
    'Previous Value': reversals.join('; '),
    'New Value': 'Cancelled',
    'Reason': request.reason || ''
  };
  var missing = missingSheetHeaders_(store, [{ sheet: 'AUDIT_LOG', keys: Object.keys(mark) }]);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = store.appendObjects('AUDIT_LOG', [mark]);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  var refreshed = refreshAfterHardening_(store, begun);
  if (!refreshed.ok) return refreshed;
  var result = {
    ok: true,
    transactionReference: reference,
    cancelled: true,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    serials: serials,
    message: 'Cancelled. The original lines stay in the log and drop out of operational totals.'
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function commitMasterDataChange_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  if (request.remove || request['delete'] || request.action === 'delete') {
    return { ok: false, errors: [leanbotError_('', 'PERMANENT_DELETE_BLOCKED', 'Master records are not deleted. Deactivate the row instead (section 10.3).')] };
  }
  var sheet = String(request.sheet || '').trim();
  var nameColumn = MASTER_NAME_COLUMNS[sheet];
  var checklist = sheet === 'KIT_COMPONENT_CONFIG';
  if (!nameColumn && !checklist) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'That sheet is not a master this change can update.')] };
  }
  var key = String(request.key || '').trim();
  if (!key) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A master change needs the current name or key.')] };
  }
  var rows = store.listRows(sheet);
  var found = null;
  rows.forEach(function (row) {
    if (masterRowKey_(sheet, row.values) === key) found = row;
  });
  if (!found) {
    return { ok: false, errors: [leanbotError_(key, 'NOT_FOUND', 'That master row was not found.')] };
  }
  var changes = request.changes || {};
  var fields = Object.keys(changes);
  if (!fields.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A master change needs at least one field.')] };
  }
  var frozenKeys = ['User ID', 'Serial Number'];
  if (!checklist) frozenKeys.push('Material ID');
  if (frozenKeys.some(function (field) { return Object.prototype.hasOwnProperty.call(changes, field); })) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'The key column stays. Deactivate a master instead of renaming its id (section 10.3).')] };
  }
  var headers = store.headers(sheet);
  var unknown = fields.filter(function (field) { return headers.indexOf(field) === -1; });
  if (unknown.length) return missingColumnResult_(unknown.map(function (field) { return sheet + ' [' + field + ']'; }));
  if (sheet === 'USER_MASTER' && Object.prototype.hasOwnProperty.call(changes, 'Access Level / Role')) {
    return {
      ok: false,
      errors: [leanbotError_('', 'ADMIN_UNPROVEN', 'Access Level / Role is not changed from a selected name. Section 8 does not prove an administrator, so that change is not self-service. Nothing was posted.')]
    };
  }
  if (Object.prototype.hasOwnProperty.call(changes, 'Active/Inactive')) {
    var flag = String(changes['Active/Inactive'] || '').trim();
    if (flag !== 'Active' && flag !== 'Inactive') {
      return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Active/Inactive must be Active or Inactive.')] };
    }
  }
  var similarNote = '';
  if (checklist) {
    var nextValues = objectCopy_(found.values);
    Object.keys(changes).forEach(function (field) { nextValues[field] = changes[field]; });
    var nextKey = checklistKey_(nextValues);
    var keyClash = rows.some(function (row) {
      return row.rowNumber !== found.rowNumber && checklistKey_(row.values) === nextKey;
    });
    if (keyClash) {
      return { ok: false, errors: [leanbotError_(key, 'DUPLICATE_MASTER', 'Another checklist row already uses "' + nextKey + '". Exact duplicates are blocked (section 10.3).')] };
    }
  }
  if (nameColumn && Object.prototype.hasOwnProperty.call(changes, nameColumn)) {
    var clash = masterNameClash_(rows, nameColumn, changes[nameColumn], found.rowNumber);
    if (clash.duplicate) {
      return { ok: false, errors: [leanbotError_(key, 'DUPLICATE_MASTER', 'Another row already uses "' + clash.duplicate + '". Exact duplicates are blocked (section 10.3).')] };
    }
    if (clash.similar.length && !request.allowSimilar) {
      return { ok: false, errors: [leanbotError_(key, 'SIMILAR_NAME', 'Similar names need an override: ' + clash.similar.join(', ') + ' (section 10.3).')] };
    }
    if (clash.similar.length && request.allowSimilar) similarNote = 'Similar-name override: ' + clash.similar.join(', ');
  }
  var logs = [];
  fields.forEach(function (field) {
    var previous = found.values[field] === undefined || found.values[field] === null ? '' : String(found.values[field]);
    var next = changes[field] === undefined || changes[field] === null ? '' : String(changes[field]);
    if (previous === next) return;
    var reason = request.reason || '';
    if (field === nameColumn && similarNote) reason = reason ? (reason + ' ' + similarNote) : similarNote;
    logs.push({
      'Field': sheet + ' | ' + key + ' | ' + field,
      'Old Value': previous,
      'New Value': next,
      'User ID': begun.user.id,
      'User Name': begun.user.displayName,
      'Date/Time': begun.now,
      'Reason': reason
    });
  });
  if (!logs.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Those fields already have the values you sent.')] };
  }
  var missing = missingSheetHeaders_(store, [{ sheet: 'MASTER_DATA_CHANGE_LOG', keys: Object.keys(logs[0]) }]);
  if (missing.length) return missingColumnResult_(missing);
  var saved = store.updateObject(sheet, found.rowNumber, changes);
  if (!saved.ok) return missingColumnResult_(saved.missing);
  var wrote = store.appendObjects('MASTER_DATA_CHANGE_LOG', logs);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  var result = {
    ok: true,
    sheet: sheet,
    key: key,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    message: 'Master change logged. The row was not deleted.'
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function commitInventoryBackup_(store, request, action, copied) {
  var begun = beginLeanbotCommit_(store, request || {});
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var payload = inventoryBackupPayload_(store, begun.now);
  var note = BACKUP_UNVERIFIED_NOTE;
  if (copied && copied.fileId) note = note + ' File ' + copied.fileId + '.';
  var history = {
    'Date/Time': begun.now,
    'Action': action || 'Create backup',
    'Note': note
  };
  var missing = missingSheetHeaders_(store, [{ sheet: 'BACKUP_HISTORY', keys: Object.keys(history) }]);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = store.appendObjects('BACKUP_HISTORY', [history]);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  payload.sheets.BACKUP_HISTORY = store.listRows('BACKUP_HISTORY').map(function (row) { return objectCopy_(row.values); });
  var result = {
    ok: true,
    verified: false,
    message: BACKUP_UNVERIFIED_NOTE,
    backup: payload,
    fileId: copied && copied.fileId ? copied.fileId : '',
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function commitInventoryRestore_(store, request) {
  if (!request || request.confirmRestore !== 'RESTORE') {
    return { ok: false, errors: [leanbotError_('', 'RESTORE_NOT_CONFIRMED', RESTORE_WARNING)] };
  }
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var backup = request.backup;
  if (!backup || !backup.sheets) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A restore needs the backup payload.')] };
  }
  if (backup.spreadsheetId && backup.spreadsheetId !== DHPC_INVENTORY_SPREADSHEET_ID) {
    return { ok: false, errors: [leanbotError_('', 'WRONG_SPREADSHEET', 'A restore runs only for the named inventory spreadsheet.')] };
  }
  var safety = commitInventoryBackup_(store, {
    processedBy: request.processedBy,
    reason: 'Safety backup before restore'
  }, 'Safety backup', request.driveSafetyFileId ? { fileId: request.driveSafetyFileId } : null);
  if (!safety.ok) return safety;
  var names = Object.keys(backup.sheets);
  var index;
  for (index = 0; index < names.length; index++) {
    if (names[index] === 'BACKUP_HISTORY') continue;
    var replaced = store.replaceRows(names[index], backup.sheets[names[index]] || []);
    if (!replaced.ok) return missingColumnResult_(replaced.missing);
  }
  var history = {
    'Date/Time': begun.now,
    'Action': 'Restore',
    'Note': 'Restored from a backup after a safety copy. ' + BACKUP_UNVERIFIED_NOTE
  };
  var wrote = store.appendObjects('BACKUP_HISTORY', [history]);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  return {
    ok: true,
    verified: false,
    message: RESTORE_WARNING,
    safetyBackup: safety.backup,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id
  };
}

function planCorrectionEdits_(store, begun, reference, lines, corrections, submittedAt, cancelled) {
  var diffs = [];
  var patches = {};
  var errors = [];
  corrections.forEach(function (correction) {
    var field = String(correction.field || '').trim();
    var serial = leanbotTextSerial_(correction.serialNumber || '');
    if (field === 'Serial Number' || field === 'Transaction ID / Transaction Reference' || field === 'Transaction Reference') {
      errors.push(leanbotError_('', 'VALIDATION', 'The serial number and the transaction reference stay as posted.'));
      return;
    }
    if (field === 'Quantity' || field === 'Transaction Type' || field === 'Stock Bucket') {
      errors.push(leanbotError_('', 'VALIDATION', 'A materials quantity is not overwritten. Cancel the transaction when that is safe, or post a stock adjustment with a reason (section 9).'));
      return;
    }
    if (field === 'Overall Condition') {
      var inspection = lineOnSheet_(lines, 'LEANBOT_INSPECTION_LOG', serial.ok ? serial.serial : '');
      if (!inspection) {
        errors.push(leanbotError_('', 'VALIDATION', 'Overall Condition is corrected on the inspection that posted it.'));
        return;
      }
      if (inspection.values['Completion'] !== 'Complete') {
        errors.push(leanbotError_(serial.serial, 'VALIDATION', 'A draft inspection is not the official condition (section 5.3).'));
        return;
      }
      if (laterActivity_(sheetValueList_(store, 'LEANBOT_INSPECTION_LOG'), 'Serial Number', serial.serial, submittedAt, reference, cancelled)) {
        errors.push(leanbotError_(serial.serial, 'UNSAFE_REVERSAL', 'A later inspection blocks changing this result. Automatic correction stopped (section 9).'));
        return;
      }
      var nextCondition = String(correction.value || '').trim();
      if (DHPC_FIXED_VALUES.overallCondition.indexOf(nextCondition) === -1) {
        errors.push(leanbotError_(serial.serial, 'VALIDATION', 'Overall Condition must be one of the section 4.3 values.'));
        return;
      }
      diffs.push({ serial: serial.serial, field: field, previous: inspection.values['Overall Condition'] || '', next: nextCondition });
      patches[serial.serial] = patches[serial.serial] || {};
      patches[serial.serial].overallCondition = nextCondition;
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(MOVEMENT_CORRECTION_FIELDS, field)) {
      errors.push(leanbotError_('', 'VALIDATION', 'That field cannot be corrected from here.'));
      return;
    }
    if (!serial.ok) {
      errors.push(serial.error);
      return;
    }
    var movement = lineOnSheet_(lines, 'LEANBOT_MOVEMENT_LOG', serial.serial);
    if (!movement) {
      errors.push(leanbotError_(serial.serial, 'NOT_FOUND', 'That serial is not on this movement.'));
      return;
    }
    var previous = movement.values[field] === undefined || movement.values[field] === null ? '' : String(movement.values[field]);
    var next = correction.value === undefined || correction.value === null ? '' : String(correction.value).trim();
    var masterKey = MOVEMENT_CORRECTION_FIELDS[field];
    if (masterKey) {
      if (!next) {
        errors.push(leanbotError_(serial.serial, 'VALIDATION', field + ' needs a value. Clearing it is a movement, not a blank correction.'));
        return;
      }
      if (laterActivity_(sheetValueList_(store, 'LEANBOT_MOVEMENT_LOG'), 'Serial Number', serial.serial, submittedAt, reference, cancelled)) {
        errors.push(leanbotError_(serial.serial, 'UNSAFE_REVERSAL', 'A later movement blocks changing this location. Automatic correction stopped (section 9).'));
        return;
      }
      var current = masterStateFromRow_(findLeanbot_(store, serial.serial).values);
      var message = correctionAssignmentMessage_(begun.context, masterKey, next, current);
      if (message) {
        errors.push(leanbotError_(serial.serial, 'VALIDATION', message));
        return;
      }
      patches[serial.serial] = patches[serial.serial] || {};
      patches[serial.serial][masterKey] = next;
    }
    diffs.push({ serial: serial.serial, field: field, previous: previous, next: next });
  });
  if (errors.length) return { ok: false, errors: errors };
  if (!diffs.length) return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A correction needs at least one field.')] };
  return { ok: true, diffs: diffs, patches: patches };
}

function correctionAssignmentMessage_(context, masterKey, value, current) {
  if (masterKey === 'physicalLocation') return locationError_(context, value, current.physicalLocation);
  if (masterKey === 'assignedSchool') return assignmentError_(context.schools, value, 'Assigned school', current.assignedSchool);
  return assignmentError_(context.partners, value, 'Assigned business partner', current.assignedBusinessPartner);
}

function correctionAuditRows_(begun, reference, diffs, reason) {
  return diffs.map(function (diff) {
    return {
      'User': begun.user.displayName,
      'Date/Time': begun.now,
      'Action': 'Correct transaction',
      'Affected Record': reference + ' | ' + diff.serial + ' | ' + diff.field,
      'Previous Value': diff.previous,
      'New Value': diff.next,
      'Reason': reason || ''
    };
  });
}

function restoreSerialAfterCancel_(store, begun, serial, reference, lines) {
  var master = findLeanbot_(store, serial);
  if (!master) return { ok: true };
  var patch = {};
  lines.forEach(function (line) {
    if (serialKey_(line.values['Serial Number']) !== serial) return;
    if (line.sheet === 'LEANBOT_MOVEMENT_LOG') {
      patch.physicalLocation = line.values['Previous Physical Location'] || '';
      patch.assignedSchool = line.values['Previous Assigned School'] || '';
      patch.assignedBusinessPartner = line.values['Previous Assigned Business Partner'] || '';
      if (line.values['Transaction Type'] === 'Retirement/disposal') patch.retired = false;
      if (line.values['Transaction Type'] === 'Borrowing for events, demonstrations or temporary use') patch.borrowed = false;
      if (line.values['Transaction Type'] === 'Repair/maintenance') patch.repairOpen = false;
    }
    if (line.sheet === 'LEANBOT_INSPECTION_LOG' && line.values['Completion'] === 'Complete' &&
      master.values['Latest Inspection ID'] === line.values['Inspection ID']) {
      var prior = previousCompleteInspection_(store, serial, reference);
      patch.overallCondition = prior ? (prior['Overall Condition'] || 'Incomplete') : 'Incomplete';
      patch.latestInspectionId = prior ? (prior['Inspection ID'] || '') : '';
      patch.latestInspectionDate = prior ? (prior['Inspection Date'] || '') : '';
    }
  });
  if (!Object.keys(patch).length) return { ok: true, reversal: '' };
  var committed = commitMasterFields_(master.values, patch, begun.context.dhpcPlaces, {
    now: begun.now,
    user: begun.user.displayName
  });
  var saved = store.updateObject('LEANBOT_MASTER', master.rowNumber, committed.values);
  if (!saved.ok) return saved;
  var reversal = serial + ': ' + Object.keys(patch).map(function (field) {
    return field + '=' + patch[field];
  }).join(', ');
  return { ok: true, reversal: reversal };
}

function previousCompleteInspection_(store, serial, skipReference) {
  var best = null;
  store.listRows('LEANBOT_INSPECTION_LOG').forEach(function (row) {
    var values = row.values;
    if (serialKey_(values['Serial Number']) !== serial) return;
    if (values['Completion'] !== 'Complete') return;
    if (transactionRefOf_(values) === skipReference) return;
    var time = rowTimeMs_(values['System Timestamp']);
    if (isNaN(time)) return;
    if (!best || time >= best.time) best = { time: time, values: values };
  });
  return best ? best.values : null;
}

function downstreamBlock_(store, reference, lines, submittedAt, cancelled) {
  var index;
  for (index = 0; index < lines.length; index++) {
    var values = lines[index].values;
    var serial = serialKey_(values['Serial Number']);
    var materialId = String(values['Material ID'] || '').trim();
    var blocked = false;
    if (serial && lines[index].sheet !== 'MATERIALS_TRANSACTION_LOG') {
      blocked = laterActivity_(sheetValueList_(store, 'LEANBOT_MOVEMENT_LOG'), 'Serial Number', serial, submittedAt, reference, cancelled) ||
        laterActivity_(sheetValueList_(store, 'LEANBOT_INSPECTION_LOG'), 'Serial Number', serial, submittedAt, reference, cancelled) ||
        laterActivity_(sheetValueList_(store, 'LEANBOT_REPAIR_LOG'), 'Serial Number', serial, submittedAt, reference, cancelled);
    }
    if (materialId) {
      blocked = blocked || laterActivity_(sheetValueList_(store, 'MATERIALS_TRANSACTION_LOG'), 'Material ID', materialId, submittedAt, reference, cancelled);
    }
    if (blocked) {
      return {
        ok: false,
        errors: [leanbotError_(serial || materialId, 'UNSAFE_REVERSAL', 'A later transaction makes automatic cancellation unsafe. An administrator review is required, and section 8 does not prove an administrator. Nothing was posted.')]
      };
    }
  }
  return null;
}

function linesForReference_(store, reference) {
  var lines = [];
  if (!reference) return lines;
  function take(sheet) {
    store.listRows(sheet).forEach(function (row) {
      if (transactionRefOf_(row.values) === reference) {
        lines.push({ sheet: sheet, rowNumber: row.rowNumber, values: row.values });
      }
    });
  }
  take('LEANBOT_MOVEMENT_LOG');
  take('LEANBOT_INSPECTION_LOG');
  take('LEANBOT_REPAIR_LOG');
  take('MATERIALS_TRANSACTION_LOG');
  return lines;
}

function lineOnSheet_(lines, sheet, serial) {
  var index;
  for (index = 0; index < lines.length; index++) {
    if (lines[index].sheet !== sheet) continue;
    if (!serial || serialKey_(lines[index].values['Serial Number']) === serial) return lines[index];
  }
  return null;
}

function sheetValueList_(store, name) {
  return store.listRows(name).map(function (row) { return row.values; });
}

function auditValues_(store) {
  return sheetValueList_(store, 'AUDIT_LOG');
}

function masterRowKey_(sheet, values) {
  if (sheet === 'VERSION_MASTER') {
    return String(values['Kit Type'] || '').trim() + '|' + String(values['Version'] || '').trim();
  }
  if (sheet === 'KIT_COMPONENT_CONFIG') return checklistKey_(values);
  return String(values[MASTER_NAME_COLUMNS[sheet]] || '').trim();
}

function checklistKey_(values) {
  return ['Kit Type', 'Version', 'Material ID'].map(function (field) {
    return String(values[field] || '').trim();
  }).join('|');
}

function designatedBackupFolder_(folderId) {
  var id = String(folderId || '').trim();
  if (!id) {
    return {
      ok: false,
      errors: [leanbotError_('', 'BACKUP_FOLDER', 'A backup file needs the designated Drive folder. No folder was named, so no Drive file was created (section 16).')]
    };
  }
  return { ok: true, folderId: id };
}

function inventoryBackupPayload_(store, now) {
  var sheets = {};
  DHPC_SHEET_STRUCTURE.forEach(function (spec) {
    sheets[spec.name] = store.listRows(spec.name).map(function (row) { return objectCopy_(row.values); });
  });
  return {
    createdAt: now.toISOString(),
    verified: false,
    spreadsheetId: DHPC_INVENTORY_SPREADSHEET_ID,
    sheets: sheets
  };
}

function refreshAfterHardening_(store, begun) {
  if (typeof refreshCalculatedViews_ === 'function') {
    return refreshCalculatedViews_(store, { user: begun.user.displayName, now: begun.now });
  }
  if (typeof refreshMaterialsCalculated_ === 'function') {
    return refreshMaterialsCalculated_(store, { user: begun.user.displayName, now: begun.now });
  }
  return { ok: true };
}

function objectCopy_(value) {
  if (value instanceof Date) return new Date(value.getTime());
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(objectCopy_);
  var copy = {};
  Object.keys(value).forEach(function (key) { copy[key] = objectCopy_(value[key]); });
  return copy;
}

function copyNamedSpreadsheetFile_(folderId) {
  var gate = namedInventorySpreadsheet_();
  if (!gate.ok) return gate;
  var folder = designatedBackupFolder_(folderId);
  if (!folder.ok) return folder;
  try {
    var source = DriveApp.getFileById(gate.spreadsheet.getId());
    var destination = DriveApp.getFolderById(folder.folderId);
    var copy = source.makeCopy('DHPC inventory backup ' + new Date().toISOString(), destination);
    return { ok: true, fileId: copy.getId(), fileName: copy.getName(), verified: false };
  } catch (error) {
    return {
      ok: false,
      errors: [leanbotError_('', 'BACKUP_FAILED', 'The backup file was not created. ' + String(error && error.message ? error.message : error))]
    };
  }
}
