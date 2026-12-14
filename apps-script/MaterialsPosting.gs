/**
 * Materials transaction posts (sections 7.4, 7.5, 7.6, and 17).
 *
 * postMaterialsTransactions takes the same script lock as Leanbot posts,
 * rechecks usable and damaged stock, then appends MATERIALS_TRANSACTION_LOG.
 * A failed line writes nothing. Current Usable Stock, Damaged Stock, Stock
 * Status, MATERIALS_INVENTORY_VIEW, LOW_STOCK_VIEW, and OUT_OF_STOCK_VIEW
 * are rewritten from the log.
 *
 * This file does not call ensureSheetStructure and does not deploy.
 * postMaterialMaster and postMaterialsBatch assign the next text id
 * MAT-0001. An id is not reused. The row is deactivated, not deleted.
 */

function postMaterialsTransactions(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitMaterialsTransactions_(store, request || {});
  });
}

function refreshMaterialsStock() {
  return runUnderLeanbotLock_(function (store) {
    return refreshMaterialsCalculated_(store, null);
  });
}

function commitMaterialsTransactions_(store, request) {
  var begun = beginLeanbotCommit_(store, request);
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var lines = request.lines;
  if (!Array.isArray(lines) || !lines.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A materials post needs at least one line.')] };
  }
  var masterRows = store.listRows('MATERIALS_MASTER');
  var txRows = store.listRows('MATERIALS_TRANSACTION_LOG').map(function (row) { return row.values; });
  var planned = planMaterialsPost_(lines, {
    masters: masterRows.map(function (row) { return row.values; }),
    txRows: txRows,
    locations: begun.context.locations,
    schools: begun.context.schools,
    partners: begun.context.partners,
    uoms: approvedMaterialUoms_(store),
    balances: begun.context.balances
  });
  if (!planned.ok) return { ok: false, errors: planned.errors };
  var txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
  var lineIds = nextSequenceIds_(usedIds_(store, 'MLN'), 'MLN', planned.logRows.length);
  var stockRows = planned.logRows.map(function (row, index) {
    return {
      'Transaction Reference': txn,
      'Line ID': lineIds[index],
      'Date': begun.transactionDate,
      'Material ID': row['Material ID'],
      'Transaction Type': row['Transaction Type'],
      'Quantity': row['Quantity'],
      'Stock Bucket': row['Stock Bucket'],
      'Reference Number': txn,
      'Received From / Released To': row['Received From / Released To'],
      'Processed By': begun.user.displayName,
      'Remarks': row['Remarks'],
      'System Timestamp': begun.now
    };
  });
  var audits = [];
  planned.effects.forEach(function (effect) {
    var reason = '';
    planned.logRows.forEach(function (row) {
      if (row['Material ID'] === effect.materialId && row._reason) reason = row._reason;
    });
    audits = audits.concat(auditRows_(
      begun.user,
      begun.now,
      'Materials transaction',
      effect.materialId,
      txn,
      [
        { field: 'Current Usable Stock', previous: effect.previousUsable, next: effect.nextUsable },
        { field: 'Damaged Stock', previous: effect.previousDamaged, next: effect.nextDamaged }
      ],
      reason || request.reason
    ));
  });
  var checks = [
    { sheet: 'MATERIALS_TRANSACTION_LOG', keys: Object.keys(stockRows[0]) },
    { sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) },
    { sheet: 'MATERIALS_MASTER', keys: ['Material ID', 'Beginning Stock', 'Current Usable Stock', 'Damaged Stock', 'Stock Status', 'Updated At', 'Updated By'] }
  ].concat(materialsViewChecks_());
  var missing = missingSheetHeaders_(store, checks);
  if (missing.length) return missingColumnResult_(missing);
  var edit;
  for (edit = 0; edit < planned.beginningEdits.length; edit++) {
    var change = planned.beginningEdits[edit];
    var master = findMaterialRow_(masterRows, change.materialId);
    var beginning = materialQuantity_(master.values['Beginning Stock']);
    if (beginning) continue;
    var wroteBeginning = store.updateObject('MATERIALS_MASTER', master.rowNumber, {
      'Beginning Stock': change.quantity
    });
    if (!wroteBeginning.ok) return missingColumnResult_(wroteBeginning.missing);
  }
  var appended = store.appendObjects('MATERIALS_TRANSACTION_LOG', stockRows);
  if (!appended.ok) return missingColumnResult_(appended.missing);
  appended = store.appendObjects('AUDIT_LOG', audits);
  if (!appended.ok) return missingColumnResult_(appended.missing);
  var refreshed = typeof refreshCalculatedViews_ === 'function'
    ? refreshCalculatedViews_(store, { user: begun.user.displayName, now: begun.now })
    : refreshMaterialsCalculated_(store, { user: begun.user.displayName, now: begun.now });
  if (!refreshed.ok) return refreshed;
  var result = {
    ok: true,
    transactionReference: txn,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    materialIds: planned.materialIds
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function refreshMaterialsCalculated_(store, meta) {
  var missing = missingSheetHeaders_(store, materialsViewChecks_().concat([
    { sheet: 'MATERIALS_MASTER', keys: ['Material ID', 'Material Name', 'Category', 'Unit of Measurement', 'Beginning Stock', 'Minimum Stock', 'Current Usable Stock', 'Damaged Stock', 'Stock Status', 'Location ID'] }
  ]));
  if (missing.length) return missingColumnResult_(missing);
  var masterRows = store.listRows('MATERIALS_MASTER');
  var txRows = store.listRows('MATERIALS_TRANSACTION_LOG').map(function (row) { return row.values; });
  var cancelled = typeof auditCancelledMap_ === 'function'
    ? auditCancelledMap_(store.listRows('AUDIT_LOG').map(function (row) { return row.values; }))
    : null;
  var balances = foldMaterialBalances_(masterRows.map(function (row) { return row.values; }), txRows, cancelled);
  var inventory = [];
  var low = [];
  var out = [];
  var index;
  for (index = 0; index < masterRows.length; index++) {
    var row = masterRows[index];
    var id = String(row.values['Material ID'] || '').trim();
    if (!id) continue;
    var balance = balances[id] || { usable: 0, damaged: 0, unreadAdjustment: false };
    var readable = !balance.unreadAdjustment;
    var status = readable ? materialStockStatus_(balance.usable, row.values['Minimum Stock']) : '';
    var patch = {
      'Current Usable Stock': readable ? balance.usable : '',
      'Damaged Stock': readable ? balance.damaged : '',
      'Stock Status': status
    };
    if (meta && meta.user) {
      patch['Updated At'] = meta.now || store.now();
      patch['Updated By'] = meta.user;
    }
    var updated = store.updateObject('MATERIALS_MASTER', row.rowNumber, patch);
    if (!updated.ok) return missingColumnResult_(updated.missing);
    var identity = {
      'Material ID': id,
      'Material Name': row.values['Material Name'] || '',
      'Category': row.values['Category'] || '',
      'Unit of Measurement': row.values['Unit of Measurement'] || '',
      'Beginning Stock': row.values['Beginning Stock'],
      'Minimum Stock': row.values['Minimum Stock'],
      'Current Usable Stock': patch['Current Usable Stock'],
      'Damaged Stock': patch['Damaged Stock'],
      'Stock Status': status,
      'Location ID': row.values['Location ID'] || ''
    };
    inventory.push(identity);
    if (!readable) continue;
    var stockView = {
      'Material ID': id,
      'Material Name': row.values['Material Name'] || '',
      'Current Usable Stock': balance.usable,
      'Minimum Stock': row.values['Minimum Stock'],
      'Damaged Stock': balance.damaged
    };
    if (status === 'Low Stock') low.push(stockView);
    if (status === 'Out of Stock') out.push(stockView);
  }
  inventory.sort(function (left, right) { return String(left['Material ID']).localeCompare(String(right['Material ID'])); });
  low.sort(function (left, right) { return String(left['Material ID']).localeCompare(String(right['Material ID'])); });
  out.sort(function (left, right) { return String(left['Material ID']).localeCompare(String(right['Material ID'])); });
  var views = [
    ['MATERIALS_INVENTORY_VIEW', inventory],
    ['LOW_STOCK_VIEW', low],
    ['OUT_OF_STOCK_VIEW', out]
  ];
  var view;
  for (view = 0; view < views.length; view++) {
    var replaced = store.replaceRows(views[view][0], views[view][1]);
    if (!replaced.ok) return missingColumnResult_(replaced.missing);
  }
  return { ok: true };
}

function postMaterialMaster(request) {
  var body = request || {};
  return runUnderLeanbotLock_(function (store) {
    return commitMaterialsBatch_(store, {
      processedBy: body.processedBy,
      clientSubmissionId: body.clientSubmissionId,
      transactionDate: body.transactionDate,
      lines: [body]
    });
  });
}

function postMaterialsBatch(request) {
  return runUnderLeanbotLock_(function (store) {
    return commitMaterialsBatch_(store, request || {});
  });
}

function commitMaterialsBatch_(store, request) {
  var begun = beginLeanbotCommit_(store, request || {});
  if (begun.replay) return begun.replay;
  if (begun.ok === false) return begun;
  var planned = planMaterialsBatch_(request.lines || request.rows || [], {
    masterRows: store.listRows('MATERIALS_MASTER'),
    txRows: store.listRows('MATERIALS_TRANSACTION_LOG').map(function (row) { return row.values; }),
    locations: begun.context.locations,
    schools: begun.context.schools,
    partners: begun.context.partners,
    uoms: approvedMaterialUoms_(store),
    balances: begun.context.balances
  });
  if (!planned.ok) return { ok: false, errors: planned.errors };
  planned.creates.forEach(function (row) {
    row['Created At'] = begun.now;
    row['Created By'] = begun.user.displayName;
    row['Updated At'] = begun.now;
    row['Updated By'] = begun.user.displayName;
  });
  planned.patches.forEach(function (patch) {
    patch.values['Updated At'] = begun.now;
    patch.values['Updated By'] = begun.user.displayName;
  });
  var logs = planned.changeLogs.map(function (entry) {
    return {
      'Field': entry.field,
      'Old Value': entry.old,
      'New Value': entry.next,
      'User ID': begun.user.id,
      'User Name': begun.user.displayName,
      'Date/Time': begun.now,
      'Reason': entry.reason || ''
    };
  });
  var txn = '';
  var stockRows = [];
  if (planned.logRows.length) {
    txn = nextSequenceIds_(usedIds_(store, 'TXN'), 'TXN', 1)[0];
    var lineIds = nextSequenceIds_(usedIds_(store, 'MLN'), 'MLN', planned.logRows.length);
    stockRows = planned.logRows.map(function (row, index) {
      return {
        'Transaction Reference': txn,
        'Line ID': lineIds[index],
        'Date': begun.transactionDate,
        'Material ID': row['Material ID'],
        'Transaction Type': row['Transaction Type'],
        'Quantity': row['Quantity'],
        'Stock Bucket': row['Stock Bucket'],
        'Reference Number': txn,
        'Received From / Released To': row['Received From / Released To'],
        'Processed By': begun.user.displayName,
        'Remarks': row['Remarks'],
        'System Timestamp': begun.now
      };
    });
  }
  var audits = [];
  planned.effects.forEach(function (effect) {
    var reason = '';
    planned.logRows.forEach(function (row) {
      if (row['Material ID'] === effect.materialId && row._reason) reason = row._reason;
    });
    audits = audits.concat(auditRows_(
      begun.user,
      begun.now,
      'Materials transaction',
      effect.materialId,
      txn,
      [
        { field: 'Current Usable Stock', previous: effect.previousUsable, next: effect.nextUsable },
        { field: 'Damaged Stock', previous: effect.previousDamaged, next: effect.nextDamaged }
      ],
      reason || request.reason
    ));
  });
  var checks = [];
  if (planned.creates.length) checks.push({ sheet: 'MATERIALS_MASTER', keys: Object.keys(planned.creates[0]) });
  planned.patches.forEach(function (patch) {
    checks.push({ sheet: 'MATERIALS_MASTER', keys: Object.keys(patch.values) });
  });
  if (logs.length) checks.push({ sheet: 'MASTER_DATA_CHANGE_LOG', keys: Object.keys(logs[0]) });
  if (stockRows.length) {
    checks.push({ sheet: 'MATERIALS_TRANSACTION_LOG', keys: Object.keys(stockRows[0]) });
    checks.push({ sheet: 'AUDIT_LOG', keys: Object.keys(audits[0]) });
  }
  var missing = missingSheetHeaders_(store, checks);
  if (missing.length) return missingColumnResult_(missing);
  if (planned.creates.length) {
    var appended = store.appendObjects('MATERIALS_MASTER', planned.creates);
    if (!appended.ok) return missingColumnResult_(appended.missing);
  }
  var edit;
  for (edit = 0; edit < planned.patches.length; edit++) {
    var wrote = store.updateObject('MATERIALS_MASTER', planned.patches[edit].rowNumber, planned.patches[edit].values);
    if (!wrote.ok) return missingColumnResult_(wrote.missing);
  }
  if (logs.length) {
    var logged = store.appendObjects('MASTER_DATA_CHANGE_LOG', logs);
    if (!logged.ok) return missingColumnResult_(logged.missing);
  }
  if (stockRows.length) {
    var stocked = store.appendObjects('MATERIALS_TRANSACTION_LOG', stockRows);
    if (!stocked.ok) return missingColumnResult_(stocked.missing);
    var audited = store.appendObjects('AUDIT_LOG', audits);
    if (!audited.ok) return missingColumnResult_(audited.missing);
  }
  var masterRows = store.listRows('MATERIALS_MASTER');
  for (edit = 0; edit < planned.beginningEdits.length; edit++) {
    var change = planned.beginningEdits[edit];
    var master = findMaterialRow_(masterRows, change.materialId);
    if (!master) continue;
    var beginning = materialQuantity_(master.values['Beginning Stock']);
    if (beginning) continue;
    var wroteBeginning = store.updateObject('MATERIALS_MASTER', master.rowNumber, { 'Beginning Stock': change.quantity });
    if (!wroteBeginning.ok) return missingColumnResult_(wroteBeginning.missing);
  }
  var refreshed = typeof refreshCalculatedViews_ === 'function'
    ? refreshCalculatedViews_(store, { user: begun.user.displayName, now: begun.now })
    : refreshMaterialsCalculated_(store, { user: begun.user.displayName, now: begun.now });
  if (!refreshed.ok) return refreshed;
  var result = {
    ok: true,
    transactionReference: txn,
    submittedAt: begun.now.toISOString(),
    processedBy: begun.user.displayName,
    userId: begun.user.id,
    materialIds: planned.materialIds
  };
  if (begun.submissionId) store.saveSubmission(begun.submissionId, result);
  return result;
}

function findMaterialRow_(masterRows, materialId) {
  var index;
  for (index = 0; index < masterRows.length; index++) {
    if (String(masterRows[index].values['Material ID'] || '').trim() === materialId) return masterRows[index];
  }
  return null;
}
