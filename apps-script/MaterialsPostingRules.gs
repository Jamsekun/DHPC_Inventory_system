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
  var direction = String(line.direction || '').trim();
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
