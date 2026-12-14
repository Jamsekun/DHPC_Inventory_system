/**
 * Materials stock rules (sections 7.4, 7.5, 7.6, and 5.2).
 *
 * Material ID is the key already stored on MATERIALS_MASTER. This file does
 * not generate a material-id pattern. One fixed UOM comes from UOM_MASTER.
 * Location ID, when set, must be a LOCATION_MASTER name that is not a
 * school or a business partner on PARTNER_MASTER.
 *
 * Recording newly damaged stock on Damaged increases damaged stock only.
 * The same type on Usable is the storeroom transfer out of usable stock.
 * A fromStorage line writes both. Stock adjustments store a signed quantity.
 * Opening usable stock is also Beginning Stock, and the log line is not
 * added a second time when Beginning Stock is already that number.
 */

var MATERIALS_INVENTORY_VIEW_COLUMNS = [
  'Material ID',
  'Material Name',
  'Category',
  'Unit of Measurement',
  'Beginning Stock',
  'Minimum Stock',
  'Current Usable Stock',
  'Damaged Stock',
  'Stock Status',
  'Location ID'
];

var MATERIALS_STOCK_VIEW_COLUMNS = [
  'Material ID',
  'Material Name',
  'Current Usable Stock',
  'Minimum Stock',
  'Damaged Stock'
];

function materialsViewChecks_() {
  return [
    { sheet: 'MATERIALS_INVENTORY_VIEW', keys: MATERIALS_INVENTORY_VIEW_COLUMNS },
    { sheet: 'LOW_STOCK_VIEW', keys: MATERIALS_STOCK_VIEW_COLUMNS },
    { sheet: 'OUT_OF_STOCK_VIEW', keys: MATERIALS_STOCK_VIEW_COLUMNS }
  ];
}

function materialStockStatus_(usable, minimum) {
  var onHand = Number(usable);
  if (!isFinite(onHand) || onHand <= 0) return 'Out of Stock';
  var floor = Number(minimum);
  if (!isFinite(floor)) floor = 0;
  if (onHand > floor) return 'Normal';
  return 'Low Stock';
}

function materialQuantity_(value) {
  var number = Number(value);
  if (!isFinite(number)) return null;
  return Math.round(number * 1000000) / 1000000;
}

function approvedMaterialUoms_(store) {
  var names = store.listRows('UOM_MASTER').map(function (row) {
    return String(row.values['Unit of Measurement'] || '').trim();
  }).filter(function (name) { return name; });
  if (names.length) return names;
  return DHPC_FIXED_VALUES.uom.slice();
}

function materialMastersById_(masterRows) {
  var byId = {};
  var duplicates = {};
  (masterRows || []).forEach(function (row) {
    var id = String(row['Material ID'] || '').trim();
    if (!id) return;
    if (byId[id]) duplicates[id] = true;
    byId[id] = row;
  });
  return { byId: byId, duplicates: duplicates };
}

function openingAlreadyPosted_(txRows, materialId, bucket) {
  return (txRows || []).some(function (row) {
    return String(row['Material ID'] || '').trim() === materialId &&
      row['Transaction Type'] === 'Opening balances' &&
      (row['Stock Bucket'] || '') === bucket;
  });
}

