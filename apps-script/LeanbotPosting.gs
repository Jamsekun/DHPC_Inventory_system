/**
 * Leanbot registration, movement, inspection, and repair posts.
 *
 * Public functions, each under an Apps Script lock (section 17):
 * - postLeanbotRegistration: creates one LEANBOT_MASTER row and AUDIT_LOG rows.
 * - postLeanbotMovements: appends LEANBOT_MOVEMENT_LOG, updates the master, audits.
 *   Repair/maintenance and "Repair will not be attempted again" also append
 *   LEANBOT_REPAIR_LOG. One reference covers every serial. All-or-nothing.
 * - postLeanbotInspection: appends LEANBOT_INSPECTION_LOG and
 *   INSPECTION_COMPONENT_DETAILS. A finalized inspection may update the master.
 *   Fixed, Replaced, and Added append MATERIALS_TRANSACTION_LOG on that same
 *   reference. Material ID is the only component link (section 5.2).
 *   When MaterialsPosting.gs is loaded, a stock post also refreshes the
 *   materials master balances and the stock views.
 * - postLeanbotRepair: appends the movement and LEANBOT_REPAIR_LOG, updates
 *   the master through the same path, and posts any component and stock lines.
 * - postLeanbotRepairBulk: reads a checking-file batch. It appends one
 *   LEANBOT_REPAIR_LOG row and a dated master remark per known serial.
 *   It does not change Version, location, or materials stock. A failed
 *   line holds the whole batch and writes nothing. Not deployed.
 *
 * Unknown serials append PENDING_SERIAL_REVIEW and do not create a master row
 * (section 3.2). Processed By is a USER_MASTER display name, not a login
 * (section 8.2). When Views.gs is loaded, a successful post refreshes the
 * calculated views. This file does not call ensureSheetStructure and does
 * not deploy.
 */

function postLeanbotRegistration(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitLeanbotRegistration_(store, request || {});
  });
}

function postLeanbotRegistrationBatch(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitLeanbotRegistrationBatch_(store, request || {});
  });
}

function postLeanbotMovements(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitLeanbotMovements_(store, request || {});
  });
}

function postLeanbotInspection(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitLeanbotInspection_(store, request || {});
  });
}

function postLeanbotRepair(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitLeanbotRepair_(store, request || {});
  });
}

function postLeanbotRepairBulk(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitRepairCheckingBulk_(store, request || {});
  });
}

function runUnderLeanbotLock_(work, dependencies) {
  var deps = dependencies || {};
  var acquire = deps.tryLock || function () {
    var lock = LockService.getScriptLock();
    var held = lock.tryLock(30000);
    return {
      ok: held,
      release: function () { lock.releaseLock(); }
    };
  };
  var attempt = acquire();
  if (!attempt.ok) {
    return {
      ok: false,
      errors: [leanbotError_('', 'LOCK_TIMEOUT', 'Another post is still finishing. Try again.')]
    };
  }
  try {
    return work(deps.store || leanbotSheetStore_());
  } finally {
    attempt.release();
  }
}

function postLeanbotFieldEdit(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitLeanbotFieldEdit_(store, request || {});
  });
}

function commitLeanbotFieldEdit_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var serial = leanbotTextSerial_(request.serialNumber);
  if (!serial.ok) return { ok: false, errors: [serial.error] };
  var master = findLeanbot_(store, serial.serial);
  if (!master) {
    return { ok: false, errors: [leanbotError_(serial.serial, 'UNKNOWN_SERIAL', 'That serial is not on LEANBOT_MASTER.')] };
  }
  var current = masterStateFromRow_(master.values);
  var planned = planLeanbotFieldEdit_(current, request);
  if (!planned.ok) return { ok: false, errors: planned.errors };
  if (planned.unchanged) {
    return { ok: true, unchanged: true, serials: [serial.serial], field: planned.column };
  }
  var committed = commitMasterFields_(master.values, planned.patch, begun.context.dhpcPlaces, {
    now: begun.now,
    user: begun.user.displayName,
    isNew: false
  });
  var audits = auditRows_(begun.user, begun.now, 'Edit Leanbot field', serial.serial, planned.column, committed.diffs, request.reason || '');
  var missing = missingSheetHeaders_(store, [
    { sheet: 'LEANBOT_MASTER', keys: Object.keys(committed.values) },
    { sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) }
  ]);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = store.updateObject('LEANBOT_MASTER', master.rowNumber, committed.values);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  wrote = store.appendObjects('AUDIT_LOG', audits);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  var result = finishLeanbotCommit_(store, begun, request, '', [serial.serial], { field: planned.column });
  return result;
}

function commitLeanbotRegistration_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var planned = planRegistration_(request, begun.context);
  if (!planned.ok) return { ok: false, errors: planned.errors };
  if (findLeanbot_(store, planned.serial)) {
    return { ok: false, errors: [leanbotError_(planned.serial, 'DUPLICATE_SERIAL', 'That serial number is already on LEANBOT_MASTER (section 3.1).')] };
  }
  var txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
  var committed = commitMasterFields_(blankMaster_(), planned.patch, begun.context.dhpcPlaces, {
    now: begun.now,
    user: begun.user.displayName,
    isNew: true
  });
  var audits = auditRows_(begun.user, begun.now, 'Register Leanbot', planned.serial, txn, committed.diffs, request.reason);
  var missing = missingSheetHeaders_(store, [
    { sheet: 'LEANBOT_MASTER', keys: Object.keys(committed.values) },
    { sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) }
  ]);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = store.appendObjects('LEANBOT_MASTER', [committed.values]);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  wrote = store.appendObjects('AUDIT_LOG', audits);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  return finishLeanbotCommit_(store, begun, request, txn, [planned.serial]);
}

function commitLeanbotRegistrationBatch_(store, request) {
  var rows = request.rows || request.lines || [];
  if (!rows.length) {
    return {
      ok: false,
      added: [],
      skipped: [],
      errors: [leanbotError_('', 'VALIDATION', 'A registration batch needs at least one row.')]
    };
  }
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var known = existingSerialSet_(store);
  var seen = {};
  var accepted = [];
  var skipped = [];
  rows.forEach(function (row) {
    var planned = planRegistration_(row, begun.context);
    if (!planned.ok) {
      var error = planned.errors && planned.errors[0];
      skipped.push({
        serial: (error && error.serialNumber) || String(row.serialNumber || ''),
        reason: (error && error.message) || 'Rejected.'
      });
      return;
    }
    if (seen[planned.serial] || known[planned.serial]) {
      skipped.push({
        serial: planned.serial,
        reason: 'That serial number is already on LEANBOT_MASTER (section 3.1).'
      });
      return;
    }
    seen[planned.serial] = true;
    accepted.push(planned);
  });
  if (!accepted.length) return { ok: true, added: [], skipped: skipped };
  var txnIds = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', accepted.length);
  var masters = [];
  var audits = [];
  var added = [];
  accepted.forEach(function (planned, index) {
    var committed = commitMasterFields_(blankMaster_(), planned.patch, begun.context.dhpcPlaces, {
      now: begun.now,
      user: begun.user.displayName,
      isNew: true
    });
    masters.push(committed.values);
    auditRows_(begun.user, begun.now, 'Register Leanbot', planned.serial, txnIds[index], committed.diffs, request.reason).forEach(function (audit) {
      audits.push(audit);
    });
    added.push(planned.serial);
  });
  var wrote = store.appendObjects('LEANBOT_MASTER', masters);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  wrote = store.appendObjects('AUDIT_LOG', audits);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  var finished = finishLeanbotCommit_(store, begun, request, txnIds[0], added);
  if (!finished.ok) return finished;
  finished.added = added;
  finished.skipped = skipped;
  return finished;
}