function planMaterialsPost_(lines, source) {
  var masters = materialMastersById_(source.masters);
  var errors = [];
  var logRows = [];
  var beginningEdits = [];
  var touched = {};
  var batchOpenings = {};
  (lines || []).forEach(function (line) {
    var planned = planMaterialsLine_(line, source, masters, batchOpenings);
    if (!planned.ok) {
      errors = errors.concat(planned.errors);
      return;
    }
    planned.rows.forEach(function (row) { logRows.push(row); });
    if (planned.beginningEdit) beginningEdits.push(planned.beginningEdit);
    touched[planned.materialId] = true;
  });
  if (errors.length) return { ok: false, errors: errors };
  var running = {};
  Object.keys(source.balances || {}).forEach(function (id) {
    running[id] = {
      usable: source.balances[id].usable,
      damaged: source.balances[id].damaged,
      unreadAdjustment: !!source.balances[id].unreadAdjustment
    };
  });
  var broke = {};
  logRows.forEach(function (row) {
    var id = row['Material ID'];
    if (!running[id]) running[id] = { usable: 0, damaged: 0, unreadAdjustment: false };
    applyStoredMaterialTx_(running[id], row, source.masters);
    if (!broke[id + ':usable'] && running[id].usable < 0) {
      broke[id + ':usable'] = true;
      errors.push(leanbotError_(id, 'NEGATIVE_STOCK', 'Material ' + id + ' would go below zero. Usable stock cannot go below zero (section 7.5).'));
    }
    if (!broke[id + ':damaged'] && running[id].damaged < 0) {
      broke[id + ':damaged'] = true;
      errors.push(leanbotError_(id, 'NEGATIVE_STOCK', 'Material ' + id + ' would take damaged stock below zero (section 7.5).'));
    }
  });
  Object.keys(touched).forEach(function (id) {
    var slot = running[id];
    if (!slot || slot.unreadAdjustment) {
      errors.push(leanbotError_(id, 'UNREADABLE_STOCK', 'Material ' + id + ' has a stock line this post cannot interpret, so the balance cannot be rechecked (section 7.5).'));
    }
  });
  if (errors.length) return { ok: false, errors: errors };
  var effects = Object.keys(touched).map(function (id) {
    var prior = source.balances[id] || { usable: 0, damaged: 0 };
    return {
      materialId: id,
      previousUsable: prior.usable,
      nextUsable: running[id].usable,
      previousDamaged: prior.damaged,
      nextDamaged: running[id].damaged
    };
  });
  return {
    ok: true,
    logRows: logRows,
    beginningEdits: beginningEdits,
    effects: effects,
    materialIds: Object.keys(touched)
  };
}

function planMaterialsLine_(line, source, masters, batchOpenings) {
  var materialId = String(line && line.materialId || '').trim();
  if (!materialId) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Material ID is required.')] };
  }
  if (masters.duplicates[materialId]) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Material ID ' + materialId + ' is on MATERIALS_MASTER more than once.')] };
  }
  var master = masters.byId[materialId];
  if (!master) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Material ID ' + materialId + ' is not on MATERIALS_MASTER.')] };
  }
  var masterErrors = materialMasterErrors_(master, source);
  if (masterErrors.length) return { ok: false, errors: masterErrors };
  var type = String(line.transactionType || '').trim();
  if (DHPC_FIXED_VALUES.materialTransactionType.indexOf(type) === -1) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Transaction Type "' + type + '" is not a section 7.4 materials transaction.')] };
  }
  var sentUom = String(line.unitOfMeasurement || line.uom || '').trim();
  if (sentUom && sentUom !== String(master['Unit of Measurement'] || '').trim()) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Material ' + materialId + ' uses one fixed UOM. This line names a different one (section 7.5).')] };
  }
  var built = materialLogRows_(line, type, materialId);
  if (!built.ok) return built;
  var openingError = openingRuleError_(type, built.rows, master, source, batchOpenings, materialId);
  if (openingError) return { ok: false, errors: [openingError] };
  return {
    ok: true,
    materialId: materialId,
    rows: built.rows,
    beginningEdit: built.beginningEdit || null
  };
}