function existingSerialSet_(store) {
  var set = {};
  var serials = typeof store.serialKeys === 'function'
    ? store.serialKeys('LEANBOT_MASTER')
    : store.listRows('LEANBOT_MASTER').map(function (row) { return serialKey_(row.values['Serial Number']); });
  serials.forEach(function (serial) {
    if (serial) set[serial] = true;
  });
  return set;
}

function commitLeanbotMovements_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var lines = requestLines_(request);
  if (!lines.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A movement needs at least one serial number.')] };
  }
  var reviewed = reviewSerialLines_(store, begun, request, lines, function (current, line) {
    return planMovement_(current, movementInput_(request, line), begun.context);
  });
  if (!reviewed.ok) return reviewed;
  return writeLeanbotBundle_(store, begun, request, reviewed.plans, []);
}

function commitLeanbotInspection_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var lines = requestLines_(request);
  if (!lines.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'An inspection needs at least one serial number.')] };
  }
  var reviewed = reviewSerialLines_(store, begun, request, lines, function (current, line) {
    var recordOnly = !!(request.recordOnly || request.outcome === 'inspected' || line.outcome === 'inspected');
    var dated = checkingInspectionDate_(line.inspectionDate || request.inspectionDate, begun.transactionDate);
    if (!dated.ok) return failPlan_(current.serialNumber, 'VALIDATION', dated.message);
    var when = dated.date || begun.transactionDate;
    var components = planComponentSet_(current, componentInput_(request, line), begun.context);
    if (!components.ok) return components;
    if (components.skipped && !recordOnly) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'An inspection needs its component lines.');
    }
    if (recordOnly && components.skipped) {
      var human = String(line.remarks != null ? line.remarks : (request.remarks || '')).trim();
      var patch = {};
      if (human) {
        var note = historyDate_(when) + ': ' + human;
        patch.remarks = current.remarks ? current.remarks + '\n' + note : note;
      }
      return {
        ok: true,
        patch: patch,
        components: {
          skipped: false,
          draft: true,
          condition: 'Incomplete',
          components: [],
          stockLines: [],
          inspectionDate: when
        },
        movementType: '',
        writeRepairLog: false,
        logPreviousLocation: current.physicalLocation,
        logNewLocation: current.physicalLocation,
        logPreviousSchool: current.assignedSchool,
        logNewSchool: current.assignedSchool,
        logPreviousPartner: current.assignedBusinessPartner,
        logNewPartner: current.assignedBusinessPartner
      };
    }
    components.inspectionDate = when;
    return {
      ok: true,
      patch: components.draft ? {} : {
        overallCondition: components.condition,
        latestInspectionDate: when,
        latestInspectionId: ''
      },
      components: components,
      movementType: '',
      writeRepairLog: false,
      logPreviousLocation: current.physicalLocation,
      logNewLocation: current.physicalLocation,
      logPreviousSchool: current.assignedSchool,
      logNewSchool: current.assignedSchool,
      logPreviousPartner: current.assignedBusinessPartner,
      logNewPartner: current.assignedBusinessPartner
    };
  });
  if (!reviewed.ok) return reviewed;
  return writeLeanbotBundle_(store, begun, request, reviewed.plans, []);
}

function commitLeanbotRepair_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var lines = requestLines_(request);
  if (!lines.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A repair needs at least one serial number.')] };
  }
  var reviewed = reviewSerialLines_(store, begun, request, lines, function (current, line) {
    var repairInput = repairInput_(request, line);
    var planned = planRepair_(current, repairInput, begun.context);
    if (!planned.ok) return planned;
    var components = planComponentSet_(current, repairInput, begun.context);
    if (!components.ok) return components;
    if (!components.skipped && !components.draft) {
      var disagreement = repairAgreesWithInspection_(repairInput.outcome, components.condition);
      if (disagreement) return failPlan_(current.serialNumber, 'VALIDATION', disagreement);
    }
    planned.components = components.skipped ? null : components;
    planned.visitLocation = String(repairInput.visitLocation || '').trim();
    planned.outcome = String(repairInput.outcome || '').trim();
    return planned;
  });
  if (!reviewed.ok) return reviewed;
  return writeLeanbotBundle_(store, begun, request, reviewed.plans, []);
}

function beginLeanbotCommit_(store, request) {
  var submissionId = String(request.clientSubmissionId || '').trim();
  if (submissionId) {
    var prior = store.getSubmission(submissionId);
    if (prior) {
      prior.replayed = true;
      return { replay: prior };
    }
  }
  var context = buildLeanbotContext_(store);
  var user = findActiveUser_(context, request.processedBy);
  if (!user.ok) return { ok: false, errors: [user.error] };
  var now = store.now();
  var when = transactionDate_(request.transactionDate, now);
  if (!when) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Transaction Date is not a valid date.')] };
  }
  return {
    ok: true,
    submissionId: submissionId,
    context: context,
    user: user.user,
    now: now,
    transactionDate: when
  };
}

function reviewSerialLines_(store, begun, request, lines, planLine) {
  var errors = [];
  var unknowns = [];
  var plans = [];
  var seen = {};
  lines.forEach(function (line) {
    var serial = leanbotTextSerial_(line.serialNumber);
    if (!serial.ok) {
      errors.push(serial.error);
      return;
    }
    if (seen[serial.serial]) {
      errors.push(leanbotError_(serial.serial, 'DUPLICATE_IN_BATCH', 'That serial is repeated in this post. Nothing was written.'));
      return;
    }
    seen[serial.serial] = true;
    var master = findLeanbot_(store, serial.serial);
    if (!master) {
      unknowns.push({ serial: serial.serial, line: line });
      return;
    }
    var current = masterStateFromRow_(master.values);
    var planned = planLine(current, line);
    if (!planned.ok) {
      errors = errors.concat(planned.errors);
      return;
    }
    plans.push({ serial: serial.serial, master: master, plan: planned });
  });
  if (unknowns.length || errors.length) {
    return flagUnknownSerials_(store, begun, request, unknowns, errors);
  }
  var stockLines = [];
  plans.forEach(function (item) {
    var components = item.plan.components;
    if (components && !components.draft) {
      components.stockLines.forEach(function (stockLine) {
        stockLines.push(stockLine);
      });
    }
  });
  var stockErrors = stockCoverErrors_(begun.context.balances, stockLines);
  if (stockErrors.length) return { ok: false, errors: stockErrors };
  return { ok: true, plans: plans };
}