function materialMasterErrors_(master, source) {
  var id = String(master['Material ID'] || '').trim();
  var errors = [];
  var uom = String(master['Unit of Measurement'] || '').trim();
  if (!uom || source.uoms.indexOf(uom) === -1) {
    errors.push(leanbotError_(id, 'VALIDATION', 'Material ' + id + ' needs one approved Unit of Measurement (section 7.5).'));
  }
  if (String(master['Active/Inactive'] || '').trim() === 'Inactive') {
    errors.push(leanbotError_(id, 'VALIDATION', 'Material ' + id + ' is inactive. A new stock line was not posted (section 10.3).'));
  }
  var location = String(master['Location ID'] || '').trim();
  if (location && !knownName_(source.locations, location)) {
    errors.push(leanbotError_(id, 'VALIDATION', 'Location ID "' + location + '" is not a physical location on LOCATION_MASTER (section 7.2).'));
  } else if (location && (knownName_(source.schools, location) || knownName_(source.partners, location))) {
    errors.push(leanbotError_(id, 'VALIDATION', 'Location ID "' + location + '" is a school or a business partner, not a materials storage place (section 7.2).'));
  }
  return errors;
}

function materialLogRows_(line, type, materialId) {
  var fromStorage = !!line.fromStorage;
  if (fromStorage && type !== 'Recording newly damaged stock') {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'fromStorage applies only when recording newly damaged stock (section 7.5).')] };
  }
  if (type === 'Stock adjustments') return adjustmentRows_(line, materialId);
  if (type === 'Opening balances') return openingRows_(line, materialId);
  var quantity = positiveMaterialQuantity_(line, materialId);
  if (!quantity.ok) return quantity;
  var bucket = fixedBucketForType_(type);
  if (line.stockBucket && String(line.stockBucket).trim() !== bucket && !(fromStorage && String(line.stockBucket).trim() === 'Usable')) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Stock Bucket for ' + type + ' is ' + bucket + ' (section 7.4).')] };
  }
  var rows = [];
  if (fromStorage) {
    rows.push(materialRowShell_(line, materialId, type, 'Usable', quantity.quantity, true));
  }
  rows.push(materialRowShell_(line, materialId, type, bucket, quantity.quantity, fromStorage));
  return { ok: true, rows: rows };
}

function fixedBucketForType_(type) {
  if (type === 'Damaged returns' || type === 'Recording newly damaged stock' || type === 'Damaged stock disposal') {
    return 'Damaged';
  }
  return 'Usable';
}

function adjustmentRows_(line, materialId) {
  var bucket = String(line.stockBucket || '').trim();
  if (bucket !== 'Usable' && bucket !== 'Damaged') {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'A stock adjustment must name Stock Bucket Usable or Damaged (section 7.5).')] };
  }
  var reason = String(line.reason || line.remarks || '').trim();
  if (!reason) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'A stock adjustment requires a reason (section 7.5).')] };
  }
  var signed = signedAdjustmentQuantity_(line, materialId);
  if (!signed.ok) return signed;
  return { ok: true, rows: [materialRowShell_(line, materialId, 'Stock adjustments', bucket, signed.quantity, false)] };
}

function openingRows_(line, materialId) {
  var bucket = String(line.stockBucket || '').trim();
  if (bucket !== 'Usable' && bucket !== 'Damaged') {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'An opening balance must name Stock Bucket Usable or Damaged (section 7.2).')] };
  }
  var quantity = positiveMaterialQuantity_(line, materialId);
  if (!quantity.ok) return quantity;
  var built = { ok: true, rows: [materialRowShell_(line, materialId, 'Opening balances', bucket, quantity.quantity, false)] };
  if (bucket === 'Usable') built.beginningEdit = { materialId: materialId, quantity: quantity.quantity };
  return built;
}

function openingRuleError_(type, rows, master, source, batchOpenings, materialId) {
  if (type !== 'Opening balances') return null;
  var bucket = rows[0]['Stock Bucket'];
  var key = materialId + '|' + bucket;
  if (batchOpenings[key] || openingAlreadyPosted_(source.txRows, materialId, bucket)) {
    return leanbotError_(materialId, 'VALIDATION', 'Material ' + materialId + ' already has an opening balance for ' + bucket + ' stock (section 7.2).');
  }
  batchOpenings[key] = true;
  if (bucket !== 'Usable') return null;
  var beginning = materialQuantity_(master['Beginning Stock']);
  var quantity = rows[0]['Quantity'];
  if (beginning && beginning !== quantity) {
    return leanbotError_(materialId, 'VALIDATION', 'Beginning Stock for ' + materialId + ' is ' + beginning + '. The opening balance has to match it (section 7.2).');
  }
  return null;
}