function flagUnknownSerials_(store, begun, request, unknowns, errors) {
  var pendingErrors = unknowns.map(function (item) {
    return leanbotError_(item.serial, 'UNKNOWN_SERIAL', 'Unknown serial numbers are flagged for review and do not create a LEANBOT_MASTER row (section 3.2).');
  });
  var allErrors = pendingErrors.concat(errors);
  if (!unknowns.length) return { ok: false, errors: allErrors };
  var rows = unknowns.map(function (item) {
    return {
      'Serial Number': item.serial,
      'Source Workbook': item.line.sourceWorkbook || request.sourceWorkbook || '',
      'Source Sheet': item.line.sourceSheet || request.sourceSheet || '',
      'Source Row': item.line.sourceRow || request.sourceRow || '',
      'User': begun.user.displayName,
      'Date/Time': begun.now
    };
  });
  var audits = [];
  rows.forEach(function (row) {
    audits.push({
      'User': begun.user.displayName,
      'Date/Time': begun.now,
      'Action': 'Pending serial review',
      'Affected Record': row['Serial Number'],
      'Previous Value': '',
      'New Value': [row['Source Workbook'], row['Source Sheet'], row['Source Row']].join(' / '),
      'Reason': request.reason || ''
    });
  });
  var missing = missingSheetHeaders_(store, [
    { sheet: 'PENDING_SERIAL_REVIEW', keys: Object.keys(rows[0]) },
    { sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) }
  ]);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = store.appendObjects('PENDING_SERIAL_REVIEW', rows);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  wrote = store.appendObjects('AUDIT_LOG', audits);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  return {
    ok: false,
    errors: allErrors,
    pendingSerials: unknowns.map(function (item) { return item.serial; })
  };
}

function writeLeanbotBundle_(store, begun, request, plans, extraAudits) {
  var inspectionCount = plans.filter(function (item) {
    return item.plan.components && !item.plan.components.skipped;
  }).length;
  var stockCount = 0;
  plans.forEach(function (item) {
    var components = item.plan.components;
    if (components && !components.draft) stockCount += components.stockLines.length;
  });
  var txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
  var inspectionIds = nextSequenceIds_(usedIds_(store, 'INS'), 'INS', inspectionCount);
  var lineIds = nextSequenceIds_(usedIds_(store, 'MLN'), 'MLN', stockCount);
  var inspectionCursor = 0;
  var lineCursor = 0;
  var movements = [];
  var repairs = [];
  var inspections = [];
  var componentRows = [];
  var stockRows = [];
  var audits = extraAudits ? extraAudits.slice() : [];
  var updates = [];
  plans.forEach(function (item) {
    var plan = item.plan;
    var patch = copyPatch_(plan.patch);
    var components = plan.components;
    if (components && !components.skipped) {
      var inspectionId = inspectionIds[inspectionCursor];
      inspectionCursor += 1;
      inspections.push({
        'Inspection ID': inspectionId,
        'Transaction ID / Transaction Reference': txn,
        'Serial Number': item.serial,
        'Inspection Date': (components && components.inspectionDate) || begun.transactionDate,
        'Completion': components.draft ? 'Draft' : 'Complete',
        'Overall Condition': components.condition,
        'Processed By': begun.user.displayName,
        'System Timestamp': begun.now
      });
      if (components.components && components.components.length) {
        componentRows.push(wideComponentRow_(txn, item.serial, components.components));
      }
      if (!components.draft) {
        patch.latestInspectionId = inspectionId;
        if (!Object.prototype.hasOwnProperty.call(patch, 'latestInspectionDate')) {
          patch.latestInspectionDate = begun.transactionDate;
        }
        components.stockLines.forEach(function (stockLine) {
          var lineId = lineIds[lineCursor];
          lineCursor += 1;
          stockRows.push({
            'Transaction Reference': txn,
            'Line ID': lineId,
            'Date': begun.transactionDate,
            'Material ID': stockLine.materialId,
            'Transaction Type': stockLine.transactionType,
            'Quantity': stockLine.quantity,
            'Stock Bucket': stockLine.bucket,
            'Reference Number': txn,
            'Received From / Released To': item.serial,
            'Processed By': begun.user.displayName,
            'Remarks': stockLine.action + ' on ' + item.serial,
            'System Timestamp': begun.now
          });
        });
      }
    }
    var committed = null;
    if (plan.movementType || (components && !components.draft) || Object.keys(patch).length) {
      committed = commitMasterFields_(item.master.values, patch, begun.context.dhpcPlaces, {
        now: begun.now,
        user: begun.user.displayName,
        isNew: false
      });
      updates.push({ rowNumber: item.master.rowNumber, values: committed.values });
    }
    if (plan.movementType) {
      movements.push({
        'Transaction ID / Transaction Reference': txn,
        'Serial Number': item.serial,
        'Transaction Type': plan.movementType,
        'Transaction Date': begun.transactionDate,
        'Previous Physical Location': plan.logPreviousLocation,
        'New Physical Location': plan.logNewLocation,
        'Previous Assigned School': plan.logPreviousSchool,
        'New Assigned School': plan.logNewSchool,
        'Previous Assigned Business Partner': plan.logPreviousPartner,
        'New Assigned Business Partner': plan.logNewPartner,
        'Reference Document': plan.referenceDocument || request.referenceDocument || '',
        'Processed By': begun.user.displayName,
        'Remarks': plan.remarks || '',
        'System Timestamp': begun.now
      });
      if (plan.soldOrLeased) movements[movements.length - 1]['Sold or Leased'] = plan.soldOrLeased;
      if (plan.expectedReturnDate) movements[movements.length - 1]['Expected Return Date'] = plan.expectedReturnDate;
    }
    if (plan.writeRepairLog) {
      repairs.push({
        'Transaction ID / Transaction Reference': txn,
        'Serial Number': item.serial,
        'Transaction Type': plan.movementType,
        'Visit Location': plan.visitLocation || '',
        'Outcome': plan.outcome || '',
        'Processed By': begun.user.displayName,
        'Remarks': plan.remarks || '',
        'System Timestamp': begun.now
      });
    }
    var action = plan.movementType || (components && components.draft ? 'Inspection draft' : 'Inspection');
    audits = audits.concat(auditRows_(
      begun.user,
      begun.now,
      action,
      item.serial,
      txn,
      committed ? committed.diffs : [],
      request.reason
    ));
  });
  var componentEvents = componentRepairEventsFromPlans_(plans, begun.context, store);
  var componentPlan = planComponentRepairReleases_(store, componentEvents, request);
  if (!componentPlan.ok) return { ok: false, errors: componentPlan.errors };
  var componentStock = componentStockRows_(store, txn, begun.transactionDate, begun.user.displayName, begun.now, componentPlan);
  var checks = [{ sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) }];
  if (movements.length) checks.push({ sheet: 'LEANBOT_MOVEMENT_LOG', keys: Object.keys(movements[0]) });
  if (repairs.length) checks.push({ sheet: 'LEANBOT_REPAIR_LOG', keys: Object.keys(repairs[0]) });
  if (inspections.length) checks.push({ sheet: 'LEANBOT_INSPECTION_LOG', keys: Object.keys(inspections[0]) });
  if (componentRows.length) checks.push({ sheet: 'INSPECTION_COMPONENT_DETAILS', keys: Object.keys(componentRows[0]) });
  if (stockRows.length) checks.push({ sheet: 'MATERIALS_TRANSACTION_LOG', keys: Object.keys(stockRows[0]) });
  if (componentStock.length) checks.push({ sheet: 'COMPONENT_STOCK_LOG', keys: Object.keys(componentStock[0]) });
  if (stockRows.length && typeof materialsViewChecks_ === 'function') {
    checks = checks.concat(materialsViewChecks_());
  }
  if (updates.length) checks.push({ sheet: 'LEANBOT_MASTER', keys: Object.keys(updates[0].values) });
  var missing = missingSheetHeaders_(store, checks);
  if (missing.length) return missingColumnResult_(missing);
  var sheets = [
    ['LEANBOT_MOVEMENT_LOG', movements],
    ['LEANBOT_REPAIR_LOG', repairs],
    ['LEANBOT_INSPECTION_LOG', inspections],
    ['INSPECTION_COMPONENT_DETAILS', componentRows],
    ['MATERIALS_TRANSACTION_LOG', stockRows],
    ['COMPONENT_STOCK_LOG', componentStock],
    ['AUDIT_LOG', audits]
  ];
  var s;
  for (s = 0; s < sheets.length; s++) {
    if (!sheets[s][1].length) continue;
    var appended = store.appendObjects(sheets[s][0], sheets[s][1]);
    if (!appended.ok) return missingColumnResult_(appended.missing);
  }
  var u;
  for (u = 0; u < updates.length; u++) {
    var updated = store.updateObject('LEANBOT_MASTER', updates[u].rowNumber, updates[u].values);
    if (!updated.ok) return missingColumnResult_(updated.missing);
  }
  var componentWrote = writeComponentOnHand_(store, componentPlan.patches);
  if (!componentWrote.ok) return componentWrote;
  if (stockRows.length && typeof refreshMaterialsCalculated_ === 'function') {
    var refreshed = refreshMaterialsCalculated_(store, {
      user: begun.user.displayName,
      now: begun.now
    });
    if (!refreshed.ok) return refreshed;
  }
  return finishLeanbotCommit_(store, begun, request, txn, plans.map(function (item) { return item.serial; }));
}