function positiveMaterialQuantity_(line, materialId) {
  var quantity = materialQuantity_(line && line.quantity);
  if (quantity === null || quantity <= 0) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Quantity must be greater than zero.')] };
  }
  return { ok: true, quantity: quantity };
}

function signedAdjustmentQuantity_(line, materialId) {
  var quantity = materialQuantity_(line && line.quantity);
  if (quantity === null || quantity === 0) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'An adjustment quantity cannot be zero (section 7.5).')] };
  }
  var direction = String(line.direction || '').trim().toLowerCase();
  if (!direction) return { ok: true, quantity: quantity };
  if (direction !== 'increase' && direction !== 'decrease') {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Adjustment direction must be increase or decrease (section 7.5).')] };
  }
  if (quantity < 0) {
    return { ok: false, errors: [leanbotError_(materialId, 'VALIDATION', 'Send a positive quantity when direction is set (section 7.5).')] };
  }
  return { ok: true, quantity: direction === 'decrease' ? -quantity : quantity };
}

function materialRowShell_(line, materialId, type, bucket, quantity, transferSide) {
  return {
    'Material ID': materialId,
    'Transaction Type': type,
    'Quantity': quantity,
    'Stock Bucket': bucket,
    'Received From / Released To': String(line.counterparty || line.receivedFrom || line.releasedTo || '').trim(),
    'Remarks': materialRemarks_(line, transferSide),
    '_reason': String(line.reason || line.remarks || '').trim()
  };
}

function materialRemarks_(line, transferSide) {
  var parts = [];
  if (transferSide) parts.push('Transfer from usable stock');
  var note = String(line.remarks || line.reason || '').trim();
  if (note) parts.push(note);
  var external = String(line.externalReference || '').trim();
  if (external) parts.push('External reference: ' + external);
  return parts.join('. ');
}

function materialValuesCopy_(values) {
  var next = {};
  Object.keys(values || {}).forEach(function (key) { next[key] = values[key]; });
  return next;
}

function materialText_(value) {
  return String(value === undefined || value === null ? '' : value).trim();
}

function materialAllowsSimilar_(line) {
  if (line && line.allowSimilar === true) return true;
  var text = materialText_(line && line.allowSimilar).toLowerCase();
  return text === 'yes' || text === 'true';
}

function materialActionOf_(line) {
  var text = materialText_(line && (line.action || line.mode)).toLowerCase();
  if (text === 'create') return 'create';
  if (text === 'edit' || text === 'edit record' || text === 'update') return 'edit';
  if (text === 'deactivate') return 'deactivate';
  if (text === 'stock' || text === 'post stock' || text === 'post') return 'stock';
  if (text === 'delete' || text === 'remove') return 'delete';
  return '';
}

function materialNameKey_(value) {
  return materialText_(value).toLowerCase().replace(/\s+/g, ' ');
}

function materialNameClash_(masters, name, exceptId) {
  var norm = materialNameKey_(name);
  var similar = [];
  var duplicate = '';
  (masters || []).forEach(function (row) {
    var id = materialText_(row['Material ID']);
    if (exceptId && id === exceptId) return;
    var other = materialText_(row['Material Name']);
    if (!other) return;
    var otherNorm = materialNameKey_(other);
    if (otherNorm === norm) duplicate = other;
    else if ((otherNorm.indexOf(norm) !== -1 || norm.indexOf(otherNorm) !== -1) && Math.abs(otherNorm.length - norm.length) <= 4) {
      similar.push(other);
    }
  });
  return { duplicate: duplicate, similar: similar };
}