function commitRepairCheckingBulk_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var planned = planRepairCheckingBulk_(request.lines || []);
  if (!planned.ok) return { ok: false, errors: planned.errors };
  var pending = [];
  planned.updates.forEach(function (update) {
    if (!findLeanbot_(store, update.serialNumber)) pending.push(update.serialNumber);
  });
  if (pending.length) {
    return {
      ok: false,
      errors: [leanbotError_(pending.join(', '), 'UNKNOWN_SERIAL', 'These serials are not on LEANBOT_MASTER, so the whole checking file was held and nothing was written: ' + pending.join(', ') + '.')]
    };
  }
  var ready = [];
  var planErrors = [];
  planned.updates.forEach(function (update) {
    var master = findLeanbot_(store, update.serialNumber);
    var current = masterStateFromRow_(master.values);
    var requiredNames = requiredCheckingParts_(begun.context, current.kitType, current.version);
    var condition = checkingCondition_(update.cells, requiredNames);
    var dated = checkingInspectionDate_(update.inspectionDate, begun.transactionDate);
    if (!dated.ok) {
      planErrors.push(leanbotError_(update.serialNumber, 'VALIDATION', dated.message));
      return;
    }
    var inspectionDate = dated.date || begun.transactionDate;
    if (update.outcome === 'inspected') {
      ready.push({
        update: update,
        master: master,
        current: current,
        plan: null,
        condition: condition,
        inspected: true,
        inspectionDate: inspectionDate
      });
      return;
    }
    var disagreement = repairAgreesWithInspection_(update.outcome, condition);
    if (disagreement) {
      planErrors.push(leanbotError_(update.serialNumber, 'VALIDATION', disagreement));
      return;
    }
    var repairPlan = planRepair_(current, {
      outcome: update.outcome,
      visitLocation: update.visitLocation,
      storageLocation: update.visitLocation,
      remarks: update.remarks || ''
    }, begun.context);
    if (!repairPlan.ok) {
      planErrors = planErrors.concat(repairPlan.errors);
      return;
    }
    ready.push({
      update: update,
      master: master,
      current: current,
      plan: repairPlan,
      condition: condition,
      inspected: false,
      inspectionDate: inspectionDate
    });
  });
  if (planErrors.length) return { ok: false, errors: planErrors };
  var txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
  var inspectionIds = nextSequenceIds_(usedIds_(store, 'INS'), 'INS', ready.length);
  var repairRows = [];
  var inspections = [];
  var componentRows = [];
  var movements = [];
  var audits = [];
  var masterWrites = [];
  var updated = [];
  ready.forEach(function (item, index) {
    var update = item.update;
    var human = String(update.remarks || '').trim();
    var patch = item.inspected ? {} : copyPatch_(item.plan.patch);
    var inspectionId = inspectionIds[index];
    var complete = item.condition === 'Functional' || item.condition === 'Defective';
    if (!item.inspected) patch.repairStatus = repairMasterStatus_(update.outcome, item.current);
    else if (complete) patch.overallCondition = item.condition;
    if (complete) {
      patch.latestInspectionId = inspectionId;
      patch.latestInspectionDate = item.inspectionDate;
    }
    inspections.push({
      'Inspection ID': inspectionId,
      'Transaction ID / Transaction Reference': txn,
      'Serial Number': update.serialNumber,
      'Inspection Date': item.inspectionDate,
      'Completion': complete ? 'Complete' : 'Draft',
      'Overall Condition': item.condition,
      'Processed By': begun.user.displayName,
      'System Timestamp': begun.now
    });
    var remarkDate = historyDate_(item.inspectionDate);
    if (human) {
      var line = remarkDate + ': ' + human;
      patch.remarks = item.current.remarks ? item.current.remarks + '\n' + line : line;
    }
    var committed = commitMasterFields_(item.master.values, patch, begun.context.dhpcPlaces, {
      now: begun.now,
      user: begun.user.displayName,
      isNew: false
    });
    masterWrites.push({ rowNumber: item.master.rowNumber, values: committed.values });
    var repairRemark = checkingRepairRemark_(remarkDate, update);
    if (!item.inspected && item.plan.movementType) {
      movements.push({
        'Transaction ID / Transaction Reference': txn,
        'Serial Number': update.serialNumber,
        'Transaction Type': item.plan.movementType,
        'Transaction Date': begun.transactionDate,
        'Previous Physical Location': item.plan.logPreviousLocation,
        'New Physical Location': item.plan.logNewLocation,
        'Previous Assigned School': item.plan.logPreviousSchool,
        'New Assigned School': item.plan.logNewSchool,
        'Previous Assigned Business Partner': item.plan.logPreviousPartner,
        'New Assigned Business Partner': item.plan.logNewPartner,
        'Reference Document': item.plan.referenceDocument || '',
        'Processed By': begun.user.displayName,
        'Remarks': item.plan.remarks || repairRemark,
        'System Timestamp': begun.now
      });
    }
    if (!item.inspected) {
      repairRows.push({
        'Transaction ID / Transaction Reference': txn,
        'Serial Number': update.serialNumber,
        'Transaction Type': item.plan.movementType || 'Repair/maintenance',
        'Visit Location': update.visitLocation,
        'Outcome': update.outcome,
        'Processed By': begun.user.displayName,
        'Remarks': repairRemark,
        'System Timestamp': begun.now
      });
    }
    if ((update.cells || []).length) componentRows.push(wideComponentRow_(txn, update.serialNumber, update.cells));
    audits = audits.concat(auditRows_(begun.user, begun.now, 'Leanbot checking upload', update.serialNumber, txn, committed.diffs, request.reason));
    updated.push({
      serialNumber: update.serialNumber,
      version: update.version,
      summary: update.summary,
      historyNote: repairRemark,
      remarks: human,
      visitLocation: update.visitLocation,
      outcome: update.outcome,
      cells: (update.cells || []).map(function (cell) {
        return { component: cell.component, word: cell.word, presence: cell.presence, functionality: cell.functionality, action: cell.action };
      }),
      status: update.outcome === 'inspected' ? '' : repairStatusFromOutcome_(update.outcome),
      condition: item.condition,
      inspectionDate: isoDay_(item.inspectionDate)
    });
  });
  var componentEvents = [];
  ready.forEach(function (item) {
    if (item.inspected) return;
    if (item.condition !== 'Functional' && item.condition !== 'Defective') return;
    (item.update.cells || []).forEach(function (cell) {
      if (cell.action !== 'Replaced' && cell.action !== 'Added') return;
      componentEvents.push({
        componentName: cell.component,
        serial: item.update.serialNumber,
        count: 1,
        action: cell.action
      });
    });
  });
  var componentPlan = planComponentRepairReleases_(store, componentEvents, request);
  if (!componentPlan.ok) return { ok: false, errors: componentPlan.errors };
  var componentStock = componentStockRows_(store, txn, begun.transactionDate, begun.user.displayName, begun.now, componentPlan);
  var headerChecks = [
    { sheet: 'LEANBOT_INSPECTION_LOG', keys: Object.keys(inspections[0]) },
    { sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) },
    { sheet: 'LEANBOT_MASTER', keys: Object.keys(masterWrites[0].values) }
  ];
  if (repairRows.length) headerChecks.push({ sheet: 'LEANBOT_REPAIR_LOG', keys: Object.keys(repairRows[0]) });
  if (movements.length) headerChecks.push({ sheet: 'LEANBOT_MOVEMENT_LOG', keys: Object.keys(movements[0]) });
  if (componentRows.length) headerChecks.push({ sheet: 'INSPECTION_COMPONENT_DETAILS', keys: Object.keys(componentRows[0]) });
  if (componentStock.length) headerChecks.push({ sheet: 'COMPONENT_STOCK_LOG', keys: Object.keys(componentStock[0]) });
  var missing = missingSheetHeaders_(store, headerChecks);
  if (missing.length) return missingColumnResult_(missing);
  var wrote = { ok: true };
  if (movements.length) {
    wrote = store.appendObjects('LEANBOT_MOVEMENT_LOG', movements);
    if (!wrote.ok) return missingColumnResult_(wrote.missing);
  }
  if (repairRows.length) {
    wrote = store.appendObjects('LEANBOT_REPAIR_LOG', repairRows);
    if (!wrote.ok) return missingColumnResult_(wrote.missing);
  }
  wrote = store.appendObjects('LEANBOT_INSPECTION_LOG', inspections);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  if (componentRows.length) {
    wrote = store.appendObjects('INSPECTION_COMPONENT_DETAILS', componentRows);
    if (!wrote.ok) return missingColumnResult_(wrote.missing);
  }
  if (componentStock.length) {
    wrote = store.appendObjects('COMPONENT_STOCK_LOG', componentStock);
    if (!wrote.ok) return missingColumnResult_(wrote.missing);
  }
  var componentOnHand = writeComponentOnHand_(store, componentPlan.patches);
  if (!componentOnHand.ok) return componentOnHand;
  wrote = store.appendObjects('AUDIT_LOG', audits);
  if (!wrote.ok) return missingColumnResult_(wrote.missing);
  var i;
  for (i = 0; i < masterWrites.length; i++) {
    var saved = store.updateObject('LEANBOT_MASTER', masterWrites[i].rowNumber, masterWrites[i].values);
    if (!saved.ok) return missingColumnResult_(saved.missing);
  }
  return finishLeanbotCommit_(store, begun, request, txn, updated.map(function (item) { return item.serialNumber; }), {
    updated: updated
  });
}

function isoDay_(date) {
  var year = date.getFullYear();
  var month = date.getMonth() + 1;
  var day = date.getDate();
  return year + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
}

function historyDate_(date) {
  var month = String(date.getMonth() + 1);
  var day = String(date.getDate());
  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;
  return month + '/' + day + '/' + date.getFullYear();
}

function finishLeanbotCommit_(store, begun, request, txn, serials, extras) {
  if (typeof refreshCalculatedViews_ === 'function') {
    var views = refreshCalculatedViews_(store, { user: begun.user.displayName, now: begun.now });
    if (!views.ok) return views;
  }
  var result = {
    ok: true,
    transactionReference: txn,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    serials: serials
  };
  Object.keys(extras || {}).forEach(function (key) { result[key] = extras[key]; });
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function requestLines_(request) {
  if (request && Array.isArray(request.lines)) return request.lines;
  if (request && request.serialNumber) return [request];
  return [];
}

function movementInput_(request, line) {
  var input = {
    movementType: request.movementType,
    endBusinessPartner: !!request.endBusinessPartner,
    remarks: line.remarks !== undefined && line.remarks !== null ? line.remarks : (request.remarks || ''),
    referenceDocument: line.referenceDocument || request.referenceDocument || ''
  };
  ['newPhysicalLocation', 'newAssignedSchool', 'newAssignedBusinessPartner', 'expectedReturnDate', 'soldOrLeased'].forEach(function (key) {
    if (Object.prototype.hasOwnProperty.call(line, key) && line[key] !== undefined && String(line[key]).trim() !== '') {
      input[key] = String(line[key]).trim();
    }
  });
  return input;
}

function componentInput_(request, line) {
  var components = Object.prototype.hasOwnProperty.call(line, 'components') ? line.components : [];
  return {
    draft: Object.prototype.hasOwnProperty.call(line, 'draft') ? !!line.draft : !!request.draft,
    components: components || []
  };
}

function repairInput_(request, line) {
  return {
    outcome: line.outcome || request.outcome,
    visitLocation: line.visitLocation || request.visitLocation,
    storageLocation: line.storageLocation || request.storageLocation,
    draft: line.draft !== undefined ? !!line.draft : !!request.draft,
    components: line.components || [],
    remarks: line.remarks !== undefined && line.remarks !== null ? line.remarks : (request.remarks || ''),
    referenceDocument: line.referenceDocument || request.referenceDocument || ''
  };
}

function copyPatch_(patch) {
  var next = {};
  Object.keys(patch || {}).forEach(function (key) { next[key] = patch[key]; });
  return next;
}

function transactionDate_(value, now) {
  if (value === undefined || value === null || value === '') return now;
  var date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return null;
  return date;
}

function auditRows_(user, now, action, serial, reference, diffs, reason) {
  var rows = [{
    'User': user.displayName,
    'Date/Time': now,
    'Action': action,
    'Affected Record': serial,
    'Previous Value': '',
    'New Value': reference,
    'Reason': reason || ''
  }];
  (diffs || []).forEach(function (diff) {
    rows.push({
      'User': user.displayName,
      'Date/Time': now,
      'Action': action,
      'Affected Record': serial + ' | ' + diff.field,
      'Previous Value': diff.previous,
      'New Value': diff.next,
      'Reason': reason || ''
    });
  });
  return rows;
}

function findActiveUser_(context, displayName) {
  var name = String(displayName || '').trim();
  if (!name) {
    return { ok: false, error: leanbotError_('', 'UNKNOWN_USER', 'Processed By is required. Select a USER_MASTER display name. This is not a login (section 8.2).') };
  }
  var matches = (context.users || []).filter(function (user) { return user.displayName === name; });
  if (!matches.length) {
    return { ok: false, error: leanbotError_('', 'UNKNOWN_USER', 'Processed By "' + name + '" is not on USER_MASTER.') };
  }
  if (matches.length > 1) {
    return { ok: false, error: leanbotError_('', 'UNKNOWN_USER', 'Processed By "' + name + '" matches more than one USER_MASTER row.') };
  }
  if (!matches[0].active) {
    return { ok: false, error: leanbotError_('', 'UNKNOWN_USER', 'Processed By "' + name + '" is inactive.') };
  }
  return { ok: true, user: matches[0] };
}

function findLeanbot_(store, serial) {
  var rows = store.listRows('LEANBOT_MASTER');
  var i;
  for (i = 0; i < rows.length; i++) {
    if (serialKey_(rows[i].values['Serial Number']) === serial) return rows[i];
  }
  return null;
}

function isInactiveValue_(value) {
  return String(value || '').trim() === 'Inactive';
}

function buildLeanbotContext_(store) {
  var locationRows = store.listRows('LOCATION_MASTER');
  var partnerRows = store.listRows('PARTNER_MASTER');
  var locations = activeNameMap_(locationRows, 'Location Name', store.headers('LOCATION_MASTER').indexOf('Active/Inactive') !== -1);
  var schools = {};
  var partners = {};
  partnerRows.forEach(function (row) {
    var name = String(row.values['Partner Name'] || '').trim();
    if (!name) return;
    var active = store.headers('PARTNER_MASTER').indexOf('Active/Inactive') === -1 || !isInactiveValue_(row.values['Active/Inactive']);
    if (row.values['Partner Kind'] === 'School') schools[name] = active;
    if (row.values['Partner Kind'] === 'Business Partner') partners[name] = active;
  });
  var schoolNames = Object.keys(schools);
  var kitTypes = activeNameMap_(store.listRows('KIT_TYPE_MASTER'), 'Kit Type', store.headers('KIT_TYPE_MASTER').indexOf('Active/Inactive') !== -1);
  var versions = store.listRows('VERSION_MASTER').map(function (row) {
    return {
      kitType: String(row.values['Kit Type'] || '').trim(),
      version: String(row.values['Version'] || '').trim(),
      active: store.headers('VERSION_MASTER').indexOf('Active/Inactive') === -1 || !isInactiveValue_(row.values['Active/Inactive'])
    };
  }).filter(function (row) { return row.kitType && row.version; });
  var users = store.listRows('USER_MASTER').map(function (row) {
    return {
      id: String(row.values['User ID'] || '').trim(),
      displayName: String(row.values['Display Name'] || '').trim(),
      active: row.values['Active/Inactive'] === 'Active'
    };
  }).filter(function (user) { return user.displayName; });
  var checklist = store.listRows('KIT_COMPONENT_CONFIG').map(function (row) {
    return {
      kitType: String(row.values['Kit Type'] || '').trim(),
      version: String(row.values['Version'] || '').trim(),
      materialId: String(row.values['Material ID'] || '').trim(),
      componentName: String(row.values['Component Name'] || '').trim(),
      required: isRequiredMark_(row.values['Required'])
    };
  }).filter(function (row) { return row.materialId || row.componentName; });
  var materialRows = store.listRows('MATERIALS_MASTER').map(function (row) { return row.values; });
  var materialIds = {};
  materialRows.forEach(function (row) {
    var id = String(row['Material ID'] || '').trim();
    if (id) materialIds[id] = true;
  });
  var txRows = store.listRows('MATERIALS_TRANSACTION_LOG').map(function (row) { return row.values; });
  var cancelled = typeof auditCancelledMap_ === 'function'
    ? auditCancelledMap_(store.listRows('AUDIT_LOG').map(function (row) { return row.values; }))
    : null;
  return {
    locations: locations,
    schools: schools,
    partners: partners,
    dhpcPlaces: dhpcPlaceNames_(Object.keys(locations), schoolNames),
    kitTypes: kitTypes,
    versions: versions,
    users: users,
    checklist: checklist,
    materialIds: materialIds,
    balances: foldMaterialBalances_(materialRows, txRows, cancelled)
  };
}

function activeNameMap_(rows, nameColumn, hasActiveColumn) {
  var map = {};
  rows.forEach(function (row) {
    var name = String(row.values[nameColumn] || '').trim();
    if (!name) return;
    map[name] = !(hasActiveColumn && isInactiveValue_(row.values['Active/Inactive']));
  });
  return map;
}

function usedIds_(store, prefix) {
  var values = [];
  function take(sheet, column) {
    if (store.headers(sheet).indexOf(column) === -1) return;
    store.listRows(sheet).forEach(function (row) { values.push(row.values[column]); });
  }
  if (prefix === 'TXN') {
    take('LEANBOT_MOVEMENT_LOG', 'Transaction ID / Transaction Reference');
    take('LEANBOT_INSPECTION_LOG', 'Transaction ID / Transaction Reference');
    take('LEANBOT_REPAIR_LOG', 'Transaction ID / Transaction Reference');
    take('MATERIALS_TRANSACTION_LOG', 'Transaction Reference');
    take('COMPONENT_STOCK_LOG', 'Transaction Reference');
    take('AUDIT_LOG', 'New Value');
  } else if (prefix === 'INS') {
    take('LEANBOT_INSPECTION_LOG', 'Inspection ID');
    take('LEANBOT_MASTER', 'Latest Inspection ID');
  } else if (prefix === 'MLN') {
    take('MATERIALS_TRANSACTION_LOG', 'Line ID');
  } else if (prefix === 'CSL') {
    take('COMPONENT_STOCK_LOG', 'Line ID');
  }
  return values;
}

function blankMaster_() {
  return {
    'Serial Number': '',
    'Kit Type ID': '',
    'Kit Type': '',
    'Version ID': '',
    'Version': '',
    'Model': '',
    'Acquisition Date': '',
    'Year Arrived': '',
    'Acquisition Reference': '',
    'Current Physical Location ID': '',
    'Assigned School ID': '',
    'Assigned Business Partner ID': '',
    'Sold or Leased': '',
    'Deployability': '',
    'Current Status': '',
    'Overall Condition': '',
    'Latest Completed Inspection Date': '',
    'Latest Inspection ID': '',
    'Repair Status': '',
    'Remarks': '',
    'Created At': '',
    'Created By': '',
    'Updated At': '',
    'Updated By': ''
  };
}

function missingSheetHeaders_(store, checks) {
  var missing = [];
  checks.forEach(function (check) {
    var headers = store.headers(check.sheet);
    check.keys.forEach(function (key) {
      if (headers.indexOf(key) === -1) missing.push(check.sheet + ' [' + key + ']');
    });
  });
  return missing;
}

function missingColumnResult_(missing) {
  return {
    ok: false,
    errors: [leanbotError_('', 'MISSING_COLUMN', 'The sheet is missing columns this post needs: ' + missing.join(', ') + '.')]
  };
}

function createLeanbotMemoryStore_(seed, now) {
  var tables = {};
  var submissions = {};
  var clock = now ? new Date(now.getTime()) : new Date();
  DHPC_SHEET_STRUCTURE.forEach(function (spec) {
    tables[spec.name] = {
      headers: (spec.columns || []).map(function (column) { return column.name; }),
      rows: []
    };
  });
  Object.keys(seed || {}).forEach(function (name) {
    if (!tables[name]) return;
    (seed[name] || []).forEach(function (row) {
      tables[name].rows.push(objectToFull_(tables[name].headers, row));
    });
  });
  return {
    headers: function (name) {
      return tables[name] ? tables[name].headers.slice() : [];
    },
    listRows: function (name) {
      if (!tables[name]) return [];
      return tables[name].rows.map(function (row, index) {
        return { rowNumber: index + 2, values: objectToFull_(tables[name].headers, row) };
      });
    },
    appendObjects: function (name, objects) {
      if (!tables[name]) return { ok: false, missing: [name] };
      var missing = missingObjectKeys_(tables[name].headers, objects);
      if (missing.length) return { ok: false, missing: missing };
      objects.forEach(function (object) {
        tables[name].rows.push(objectToFull_(tables[name].headers, object));
      });
      return { ok: true };
    },
    updateObject: function (name, rowNumber, object) {
      if (!tables[name]) return { ok: false, missing: [name] };
      var missing = missingObjectKeys_(tables[name].headers, [object]);
      if (missing.length) return { ok: false, missing: missing };
      var current = tables[name].rows[rowNumber - 2];
      Object.keys(object).forEach(function (key) { current[key] = object[key]; });
      return { ok: true };
    },
    getSubmission: function (id) {
      return submissions[id] ? JSON.parse(JSON.stringify(submissions[id])) : null;
    },
    saveSubmission: function (id, result) {
      submissions[id] = JSON.parse(JSON.stringify(result));
    },
    replaceRows: function (name, objects) {
      if (!tables[name]) return { ok: false, missing: [name] };
      var missingKeys = missingObjectKeys_(tables[name].headers, objects);
      if (missingKeys.length) return { ok: false, missing: missingKeys };
      tables[name].rows = objects.map(function (object) {
        return objectToFull_(tables[name].headers, object);
      });
      return { ok: true };
    },
    now: function () { return new Date(clock.getTime()); }
  };
}

function objectToFull_(headers, object) {
  var row = {};
  headers.forEach(function (header) {
    row[header] = object && Object.prototype.hasOwnProperty.call(object, header) ? object[header] : '';
  });
  return row;
}

function missingObjectKeys_(headers, objects) {
  var missing = [];
  objects.forEach(function (object) {
    Object.keys(object).forEach(function (key) {
      if (headers.indexOf(key) === -1 && missing.indexOf(key) === -1) missing.push(key);
    });
  });
  return missing;
}

function leanbotSheetStore_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var properties = PropertiesService.getScriptProperties();
  return {
    headers: function (name) {
      var sheet = ss.getSheetByName(name);
      if (!sheet || sheet.getLastRow() < 1) return [];
      return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (value) {
        return String(value || '');
      });
    },
    serialKeys: function (name) {
      var sheet = ss.getSheetByName(name);
      if (!sheet || sheet.getLastRow() < 2 || sheet.getLastColumn() < 1) return [];
      var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      var column = -1;
      headers.forEach(function (header, index) {
        if (String(header || '').trim() === 'Serial Number') column = index + 1;
      });
      if (column < 1) return [];
      return sheet.getRange(2, column, sheet.getLastRow() - 1, 1).getValues().map(function (row) {
        return serialKey_(row[0]);
      });
    },
    listRows: function (name) {
      var sheet = ss.getSheetByName(name);
      if (!sheet || sheet.getLastRow() < 2) return [];
      var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
      return values.map(function (valueRow, index) {
        var row = {};
        headers.forEach(function (header, column) { row[header] = valueRow[column]; });
        return { rowNumber: index + 2, values: row };
      }).filter(function (row) {
        return headers.some(function (header) { return row.values[header] !== '' && row.values[header] !== null; });
      });
    },
    appendObjects: function (name, objects) {
      var sheet = ss.getSheetByName(name);
      if (!sheet) return { ok: false, missing: [name] };
      var headers = sheet.getLastColumn() > 0
        ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (value) { return String(value || ''); })
        : [];
      var missing = missingObjectKeys_(headers, objects);
      if (missing.length) return { ok: false, missing: missing };
      var startRow = Math.max(sheet.getLastRow(), 1) + 1;
      var grid = objects.map(function (object) {
        return headers.map(function (header) {
          return Object.prototype.hasOwnProperty.call(object, header) ? object[header] : '';
        });
      });
      markLeanbotTextColumns_(sheet, headers, startRow, grid.length);
      sheet.getRange(startRow, 1, grid.length, headers.length).setValues(grid);
      return { ok: true };
    },
    updateObject: function (name, rowNumber, object) {
      var sheet = ss.getSheetByName(name);
      if (!sheet) return { ok: false, missing: [name] };
      var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (value) { return String(value || ''); });
      var missing = missingObjectKeys_(headers, [object]);
      if (missing.length) return { ok: false, missing: missing };
      var current = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
      var next = headers.map(function (header, index) {
        return Object.prototype.hasOwnProperty.call(object, header) ? object[header] : current[index];
      });
      markLeanbotTextColumns_(sheet, headers, rowNumber, 1);
      sheet.getRange(rowNumber, 1, 1, headers.length).setValues([next]);
      return { ok: true };
    },
    getSubmission: function (id) {
      var raw = properties.getProperty('dhpcSubmission:' + id);
      return raw ? JSON.parse(raw) : null;
    },
    saveSubmission: function (id, result) {
      properties.setProperty('dhpcSubmission:' + id, JSON.stringify(result));
    },
    replaceRows: function (name, objects) {
      var sheet = ss.getSheetByName(name);
      if (!sheet) return { ok: false, missing: [name] };
      var headers = sheet.getLastColumn() > 0
        ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (value) { return String(value || ''); })
        : [];
      var missingKeys = missingObjectKeys_(headers, objects);
      if (missingKeys.length) return { ok: false, missing: missingKeys };
      if (sheet.getLastRow() > 1) {
        sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).clearContent();
      }
      if (!objects.length) return { ok: true };
      var grid = objects.map(function (object) {
        return headers.map(function (header) {
          return Object.prototype.hasOwnProperty.call(object, header) ? object[header] : '';
        });
      });
      sheet.getRange(2, 1, grid.length, headers.length).setValues(grid);
      return { ok: true };
    },
    now: function () { return new Date(); }
  };
}