function materialHasStockLine_(txRows, materialId) {
  return (txRows || []).some(function (row) {
    return materialText_(row['Material ID']) === materialId;
  });
}

function materialIdValues_(masters, txRows) {
  var values = [];
  (masters || []).forEach(function (row) {
    values.push(row.values ? row.values['Material ID'] : row['Material ID']);
  });
  (txRows || []).forEach(function (row) { values.push(row['Material ID']); });
  return values;
}

function materialChange_(id, field, previous, next, reason) {
  return {
    field: 'MATERIALS_MASTER | ' + id + ' | ' + field,
    old: previous === undefined || previous === null ? '' : String(previous),
    next: next === undefined || next === null ? '' : String(next),
    reason: reason || ''
  };
}

function planMaterialsBatch_(lines, source) {
  var list = lines || [];
  if (!list.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A materials file needs at least one row.')] };
  }
  if (list.length > 200) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A materials file can post 200 rows at a time. Split the file and send each part on its own.')] };
  }
  var input = source || {};
  var masters = (input.masterRows || []).map(function (row) {
    return { rowNumber: row.rowNumber, values: materialValuesCopy_(row.values) };
  });
  var txRows = (input.txRows || []).map(materialValuesCopy_);
  var errors = [];
  var creates = [];
  var patches = [];
  var changeLogs = [];
  var logRows = [];
  var beginningEdits = [];
  var batchOpenings = {};
  var issuedIds = materialIdValues_(masters, txRows);

  function masterValues() {
    return masters.map(function (row) { return row.values; });
  }

  function findMaster(id) {
    var found = null;
    masters.forEach(function (row) {
      if (materialText_(row.values['Material ID']) === id) found = row;
    });
    return found;
  }

  function stockSource() {
    return {
      masters: masterValues(),
      txRows: txRows,
      locations: input.locations,
      schools: input.schools,
      partners: input.partners,
      uoms: input.uoms
    };
  }

  function prefixError_(where, error) {
    var message = error.message || 'Rejected.';
    if (where && message.indexOf(where) !== 0) message = where + message;
    return leanbotError_(error.serialNumber || '', error.code || 'VALIDATION', message);
  }

  function takeStock_(where, line) {
    var planned = planMaterialsLine_(line, stockSource(), materialMastersById_(masterValues()), batchOpenings);
    if (!planned.ok) {
      (planned.errors || []).forEach(function (error) { errors.push(prefixError_(where, error)); });
      return;
    }
    planned.rows.forEach(function (row) {
      logRows.push(row);
      txRows.push(materialValuesCopy_(row));
    });
    if (planned.beginningEdit) beginningEdits.push(planned.beginningEdit);
  }

  list.forEach(function (line, index) {
    var where = list.length === 1 && !line.sourceRow ? '' : ('Row ' + (line.sourceRow || (index + 2)) + ': ');
    var action = materialActionOf_(line);
    if (action === 'delete') {
      errors.push(leanbotError_('', 'PERMANENT_DELETE_BLOCKED', where + 'Master records are not deleted. Deactivate the row instead (section 10.3).'));
      return;
    }
    if (!action) {
      errors.push(leanbotError_('', 'VALIDATION', where + 'Action must be Create, Edit record, Deactivate, or Post stock.'));
      return;
    }
    if (action === 'create') {
      var name = materialText_(line.materialName || line.name);
      if (!name) {
        errors.push(leanbotError_('', 'VALIDATION', where + 'Material Name is required.'));
        return;
      }
      var clash = materialNameClash_(masterValues(), name, '');
      if (clash.duplicate) {
        errors.push(leanbotError_(name, 'DUPLICATE_MASTER', where + 'Another material already uses "' + clash.duplicate + '". Exact duplicates are blocked (section 10.3).'));
        return;
      }
      if (clash.similar.length && !materialAllowsSimilar_(line)) {
        errors.push(leanbotError_(name, 'SIMILAR_NAME', where + 'Similar names need an override: ' + clash.similar.join(', ') + ' (section 10.3).'));
        return;
      }
      var uom = materialText_(line.unitOfMeasurement || line.uom);
      var minimum = line.minimum === undefined || line.minimum === '' ? 0 : materialQuantity_(line.minimum);
      if (minimum === null || minimum < 0) {
        errors.push(leanbotError_(name, 'VALIDATION', where + 'Minimum must be zero or greater.'));
        return;
      }
      var location = materialText_(line.locationId || line.location);
      var draftId = nextSequenceIds_(issuedIds, 'MAT', 1)[0];
      var draftErrors = materialMasterErrors_({
        'Material ID': draftId,
        'Unit of Measurement': uom,
        'Location ID': location,
        'Active/Inactive': 'Active'
      }, stockSource());
      if (draftErrors.length) {
        draftErrors.forEach(function (error) { errors.push(prefixError_(where, error)); });
        return;
      }
      var openingQuantity = line.openingQuantity;
      var opening = null;
      if (openingQuantity !== undefined && openingQuantity !== null && materialText_(openingQuantity) !== '') {
        opening = materialQuantity_(openingQuantity);
        if (opening === null || opening <= 0) {
          errors.push(leanbotError_(name, 'VALIDATION', where + 'Opening usable quantity must be greater than zero, or leave it blank.'));
          return;
        }
      }
      var created = {
        'Material ID': draftId,
        'Material Name': name,
        'Category': 'Materials',
        'Unit of Measurement': uom,
        'Beginning Stock': opening === null ? '' : opening,
        'Minimum Stock': minimum,
        'Current Usable Stock': '',
        'Damaged Stock': '',
        'Stock Status': '',
        'Location ID': location,
        'Remarks': materialText_(line.remarks),
        'Active/Inactive': 'Active'
      };
      issuedIds.push(draftId);
      creates.push(created);
      masters.push({ rowNumber: 0, values: created });
      var reason = materialText_(line.reason);
      if (clash.similar.length) reason = reason ? (reason + ' Similar-name override: ' + clash.similar.join(', ')) : ('Similar-name override: ' + clash.similar.join(', '));
      changeLogs.push(materialChange_(draftId, 'Material Name', '', name, reason));
      changeLogs.push(materialChange_(draftId, 'Unit of Measurement', '', uom, reason));
      changeLogs.push(materialChange_(draftId, 'Minimum Stock', '', minimum, reason));
      changeLogs.push(materialChange_(draftId, 'Active/Inactive', '', 'Active', reason));
      if (opening !== null) {
        var before = errors.length;
        takeStock_(where, {
          materialId: draftId,
          transactionType: 'Opening balances',
          quantity: opening,
          stockBucket: 'Usable',
          remarks: line.remarks || ''
        });
        if (errors.length !== before) {
          creates.pop();
          masters.pop();
          issuedIds.pop();
          changeLogs.splice(changeLogs.length - 4, 4);
        }
      }
      return;
    }
    var materialId = materialText_(line.materialId);
    if (!materialId) {
      errors.push(leanbotError_('', 'VALIDATION', where + 'Material ID is required.'));
      return;
    }
    var master = findMaster(materialId);
    if (!master) {
      errors.push(leanbotError_(materialId, 'VALIDATION', where + 'Material ID ' + materialId + ' is not on MATERIALS_MASTER.'));
      return;
    }
    if (action === 'deactivate') {
      if (materialText_(master.values['Active/Inactive']) === 'Inactive') {
        errors.push(leanbotError_(materialId, 'VALIDATION', where + 'Material ' + materialId + ' is already inactive.'));
        return;
      }
      var previousActive = materialText_(master.values['Active/Inactive']) || 'Active';
      master.values['Active/Inactive'] = 'Inactive';
      if (master.rowNumber > 0) patches.push({ rowNumber: master.rowNumber, values: { 'Active/Inactive': 'Inactive' } });
      changeLogs.push(materialChange_(materialId, 'Active/Inactive', previousActive, 'Inactive', materialText_(line.reason)));
      return;
    }
    if (action === 'edit') {
      var nextValues = {};
      var logs = [];
      var editReason = materialText_(line.reason);
      var nextName = materialText_(line.materialName || line.name);
      if (nextName && nextName !== materialText_(master.values['Material Name'])) {
        var editClash = materialNameClash_(masterValues(), nextName, materialId);
        if (editClash.duplicate) {
          errors.push(leanbotError_(materialId, 'DUPLICATE_MASTER', where + 'Another material already uses "' + editClash.duplicate + '". Exact duplicates are blocked (section 10.3).'));
          return;
        }
        if (editClash.similar.length && !materialAllowsSimilar_(line)) {
          errors.push(leanbotError_(materialId, 'SIMILAR_NAME', where + 'Similar names need an override: ' + editClash.similar.join(', ') + ' (section 10.3).'));
          return;
        }
        if (editClash.similar.length) editReason = editReason ? (editReason + ' Similar-name override: ' + editClash.similar.join(', ')) : ('Similar-name override: ' + editClash.similar.join(', '));
        nextValues['Material Name'] = nextName;
        logs.push(materialChange_(materialId, 'Material Name', master.values['Material Name'], nextName, editReason));
      }
      var nextUom = materialText_(line.unitOfMeasurement || line.uom);
      if (nextUom && nextUom !== materialText_(master.values['Unit of Measurement'])) {
        if (materialHasStockLine_(txRows, materialId)) {
          errors.push(leanbotError_(materialId, 'VALIDATION', where + 'Unit of measurement cannot change after the first stock line (section 7.5).'));
          return;
        }
        if ((input.uoms || []).indexOf(nextUom) === -1) {
          errors.push(leanbotError_(materialId, 'VALIDATION', where + 'Material ' + materialId + ' needs one approved Unit of Measurement (section 7.5).'));
          return;
        }
        nextValues['Unit of Measurement'] = nextUom;
        logs.push(materialChange_(materialId, 'Unit of Measurement', master.values['Unit of Measurement'], nextUom, editReason));
      }
      if (line.minimum !== undefined && materialText_(line.minimum) !== '') {
        var nextMinimum = materialQuantity_(line.minimum);
        if (nextMinimum === null || nextMinimum < 0) {
          errors.push(leanbotError_(materialId, 'VALIDATION', where + 'Minimum must be zero or greater.'));
          return;
        }
        if (String(master.values['Minimum Stock']) !== String(nextMinimum)) {
          nextValues['Minimum Stock'] = nextMinimum;
          logs.push(materialChange_(materialId, 'Minimum Stock', master.values['Minimum Stock'], nextMinimum, editReason));
        }
      }
      var nextLocation = materialText_(line.locationId || line.location);
      if ((line.locationId !== undefined || line.location !== undefined) && nextLocation !== materialText_(master.values['Location ID'])) {
        var moved = materialValuesCopy_(master.values);
        moved['Location ID'] = nextLocation;
        moved['Active/Inactive'] = 'Active';
        var locationErrors = materialMasterErrors_(moved, stockSource());
        if (locationErrors.length) {
          locationErrors.forEach(function (error) { errors.push(prefixError_(where, error)); });
          return;
        }
        nextValues['Location ID'] = nextLocation;
        logs.push(materialChange_(materialId, 'Location ID', master.values['Location ID'], nextLocation, editReason));
      }
      if (line.remarks !== undefined && materialText_(line.remarks) !== materialText_(master.values['Remarks'])) {
        var nextRemarks = materialText_(line.remarks);
        if (nextRemarks) {
          nextValues['Remarks'] = nextRemarks;
          logs.push(materialChange_(materialId, 'Remarks', master.values['Remarks'], nextRemarks, editReason));
        }
      }
      if (!logs.length) {
        errors.push(leanbotError_(materialId, 'VALIDATION', where + 'Those fields already have the values you sent.'));
        return;
      }
      Object.keys(nextValues).forEach(function (key) { master.values[key] = nextValues[key]; });
      if (master.rowNumber > 0) patches.push({ rowNumber: master.rowNumber, values: nextValues });
      logs.forEach(function (entry) { changeLogs.push(entry); });
      return;
    }
    var fromStorage = line.fromStorage === true || materialText_(line.fromStorage).toLowerCase() === 'yes';
    takeStock_(where, {
      materialId: materialId,
      transactionType: materialText_(line.transactionType),
      quantity: line.quantity,
      stockBucket: line.stockBucket,
      direction: line.direction,
      counterparty: line.counterparty || line.receivedFrom || line.releasedTo || '',
      remarks: line.remarks || '',
      reason: line.reason || '',
      fromStorage: fromStorage
    });
  });
  if (errors.length) return { ok: false, errors: errors };
  var running = {};
  (input.balances ? Object.keys(input.balances) : []).forEach(function (id) {
    running[id] = {
      usable: input.balances[id].usable,
      damaged: input.balances[id].damaged,
      unreadAdjustment: !!input.balances[id].unreadAdjustment
    };
  });
  masterValues().forEach(function (row) {
    var id = materialText_(row['Material ID']);
    if (!id || running[id]) return;
    var beginning = Number(row['Beginning Stock']);
    running[id] = { usable: isFinite(beginning) ? beginning : 0, damaged: 0, unreadAdjustment: false };
  });
  var broke = {};
  var touched = {};
  logRows.forEach(function (row) {
    var id = row['Material ID'];
    touched[id] = true;
    if (!running[id]) running[id] = { usable: 0, damaged: 0, unreadAdjustment: false };
    applyStoredMaterialTx_(running[id], row, masterValues());
    if (!broke[id + ':usable'] && running[id].usable < 0) {
      broke[id + ':usable'] = true;
      errors.push(leanbotError_(id, 'NEGATIVE_STOCK', 'Material ' + id + ' would go below zero. Usable stock cannot go below zero (section 7.5).'));
    }
    if (!broke[id + ':damaged'] && running[id].damaged < 0) {
      broke[id + ':damaged'] = true;
      errors.push(leanbotError_(id, 'NEGATIVE_STOCK', 'Material ' + id + ' would take damaged stock below zero (section 7.5).'));
    }
  });
  Object.keys(touched).forEach(function (id) {
    if (running[id] && running[id].unreadAdjustment) {
      errors.push(leanbotError_(id, 'UNREADABLE_STOCK', 'Material ' + id + ' has a stock line this post cannot interpret, so the balance cannot be rechecked (section 7.5).'));
    }
  });
  if (errors.length) return { ok: false, errors: errors };
  var seen = {};
  creates.forEach(function (row) { seen[row['Material ID']] = true; });
  patches.forEach(function (patch) {
    masters.forEach(function (row) {
      if (row.rowNumber === patch.rowNumber) seen[materialText_(row.values['Material ID'])] = true;
    });
  });
  Object.keys(touched).forEach(function (id) { seen[id] = true; });
  return {
    ok: true,
    creates: creates,
    patches: patches,
    changeLogs: changeLogs,
    logRows: logRows,
    beginningEdits: beginningEdits,
    effects: Object.keys(touched).map(function (id) {
      var prior = input.balances && input.balances[id] ? input.balances[id] : { usable: 0, damaged: 0 };
      return {
        materialId: id,
        previousUsable: prior.usable,
        nextUsable: running[id].usable,
        previousDamaged: prior.damaged,
        nextDamaged: running[id].damaged
      };
    }),
    materialIds: Object.keys(seen)
  };
}