function markLeanbotTextColumns_(sheet, headers, startRow, count) {
  headers.forEach(function (header, index) {
    if (header === 'Serial Number' || header === 'User ID' || header === 'Material ID') {
      sheet.getRange(startRow, index + 1, count, 1).setNumberFormat('@');
    }
  });
}

function postComponentStock(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitComponentStock_(store, request || {});
  });
}

function commitComponentStock_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var planned = planComponentStockChange_(request, store);
  if (!planned.ok) return { ok: false, errors: planned.errors };
  if (planned.locationOnly) {
    var located = store.updateObject('COMPONENT_MASTER', planned.patch.rowNumber, planned.patch.values);
    if (!located.ok) return missingColumnResult_(located.missing);
    var locatedResult = {
      ok: true,
      submittedAt: begun.now.toISOString(),
      processedBy: begun.user.displayName,
      userId: begun.user.id,
      componentName: request.componentName || ''
    };
    if (begun.submissionId) store.saveSubmission(begun.submissionId, locatedResult);
    return locatedResult;
  }
  var txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
  var stockRows = componentStockRows_(store, txn, begun.transactionDate, begun.user.displayName, begun.now, planned);
  var checks = [
    { sheet: 'COMPONENT_STOCK_LOG', keys: Object.keys(stockRows[0]) },
    { sheet: 'COMPONENT_MASTER', keys: planned.masterKeys }
  ];
  var missing = missingSheetHeaders_(store, checks);
  if (missing.length) return missingColumnResult_(missing);
  if (planned.create) {
    var created = store.appendObjects('COMPONENT_MASTER', [planned.create]);
    if (!created.ok) return missingColumnResult_(created.missing);
  }
  var appended = store.appendObjects('COMPONENT_STOCK_LOG', stockRows);
  if (!appended.ok) return missingColumnResult_(appended.missing);
  if (planned.patch) {
    var updated = store.updateObject('COMPONENT_MASTER', planned.patch.rowNumber, planned.patch.values);
    if (!updated.ok) return missingColumnResult_(updated.missing);
  }
  var result = {
    ok: true,
    transactionReference: txn,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    componentName: stockRows[0]['Component Name']
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function postComponentStockBatch(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitComponentStockBatch_(store, request || {});
  });
}

function commitComponentStockBatch_(store, request) {
  var lines = request.lines || request.rows || [];
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var planned = planComponentStockBatch_(lines, store.listRows('COMPONENT_MASTER'));
  if (!planned.ok) return { ok: false, errors: planned.errors };
  var txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
  var stockRows = componentStockRows_(store, txn, begun.transactionDate, begun.user.displayName, begun.now, planned);
  var checks = [{ sheet: 'COMPONENT_STOCK_LOG', keys: Object.keys(stockRows[0]) }];
  if (planned.creates.length) checks.push({ sheet: 'COMPONENT_MASTER', keys: Object.keys(planned.creates[0]) });
  planned.patches.forEach(function (patch) {
    checks.push({ sheet: 'COMPONENT_MASTER', keys: Object.keys(patch.values) });
  });
  var missing = missingSheetHeaders_(store, checks);
  if (missing.length) return missingColumnResult_(missing);
  if (planned.creates.length) {
    var created = store.appendObjects('COMPONENT_MASTER', planned.creates);
    if (!created.ok) return missingColumnResult_(created.missing);
  }
  var appended = store.appendObjects('COMPONENT_STOCK_LOG', stockRows);
  if (!appended.ok) return missingColumnResult_(appended.missing);
  var index;
  for (index = 0; index < planned.patches.length; index++) {
    var updated = store.updateObject('COMPONENT_MASTER', planned.patches[index].rowNumber, planned.patches[index].values);
    if (!updated.ok) return missingColumnResult_(updated.missing);
  }
  var names = [];
  stockRows.forEach(function (row) {
    if (names.indexOf(row['Component Name']) === -1) names.push(row['Component Name']);
  });
  var result = {
    ok: true,
    transactionReference: txn,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    componentNames: names
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function componentStockRows_(store, txn, date, userName, now, planned) {
  var rows = planned && planned.logRows ? planned.logRows : [];
  if (!rows.length) return [];
  var lineIds = nextSequenceIds_(usedIds_(store, 'CSL'), 'CSL', rows.length);
  return rows.map(function (row, index) {
    return {
      'Transaction Reference': txn,
      'Line ID': lineIds[index],
      'Date': date,
      'Component Name': row['Component Name'],
      'Change Type': row['Change Type'],
      'Quantity Change': row['Quantity Change'],
      'Previous On Hand': row['Previous On Hand'],
      'New On Hand': row['New On Hand'],
      'Processed By': userName,
      'Remarks': row['Remarks'] || '',
      'System Timestamp': now
    };
  });
}

function writeComponentOnHand_(store, patches) {
  var list = patches || [];
  var index;
  for (index = 0; index < list.length; index++) {
    var values = {};
    if (list[index].onHand !== undefined) values['On Hand'] = list[index].onHand;
    if (list[index].usable !== undefined) values.Usable = list[index].usable;
    if (list[index].damaged !== undefined) values.Damaged = list[index].damaged;
    var wrote = store.updateObject('COMPONENT_MASTER', list[index].rowNumber, values);
    if (!wrote.ok) return missingColumnResult_(wrote.missing);
  }
  return { ok: true };
}
