/**
 * Pure Leanbot posting rules. No SpreadsheetApp.
 *
 * Registration, movement, inspection, and repair all send master changes
 * through commitMasterFields_. That function is the only place that writes
 * Deployability and Current Status (section 4.2).
 *
 * Serial Number stays text (section 3.1). Sold or Leased is stored only
 * from an explicit registration value: Sold, Leased, or N/A
 * (sections 4.1 and 6.3, DEC-2026-12-09-012). N/A is not inferred.
 */

var LEANBOT_MOVEMENT_TYPES = [
  'Receiving new Leanbots',
  'Delivery to schools/business partners',
  'Borrowing for events, demonstrations or temporary use',
  'Returning borrowed Leanbots',
  'Pull-out',
  'Repair/maintenance',
  'Repair will not be attempted again',
  'Retirement/disposal',
  'Transfer between schools, offices, or storage locations'
];

var LEANBOT_COMPONENT_WORDS = {
  'Working': { presence: 'Present', functionality: 'Working', action: 'None' },
  'Present': { presence: 'Present', functionality: 'Not Tested', action: 'None' },
  'Missing': { presence: 'Missing', functionality: 'N/A', action: 'None' },
  'Not Present': { presence: 'Missing', functionality: 'N/A', action: 'None' },
  'Defective': { presence: 'Present', functionality: 'Defective', action: 'None' },
  'Not Working': { presence: 'Present', functionality: 'Defective', action: 'None' },
  'Fixed': { presence: 'Present', functionality: 'Working', action: 'Fixed' },
  'Replaced': { presence: 'Present', functionality: 'Working', action: 'Replaced' },
  'Added': { presence: 'Present', functionality: 'Working', action: 'Added' }
};

var LEANBOT_UNMAPPED_WORDS = ['Fixed/Replaced', 'Fixed/Repair', 'Fixed/Replace'];

var LEANBOT_AUDIT_FIELDS = [
  'Kit Type',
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

function leanbotError_(serial, code, message) {
  return { serialNumber: serial || '', code: code, message: message };
}

function leanbotTextSerial_(value) {
  if (typeof value === 'number') {
    return {
      ok: false,
      error: leanbotError_('', 'SERIAL_TEXT', 'Serial Number must be text so leading zeros stay (section 3.1).')
    };
  }
  if (value === null || value === undefined) {
    return { ok: false, error: leanbotError_('', 'VALIDATION', 'Serial Number is required.') };
  }
  var serial = String(value).trim();
  if (!serial) {
    return { ok: false, error: leanbotError_('', 'VALIDATION', 'Serial Number is required.') };
  }
  return { ok: true, serial: serial };
}

function serialKey_(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && isFinite(value)) return String(value);
  return String(value).trim();
}

function auditText_(value) {
  if (value instanceof Date) return value.toISOString();
  if (value === null || value === undefined) return '';
  return String(value);
}

function pickPatch_(patch, key, fallback) {
  if (patch && Object.prototype.hasOwnProperty.call(patch, key)) {
    var value = patch[key];
    if (value === null || value === undefined) return '';
    return value;
  }
  return fallback === undefined || fallback === null ? '' : fallback;
}

function pickBool_(patch, key, fallback) {
  if (patch && Object.prototype.hasOwnProperty.call(patch, key)) return !!patch[key];
  return !!fallback;
}

function hasText_(input, key) {
  return !!(input && Object.prototype.hasOwnProperty.call(input, key) && String(input[key]).trim() !== '');
}

function textOf_(input, key) {
  return hasText_(input, key) ? String(input[key]).trim() : '';
}

function isRequiredMark_(value) {
  var text = String(value || '').trim().toLowerCase();
  return text === 'yes' || text === 'required' || text === 'true';
}

function dhpcPlaceNames_(locationNames, schoolNames) {
  var schools = schoolNames || [];
  return (locationNames || []).filter(function (name) {
    return schools.indexOf(name) === -1;
  });
}

function knownName_(map, name) {
  return !!(name && map && Object.prototype.hasOwnProperty.call(map, name));
}

function assignmentError_(map, name, label, currentName) {
  if (!name) return '';
  if (!knownName_(map, name)) return label + ' "' + name + '" is not on the master list.';
  if (map[name] === false && name !== currentName) {
    return label + ' "' + name + '" is inactive and cannot be newly assigned (section 10.3).';
  }
  return '';
}

function formatSequenceId_(prefix, number) {
  var body = String(number);
  while (body.length < 4) body = '0' + body;
  return prefix + '-' + body;
}

function nextSequenceIds_(values, prefix, count) {
  var pattern = new RegExp('^' + prefix + '-(\\d+)$');
  var max = 0;
  (values || []).forEach(function (value) {
    var match = pattern.exec(String(value || '').trim());
    if (match) max = Math.max(max, Number(match[1]));
  });
  var ids = [];
  var n;
  for (n = 1; n <= count; n++) ids.push(formatSequenceId_(prefix, max + n));
  return ids;
}

function deriveLeanbotStanding_(state) {
  var school = state.assignedSchool || '';
  var retired = !!state.retired;
  var borrowed = !!state.borrowed && !retired;
  var repairOpen = !!state.repairOpen && !!school && !retired;
  var condition = state.overallCondition || 'Incomplete';
  if (condition !== 'Functional' && condition !== 'Defective' && condition !== 'Incomplete') {
    condition = 'Incomplete';
  }
  var deployability;
  var currentStatus;
  if (retired) {
    deployability = 'Not Deployable';
    currentStatus = 'Retired';
  } else if (school) {
    // Section 4.2: a school keeps Deployability at Already Deployed, including repair.
    deployability = 'Already Deployed';
    currentStatus = repairOpen ? 'Under Repair' : 'Deployed';
  } else if (borrowed) {
    deployability = condition === 'Functional' ? 'Deployable' : 'Not Deployable';
    currentStatus = 'Borrowed';
  } else if (condition === 'Functional' && state.atDhpcPlace) {
    deployability = 'Deployable';
    currentStatus = 'In Storage';
  } else {
    // No school and not functional at a DHPC place. A defective kit here is
    // In Storage, not Under Repair (section 4.2).
    deployability = 'Not Deployable';
    currentStatus = 'In Storage';
  }
  return {
    deployability: deployability,
    currentStatus: currentStatus,
    overallCondition: condition,
    repairOpen: currentStatus === 'Under Repair',
    borrowed: currentStatus === 'Borrowed',
    retired: currentStatus === 'Retired'
  };
}

function masterStateFromRow_(row) {
  var source = row || {};
  var status = source['Current Status'] || '';
  return {
    serialNumber: serialKey_(source['Serial Number']),
    kitType: source['Kit Type'] || '',
    version: source['Version'] || '',
    model: source['Model'] || '',
    soldOrLeased: source['Sold or Leased'] || '',
    physicalLocation: source['Current Physical Location ID'] || '',
    assignedSchool: source['Assigned School ID'] || '',
    assignedBusinessPartner: source['Assigned Business Partner ID'] || '',
    overallCondition: source['Overall Condition'] || 'Incomplete',
    repairStatus: source['Repair Status'] || '',
    latestInspectionId: source['Latest Inspection ID'] || '',
    latestInspectionDate: source['Latest Completed Inspection Date'] || '',
    acquisitionReference: source['Acquisition Reference'] || '',
    remarks: source['Remarks'] || '',
    repairOpen: status === 'Under Repair',
    borrowed: status === 'Borrowed',
    retired: status === 'Retired'
  };
}

function commitMasterFields_(currentRow, patch, dhpcPlaces, stamp) {
  var current = masterStateFromRow_(currentRow);
  var school = pickPatch_(patch, 'assignedSchool', current.assignedSchool);
  var partner = pickPatch_(patch, 'assignedBusinessPartner', current.assignedBusinessPartner);
  var location = pickPatch_(patch, 'physicalLocation', current.physicalLocation);
  var retired = pickBool_(patch, 'retired', current.retired);
  var borrowed = pickBool_(patch, 'borrowed', current.borrowed);
  var repairOpen = pickBool_(patch, 'repairOpen', current.repairOpen);
  var repairStatus = pickPatch_(patch, 'repairStatus', current.repairStatus);
  if (retired) {
    // Section 4.2 and 6.3: retirement clears the school and the business partner.
    school = '';
    partner = '';
    borrowed = false;
    repairOpen = false;
  }
  if (!school) repairOpen = false;
  if (!school && repairStatus === 'Under Repair') repairStatus = '';
  var standing = deriveLeanbotStanding_({
    assignedSchool: school,
    atDhpcPlace: (dhpcPlaces || []).indexOf(location) !== -1,
    overallCondition: pickPatch_(patch, 'overallCondition', current.overallCondition || 'Incomplete'),
    repairOpen: repairOpen,
    borrowed: borrowed,
    retired: retired
  });
  var createdAt = currentRow && currentRow['Created At'] ? currentRow['Created At'] : '';
  var createdBy = currentRow && currentRow['Created By'] ? currentRow['Created By'] : '';
  if (stamp && stamp.isNew) {
    createdAt = stamp.now;
    createdBy = stamp.user;
  }
  var next = {
    'Serial Number': pickPatch_(patch, 'serialNumber', current.serialNumber),
    'Kit Type ID': pickPatch_(patch, 'kitType', current.kitType),
    'Kit Type': pickPatch_(patch, 'kitType', current.kitType),
    'Version ID': pickPatch_(patch, 'version', current.version),
    'Version': pickPatch_(patch, 'version', current.version),
    'Model': pickPatch_(patch, 'model', current.model),
    'Acquisition Date': pickPatch_(patch, 'acquisitionDate', currentRow ? currentRow['Acquisition Date'] : ''),
    'Year Arrived': pickPatch_(patch, 'yearArrived', currentRow ? currentRow['Year Arrived'] : ''),
    'Acquisition Reference': pickPatch_(patch, 'acquisitionReference', currentRow ? currentRow['Acquisition Reference'] : ''),
    'Current Physical Location ID': location,
    'Assigned School ID': school,
    'Assigned Business Partner ID': partner,
    'Sold or Leased': pickPatch_(patch, 'soldOrLeased', current.soldOrLeased),
    'Deployability': standing.deployability,
    'Current Status': standing.currentStatus,
    'Overall Condition': standing.overallCondition,
    'Latest Completed Inspection Date': Object.prototype.hasOwnProperty.call(patch, 'latestInspectionDate')
      ? patch.latestInspectionDate
      : (current.latestInspectionDate || ''),
    'Latest Inspection ID': Object.prototype.hasOwnProperty.call(patch, 'latestInspectionId')
      ? patch.latestInspectionId
      : (current.latestInspectionId || ''),
    'Repair Status': repairStatus,
    'Remarks': pickPatch_(patch, 'remarks', current.remarks),
    'Created At': createdAt,
    'Created By': createdBy,
    'Updated At': stamp ? stamp.now : '',
    'Updated By': stamp ? stamp.user : ''
  };
  var previous = currentRow || {};
  var diffs = [];
  LEANBOT_AUDIT_FIELDS.forEach(function (field) {
    if (auditText_(previous[field]) !== auditText_(next[field])) {
      diffs.push({
        field: field,
        previous: auditText_(previous[field]),
        next: auditText_(next[field])
      });
    }
  });
  return { values: next, diffs: diffs, standing: standing };
}

function movementRecord_(current, patch, type, overrides) {
  var extra = overrides || {};
  var location = Object.prototype.hasOwnProperty.call(patch, 'physicalLocation')
    ? (patch.physicalLocation || '')
    : current.physicalLocation;
  var school = Object.prototype.hasOwnProperty.call(patch, 'assignedSchool')
    ? (patch.assignedSchool || '')
    : current.assignedSchool;
  var partner = Object.prototype.hasOwnProperty.call(patch, 'assignedBusinessPartner')
    ? (patch.assignedBusinessPartner || '')
    : current.assignedBusinessPartner;
  if (patch.retired) {
    school = '';
    partner = '';
  }
  return {
    ok: true,
    patch: patch,
    movementType: type,
    writeRepairLog: !!extra.writeRepairLog,
    logPreviousLocation: extra.logPreviousLocation !== undefined ? extra.logPreviousLocation : (current.physicalLocation || ''),
    logNewLocation: extra.logNewLocation !== undefined ? extra.logNewLocation : location,
    logPreviousSchool: current.assignedSchool || '',
    logNewSchool: school,
    logPreviousPartner: current.assignedBusinessPartner || '',
    logNewPartner: partner,
    remarks: extra.remarks || '',
    referenceDocument: extra.referenceDocument || '',
    expectedReturnDate: extra.expectedReturnDate || ''
  };
}

var LEANBOT_EDITABLE_FIELDS_ = {
  acquisitionReference: 'Acquisition Reference',
  remarks: 'Remarks'
};

function planLeanbotFieldEdit_(current, input) {
  var source = input || {};
  var field = String(source.field || '').trim();
  var column = LEANBOT_EDITABLE_FIELDS_[field];
  if (!column) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Only Acquisition Reference and Remarks can be edited from the Leanbot list.');
  }
  var value = source.value === undefined || source.value === null ? '' : String(source.value);
  if (value.length > 2000) {
    return failPlan_(current.serialNumber, 'VALIDATION', column + ' is limited to 2000 characters.');
  }
  var previous = field === 'acquisitionReference'
    ? String(current.acquisitionReference || '')
    : String(current.remarks || '');
  var patch = {};
  patch[field] = value;
  return { ok: true, patch: patch, column: column, unchanged: value === previous };
}

function failPlan_(serial, code, message) {
  return { ok: false, errors: [leanbotError_(serial, code, message)] };
}

function locationError_(context, name, currentName) {
  if (!knownName_(context.locations, name)) {
    return 'Physical location "' + name + '" is not on LOCATION_MASTER. There is no free-text location (section 6.3).';
  }
  return assignmentError_(context.locations, name, 'Physical location', currentName);
}

function planMovement_(current, input, context) {
  var type = input.movementType;
  if (LEANBOT_MOVEMENT_TYPES.indexOf(type) === -1) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Movement type is not one of the section 6.1 types.');
  }
  if (current.retired) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A retired Leanbot stays retired.');
  }
  if (input.endBusinessPartner && type !== 'Transfer between schools, offices, or storage locations') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Ending the business partner clears the school and sets a DHPC storage place. It is not a pull-out, and it is not retirement (section 6.3).');
  }
  if (hasText_(input, 'soldOrLeased') && type !== 'Delivery to schools/business partners') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Sold or Leased changes on Delivery only. Other movements leave it as it was (DEC-2026-12-11-002).');
  }
  if (type === 'Receiving new Leanbots') return planReceiving_(current, input, context);
  if (type === 'Delivery to schools/business partners') return planDelivery_(current, input, context);
  if (type === 'Borrowing for events, demonstrations or temporary use') return planBorrow_(current, input, context);
  if (type === 'Returning borrowed Leanbots') return planReturnBorrow_(current, input, context);
  if (type === 'Pull-out') return planPullOut_(current, input, context);
  if (type === 'Repair/maintenance') return planRepairMove_(current, input, context);
  if (type === 'Repair will not be attempted again') return planStopRepair_(current, input, context);
  if (type === 'Retirement/disposal') return planRetirement_(current, input, context);
  return planTransfer_(current, input, context);
}

function planReceiving_(current, input, context) {
  if (current.assignedSchool || current.borrowed || current.repairOpen) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Receiving new Leanbots is for a kit that is not already assigned, borrowed, or under repair.');
  }
  if (hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Receiving does not assign a school or a business partner.');
  }
  var location = textOf_(input, 'newPhysicalLocation');
  if (!location || context.dhpcPlaces.indexOf(location) === -1) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Receiving must set the physical location to a DHPC storage place.');
  }
  var locError = locationError_(context, location, current.physicalLocation);
  if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
  return movementRecord_(current, { physicalLocation: location }, input.movementType, input);
}

function planDelivery_(current, input, context) {
  if (current.borrowed) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Borrowed blocks a new deployment. Return the Leanbot first (section 4.2).');
  }
  if (current.repairOpen) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A Leanbot under repair is not delivered into classes.');
  }
  var school = hasText_(input, 'newAssignedSchool') ? textOf_(input, 'newAssignedSchool') : '';
  var partner = hasText_(input, 'newAssignedBusinessPartner') ? textOf_(input, 'newAssignedBusinessPartner') : '';
  var location = textOf_(input, 'newPhysicalLocation');
  if (!location) return failPlan_(current.serialNumber, 'VALIDATION', 'Delivery needs a physical location.');
  var toOffice = context.dhpcPlaces.indexOf(location) !== -1;
  if (!school && !partner && !toOffice) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Delivery needs a school, a business partner, or both. A delivery back to a DHPC place may omit them.');
  }
  var locError = locationError_(context, location, current.physicalLocation);
  if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
  if (school) {
    if (!knownName_(context.schools, school)) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'Assigned school "' + school + '" is not a school on PARTNER_MASTER.');
    }
    var schoolError = assignmentError_(context.schools, school, 'Assigned school', current.assignedSchool);
    if (schoolError) return failPlan_(current.serialNumber, 'VALIDATION', schoolError);
  }
  if (partner) {
    if (!knownName_(context.partners, partner)) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'Assigned business partner "' + partner + '" is not a business partner on PARTNER_MASTER.');
    }
    var partnerError = assignmentError_(context.partners, partner, 'Assigned business partner', current.assignedBusinessPartner);
    if (partnerError) return failPlan_(current.serialNumber, 'VALIDATION', partnerError);
  }
  if (school && current.overallCondition === 'Defective') {
    return failPlan_(current.serialNumber, 'DEFECTIVE_IN_CLASSES', 'A Defective kit cannot be put into classes (section 4.2).');
  }
  var sale = hasText_(input, 'soldOrLeased') ? textOf_(input, 'soldOrLeased') : '';
  if (sale && sale !== 'Sold' && sale !== 'Leased' && sale !== 'N/A') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Sold or Leased on a delivery must be Sold, Leased, or N/A.');
  }
  var nextSale = sale || current.soldOrLeased;
  if (!toOffice && nextSale !== 'Sold' && nextSale !== 'Leased') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A delivery away from a DHPC place must record Sold or Leased. An N/A office kit needs Sold or Leased on this delivery. N/A is for a delivery back to a DHPC place (DEC-2026-12-11-002).');
  }
  var patch = { physicalLocation: location, repairOpen: false, borrowed: false };
  if (school) patch.assignedSchool = school;
  if (partner) patch.assignedBusinessPartner = partner;
  if (sale) patch.soldOrLeased = sale;
  var record = movementRecord_(current, patch, input.movementType, input);
  record.soldOrLeased = nextSale;
  return record;
}

function planBorrow_(current, input, context) {
  if (current.assignedSchool) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Borrowing keeps the assigned school empty (section 4.2). This kit already has a school.');
  }
  if (current.repairOpen || current.borrowed) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'This Leanbot is already borrowed or under repair.');
  }
  if (current.overallCondition !== 'Functional') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Only a Functional kit can be borrowed (section 4.2).');
  }
  if (context.dhpcPlaces.indexOf(current.physicalLocation) === -1) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Borrowing starts from a DHPC storage place (section 4.2).');
  }
  var location = textOf_(input, 'newPhysicalLocation');
  if (!location) return failPlan_(current.serialNumber, 'VALIDATION', 'Borrowing needs the physical location of the temporary use.');
  var locError = locationError_(context, location, current.physicalLocation);
  if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
  if (hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Borrowing does not assign a school or a business partner.');
  }
  var expectedReturn = textOf_(input, 'expectedReturnDate');
  if (expectedReturn) {
    var parsedReturn = new Date(expectedReturn);
    if (isNaN(parsedReturn.getTime())) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'Expected Return Date must be a valid date when supplied (section 6.4).');
    }
  }
  return movementRecord_(current, { physicalLocation: location, borrowed: true, repairOpen: false }, input.movementType, {
    remarks: input.remarks || '',
    referenceDocument: input.referenceDocument || '',
    expectedReturnDate: expectedReturn
  });
}

function planReturnBorrow_(current, input, context) {
  if (!current.borrowed) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Returning borrowed Leanbots applies only to a kit that is Borrowed.');
  }
  var location = textOf_(input, 'newPhysicalLocation');
  if (!location || context.dhpcPlaces.indexOf(location) === -1) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'The return must set the physical location to a DHPC storage place.');
  }
  var locError = locationError_(context, location, current.physicalLocation);
  if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
  return movementRecord_(current, { physicalLocation: location, borrowed: false }, input.movementType, input);
}

function planPullOut_(current, input, context) {
  if (hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Pull-out changes the physical location only (section 6.1).');
  }
  var location = textOf_(input, 'newPhysicalLocation');
  if (!location) return failPlan_(current.serialNumber, 'VALIDATION', 'Pull-out needs the new physical location.');
  if (location === current.physicalLocation) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Pull-out needs a different physical location.');
  }
  var locError = locationError_(context, location, current.physicalLocation);
  if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
  return movementRecord_(current, { physicalLocation: location }, input.movementType, input);
}

function planRepairMove_(current, input, context) {
  if (hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A repair move does not change the school or the business partner.');
  }
  var patch = { repairOpen: true };
  if (current.assignedSchool) patch.repairStatus = 'Under Repair';
  if (hasText_(input, 'newPhysicalLocation')) {
    var location = textOf_(input, 'newPhysicalLocation');
    var locError = locationError_(context, location, current.physicalLocation);
    if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
    if (knownName_(context.schools, location) && location !== current.assignedSchool) {
      return failPlan_(current.serialNumber, 'DEFECTIVE_IN_CLASSES', 'A repair move cannot put the kit at a different school.');
    }
    patch.physicalLocation = location;
  }
  var record = movementRecord_(current, patch, input.movementType, input);
  record.writeRepairLog = true;
  return record;
}

function planStopRepair_(current, input, context) {
  if (current.soldOrLeased !== 'Sold') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Repair will not be attempted again is for Sold kits only (section 6.3).');
  }
  if (!current.assignedSchool) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Repair will not be attempted again leaves the kit assigned to its school.');
  }
  if (current.overallCondition !== 'Defective') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Repair will not be attempted again is for a Defective Sold kit.');
  }
  if (hasText_(input, 'newPhysicalLocation') || hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'That movement leaves the school, the business partner, and the location as they are (section 6.3).');
  }
  var record = movementRecord_(current, {
    repairOpen: false,
    overallCondition: 'Defective',
    repairStatus: 'Repair will not be attempted again'
  }, 'Repair will not be attempted again', input);
  record.writeRepairLog = true;
  return record;
}

function planRetirement_(current, input, context) {
  if (hasText_(input, 'newPhysicalLocation') && textOf_(input, 'newPhysicalLocation') !== current.physicalLocation) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Retirement leaves the physical location as it is (section 6.3).');
  }
  if (hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Retirement clears the school and the business partner. Do not send a new assignment.');
  }
  return movementRecord_(current, {
    retired: true,
    assignedSchool: '',
    assignedBusinessPartner: '',
    repairOpen: false,
    borrowed: false
  }, input.movementType, input);
}

function planTransfer_(current, input, context) {
  if (current.borrowed || current.repairOpen) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Return a borrowed kit, or use Repair/maintenance, before a transfer.');
  }
  if (input.endBusinessPartner) {
    // Section 6.3. The closed section 6.1 list has no separate label, so the
    // post stays a transfer and the partner columns show the end.
    if (hasText_(input, 'newAssignedSchool') || hasText_(input, 'newAssignedBusinessPartner')) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'Ending the business partner clears the school and the partner.');
    }
    var storage = textOf_(input, 'newPhysicalLocation');
    if (!storage || context.dhpcPlaces.indexOf(storage) === -1) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'Ending the business partner sets the location to a DHPC storage place in that same post (section 6.3).');
    }
    var storageError = locationError_(context, storage, current.physicalLocation);
    if (storageError) return failPlan_(current.serialNumber, 'VALIDATION', storageError);
    return movementRecord_(current, {
      physicalLocation: storage,
      assignedSchool: '',
      assignedBusinessPartner: '',
      repairOpen: false,
      borrowed: false
    }, input.movementType, input);
  }
  if (hasText_(input, 'newAssignedBusinessPartner') && textOf_(input, 'newAssignedBusinessPartner') !== current.assignedBusinessPartner) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A transfer may change the school. The business partner stays (section 6.1).');
  }
  var patch = {};
  var changed = false;
  if (hasText_(input, 'newAssignedSchool') && textOf_(input, 'newAssignedSchool') !== current.assignedSchool) {
    var school = textOf_(input, 'newAssignedSchool');
    if (!knownName_(context.schools, school)) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'Assigned school "' + school + '" is not a school on PARTNER_MASTER.');
    }
    var schoolError = assignmentError_(context.schools, school, 'Assigned school', current.assignedSchool);
    if (schoolError) return failPlan_(current.serialNumber, 'VALIDATION', schoolError);
    if (current.overallCondition === 'Defective') {
      return failPlan_(current.serialNumber, 'DEFECTIVE_IN_CLASSES', 'A Defective kit cannot be put into classes (section 4.2).');
    }
    patch.assignedSchool = school;
    changed = true;
  }
  if (hasText_(input, 'newPhysicalLocation') && textOf_(input, 'newPhysicalLocation') !== current.physicalLocation) {
    var location = textOf_(input, 'newPhysicalLocation');
    var locError = locationError_(context, location, current.physicalLocation);
    if (locError) return failPlan_(current.serialNumber, 'VALIDATION', locError);
    patch.physicalLocation = location;
    changed = true;
  }
  if (!changed) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A transfer needs a different school or a different physical location.');
  }
  return movementRecord_(current, patch, input.movementType, input);
}

function planRepair_(current, input, context) {
  var outcome = input.outcome;
  if (outcome === 'stopTrying') {
    return planStopRepair_(current, {
      movementType: 'Repair will not be attempted again',
      remarks: input.remarks,
      referenceDocument: input.referenceDocument
    }, context);
  }
  var visit = String(input.visitLocation || '').trim();
  if (!visit) return failPlan_(current.serialNumber, 'VALIDATION', 'A repair visit needs the place where the work happened.');
  var visitError = locationError_(context, visit, current.physicalLocation);
  if (visitError) return failPlan_(current.serialNumber, 'VALIDATION', visitError);
  var office = context.dhpcPlaces.indexOf(visit) !== -1;
  var atAssignedSchool = !!(current.assignedSchool && visit === current.assignedSchool);
  if (outcome === 'succeeded') return planRepairSuccess_(current, input, context, visit, office, atAssignedSchool);
  if (outcome === 'failed') return planRepairFailed_(current, input, visit, office, atAssignedSchool);
  if (outcome === 'leasedTakeOut') return planLeasedTakeOut_(current, input, context, visit, office);
  return failPlan_(current.serialNumber, 'VALIDATION', 'Repair outcome must be succeeded, failed, stopTrying, or leasedTakeOut.');
}

function planRepairSuccess_(current, input, context, visit, office, atAssignedSchool) {
  if (atAssignedSchool) {
    var record = movementRecord_(current, {
      overallCondition: 'Functional',
      repairOpen: false,
      repairStatus: ''
    }, 'Repair/maintenance', input);
    record.writeRepairLog = true;
    return record;
  }
  if (!office) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A successful repair is either at the assigned school or at a DHPC place (section 4.2).');
  }
  if (current.assignedSchool) {
    if (!knownName_(context.locations, current.assignedSchool)) {
      return failPlan_(current.serialNumber, 'VALIDATION', 'The assigned school is not a physical location, so the office repair cannot return the kit there.');
    }
    // DEC-2026-12-09-008: the same transaction returns the kit and logs both places.
    var returned = movementRecord_(current, {
      physicalLocation: current.assignedSchool,
      overallCondition: 'Functional',
      repairOpen: false,
      repairStatus: ''
    }, 'Repair/maintenance', input);
    returned.logPreviousLocation = visit;
    returned.logNewLocation = current.assignedSchool;
    returned.writeRepairLog = true;
    return returned;
  }
  var stayed = movementRecord_(current, {
    physicalLocation: visit,
    overallCondition: 'Functional',
    repairOpen: false,
    repairStatus: ''
  }, 'Repair/maintenance', input);
  stayed.writeRepairLog = true;
  return stayed;
}

function planRepairFailed_(current, input, visit, office, atAssignedSchool) {
  if (!office && !atAssignedSchool) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'A failed repair visit stays at the assigned school or at the DHPC place where it happened.');
  }
  var record = movementRecord_(current, {
    physicalLocation: visit,
    overallCondition: 'Defective',
    repairOpen: true,
    repairStatus: current.assignedSchool ? 'Under Repair' : ''
  }, 'Repair/maintenance', input);
  record.writeRepairLog = true;
  return record;
}

function planLeasedTakeOut_(current, input, context, visit, office) {
  if (current.soldOrLeased !== 'Leased') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Taking a defective serial out is for a Leased kit. A Sold kit uses Repair will not be attempted again (section 6.3).');
  }
  if (current.overallCondition !== 'Defective') {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Only a Defective leased serial is taken out.');
  }
  var storage = String(input.storageLocation || '').trim();
  if (!storage && office) storage = visit;
  if (!storage || context.dhpcPlaces.indexOf(storage) === -1) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'Taking the leased serial out sets its location to a DHPC storage place (section 6.3).');
  }
  var storageError = locationError_(context, storage, current.physicalLocation);
  if (storageError) return failPlan_(current.serialNumber, 'VALIDATION', storageError);
  var record = movementRecord_(current, {
    physicalLocation: storage,
    assignedSchool: '',
    assignedBusinessPartner: '',
    overallCondition: 'Defective',
    repairOpen: false,
    borrowed: false,
    repairStatus: ''
  }, 'Repair/maintenance', input);
  record.writeRepairLog = true;
  record.replacementSerial = false;
  return record;
}

function findActiveKit_(context, kitType, version) {
  if (!kitType || !knownName_(context.kitTypes, kitType)) {
    return { ok: false, message: 'Kit type "' + kitType + '" is not on KIT_TYPE_MASTER.' };
  }
  if (context.kitTypes[kitType] === false) {
    return { ok: false, message: 'Kit type "' + kitType + '" is inactive. New registration cannot use it (section 10.1).' };
  }
  var match = (context.versions || []).filter(function (row) {
    return row.kitType === kitType && row.version === version;
  })[0];
  if (!match) {
    return { ok: false, message: 'Version "' + version + '" is not on VERSION_MASTER for that kit type.' };
  }
  if (match.active === false) {
    return { ok: false, message: 'Version "' + version + '" is inactive. New registration cannot use it (section 10.1).' };
  }
  return { ok: true };
}

function planRegistration_(input, context) {
  var serial = leanbotTextSerial_(input.serialNumber);
  if (!serial.ok) return { ok: false, errors: [serial.error] };
  var acquired = parseAcquisitionDate_(input.acquisitionDate);
  if (!acquired.ok) return failPlan_(serial.serial, 'VALIDATION', acquired.message);
  var sold = input.soldOrLeased;
  if (sold !== 'Sold' && sold !== 'Leased' && sold !== 'N/A') {
    return failPlan_(serial.serial, 'VALIDATION', 'Registration must record Sold or Leased, or N/A, on the kit. N/A is stock that is not sold and not leased, including stock at the DHPC office. It is not inferred from the school or the business partner (section 6.3).');
  }
  var kit = findActiveKit_(context, String(input.kitType || '').trim(), String(input.version || '').trim());
  if (!kit.ok) return failPlan_(serial.serial, 'INACTIVE_KIT', kit.message);
  var location = String(input.physicalLocation || '').trim();
  var school = String(input.assignedSchool || '').trim();
  var partner = String(input.assignedBusinessPartner || '').trim();
  if (location) {
    var locError = locationError_(context, location, '');
    if (locError) return failPlan_(serial.serial, 'VALIDATION', locError);
  }
  if (school) {
    if (!knownName_(context.schools, school)) {
      return failPlan_(serial.serial, 'VALIDATION', 'Assigned school "' + school + '" is not a school on PARTNER_MASTER.');
    }
    var schoolError = assignmentError_(context.schools, school, 'Assigned school', '');
    if (schoolError) return failPlan_(serial.serial, 'VALIDATION', schoolError);
  }
  if (partner) {
    if (!knownName_(context.partners, partner)) {
      return failPlan_(serial.serial, 'VALIDATION', 'Assigned business partner "' + partner + '" is not a business partner on PARTNER_MASTER.');
    }
    var partnerError = assignmentError_(context.partners, partner, 'Assigned business partner', '');
    if (partnerError) return failPlan_(serial.serial, 'VALIDATION', partnerError);
  }
  return {
    ok: true,
    serial: serial.serial,
    patch: {
      serialNumber: serial.serial,
      kitType: String(input.kitType).trim(),
      version: String(input.version).trim(),
      model: input.model || '',
      acquisitionDate: acquired.iso,
      yearArrived: acquired.year,
      acquisitionReference: input.acquisitionReference || '',
      remarks: input.remarks || '',
      soldOrLeased: sold,
      physicalLocation: location,
      assignedSchool: school,
      assignedBusinessPartner: partner,
      overallCondition: 'Incomplete',
      repairOpen: false,
      borrowed: false,
      retired: false,
      repairStatus: ''
    }
  };
}

function normalizeComponentLine_(raw) {
  var source = raw || {};
  var word = source.word !== undefined ? String(source.word).trim() : '';
  if (LEANBOT_UNMAPPED_WORDS.indexOf(word) !== -1) {
    return {
      ok: false,
      error: 'A checking cell that only says ' + word + ' does not choose Fixed or Replaced and does not change stock (section 5.2).'
    };
  }
  var presence = source.presence;
  var functionality = source.functionality;
  var action = source.action;
  if (word) {
    var mapped = LEANBOT_COMPONENT_WORDS[word];
    if (!mapped) return { ok: false, error: 'Component word "' + word + '" is not a section 5.2 value.' };
    presence = mapped.presence;
    functionality = mapped.functionality;
    action = mapped.action;
  }
  presence = presence || '';
  functionality = functionality || '';
  action = action || '';
  if (['Present', 'Missing', 'N/A'].indexOf(presence) === -1) {
    return { ok: false, error: 'Presence must be Present, Missing, or N/A.' };
  }
  if (['Working', 'Defective', 'Not Tested', 'N/A'].indexOf(functionality) === -1) {
    return { ok: false, error: 'Functionality must be Working, Defective, Not Tested, or N/A.' };
  }
  if (['None', 'Fixed', 'Replaced', 'Added', 'Removed'].indexOf(action) === -1) {
    return { ok: false, error: 'Action must be None, Fixed, Replaced, Added, or Removed.' };
  }
  if ((action === 'Fixed' || action === 'Replaced' || action === 'Added') && (presence !== 'Present' || functionality !== 'Working')) {
    return { ok: false, error: action + ' records the part as Present and Working (section 5.2).' };
  }
  if (source.disposed && action !== 'Replaced') {
    return { ok: false, error: 'Disposed follows Replaced, when the old part is thrown away (section 5.2).' };
  }
  var materialId = String(source.materialId || source['Material ID'] || '').trim();
  if (!materialId) return { ok: false, error: 'Each component line needs its Material ID (section 5.2).' };
  return {
    ok: true,
    line: {
      materialId: materialId,
      presence: presence,
      functionality: functionality,
      action: action,
      remarks: source.remarks || '',
      disposed: !!source.disposed
    }
  };
}

function checklistForKit_(context, kitType, version) {
  return (context.checklist || []).filter(function (row) {
    return row.kitType === kitType && row.version === version;
  });
}

function inspectionOutcome_(requiredIds, lines) {
  var byId = {};
  lines.forEach(function (line) { byId[line.materialId] = line; });
  var defective = false;
  var untested = false;
  requiredIds.forEach(function (id) {
    var line = byId[id];
    if (!line) {
      untested = true;
      return;
    }
    if (line.presence === 'Missing' || line.functionality === 'Defective') {
      defective = true;
      return;
    }
    if (line.presence === 'N/A' || line.functionality === 'N/A') return;
    if (line.presence !== 'Present' || line.functionality !== 'Working') untested = true;
  });
  if (defective) return 'Defective';
  if (untested || !requiredIds.length) return 'Incomplete';
  return 'Functional';
}

function stockLinesForComponents_(lines) {
  var stock = [];
  lines.forEach(function (line) {
    if (line.action === 'Replaced') {
      stock.push({ materialId: line.materialId, transactionType: 'Releasing', bucket: 'Usable', quantity: 1, direction: 'decrease', action: 'Replaced' });
      stock.push({ materialId: line.materialId, transactionType: 'Recording newly damaged stock', bucket: 'Damaged', quantity: 1, direction: 'increase', action: 'Replaced' });
      if (line.disposed) {
        stock.push({ materialId: line.materialId, transactionType: 'Damaged stock disposal', bucket: 'Damaged', quantity: 1, direction: 'decrease', action: 'Disposed' });
      }
    } else if (line.action === 'Added') {
      stock.push({ materialId: line.materialId, transactionType: 'Releasing', bucket: 'Usable', quantity: 1, direction: 'decrease', action: 'Added' });
    }
  });
  return stock;
}

function planComponentSet_(current, input, context) {
  var rawLines = input.components || [];
  if (!rawLines.length) return { ok: true, skipped: true };
  var draft = !!input.draft;
  var lines = [];
  var errors = [];
  var seen = {};
  rawLines.forEach(function (raw) {
    var normalized = normalizeComponentLine_(raw);
    if (!normalized.ok) {
      errors.push(leanbotError_(current.serialNumber, 'VALIDATION', normalized.error));
      return;
    }
    if (seen[normalized.line.materialId]) {
      errors.push(leanbotError_(current.serialNumber, 'VALIDATION', 'Material ID ' + normalized.line.materialId + ' is repeated on this inspection.'));
      return;
    }
    seen[normalized.line.materialId] = true;
    lines.push(normalized.line);
  });
  if (errors.length) return { ok: false, errors: errors };
  var config = checklistForKit_(context, current.kitType, current.version);
  if (config.length) {
    var allowed = {};
    config.forEach(function (row) { allowed[row.materialId] = true; });
    lines.forEach(function (line) {
      if (!allowed[line.materialId]) {
        errors.push(leanbotError_(current.serialNumber, 'VALIDATION', 'Material ID ' + line.materialId + ' is not on the checklist for this kit type and version.'));
      }
    });
  }
  if (errors.length) return { ok: false, errors: errors };
  var requiredIds = config.filter(function (row) { return row.required; }).map(function (row) { return row.materialId; });
  var condition = inspectionOutcome_(requiredIds, lines);
  if (!draft && !requiredIds.length) {
    return failPlan_(current.serialNumber, 'VALIDATION', 'KIT_COMPONENT_CONFIG has no required components for this kit type and version, so the inspection cannot be finalized (section 5.1).');
  }
  if (!draft && condition === 'Incomplete') {
    return failPlan_(current.serialNumber, 'INSPECTION_INCOMPLETE', 'This inspection is Incomplete. Save it as a draft. A draft does not overwrite the latest completed inspection (section 5.3).');
  }
  var stock = draft ? [] : stockLinesForComponents_(lines);
  stock.forEach(function (line) {
    if (!context.materialIds || !context.materialIds[line.materialId]) {
      errors.push(leanbotError_(current.serialNumber, 'VALIDATION', 'Material ID ' + line.materialId + ' is not on MATERIALS_MASTER.'));
    }
  });
  if (errors.length) return { ok: false, errors: errors };
  return { ok: true, draft: draft, condition: condition, components: lines, stockLines: stock };
}

function repairAgreesWithInspection_(outcome, condition) {
  if (outcome === 'succeeded' && condition !== 'Functional') {
    return 'A successful repair sets Overall Condition to Functional. The checklist does not.';
  }
  if (outcome !== 'succeeded' && condition === 'Functional') {
    return 'This repair outcome leaves the kit Defective. The checklist says Functional.';
  }
  return '';
}

function foldMaterialBalances_(masterRows, txRows, cancelled) {
  var balances = {};
  (masterRows || []).forEach(function (row) {
    var id = String(row['Material ID'] || '').trim();
    if (!id) return;
    var beginning = Number(row['Beginning Stock']);
    balances[id] = {
      usable: isFinite(beginning) ? beginning : 0,
      damaged: 0,
      unreadAdjustment: false
    };
  });
  (txRows || []).forEach(function (row) {
    var id = String(row['Material ID'] || '').trim();
    if (!id) return;
    var reference = String(row['Transaction Reference'] || '').trim();
    if (cancelled && reference && cancelled[reference]) return;
    // The 2026-12-14 import stored December balances on the master and the
    // earlier releases on the log. Those lines stay in history and are not
    // applied again.
    if (String(row['Processed By'] || '').trim() === 'Historical migration') return;
    if (!balances[id]) balances[id] = { usable: 0, damaged: 0, unreadAdjustment: false };
    applyStoredMaterialTx_(balances[id], row, masterRows);
  });
  return balances;
}

function applyStoredMaterialTx_(balance, row, masterRows) {
  var type = row['Transaction Type'];
  var bucket = row['Stock Bucket'] || '';
  var quantity = Number(row['Quantity']);
  var id = String(row['Material ID'] || '').trim();
  if (!isFinite(quantity)) {
    balance.unreadAdjustment = true;
    return;
  }
  if (type === 'Stock adjustments') {
    if (bucket === 'Usable') balance.usable += quantity;
    else if (bucket === 'Damaged') balance.damaged += quantity;
    else balance.unreadAdjustment = true;
    return;
  }
  if (quantity < 0) {
    balance.unreadAdjustment = true;
    return;
  }
  if (type === 'Opening balances' && bucket === 'Usable') {
    if (!Number(masterBeginning_(masterRows, id))) balance.usable += quantity;
    return;
  }
  if (type === 'Opening balances' && bucket === 'Damaged') {
    balance.damaged += quantity;
    return;
  }
  if ((type === 'Receiving' || type === 'Good-condition returns') && (bucket === 'Usable' || bucket === '')) {
    balance.usable += quantity;
    return;
  }
  if (type === 'Releasing' && bucket === 'Usable') {
    balance.usable -= quantity;
    return;
  }
  if (type === 'Recording newly damaged stock' && bucket === 'Usable') {
    balance.usable -= quantity;
    return;
  }
  if ((type === 'Damaged returns' || type === 'Recording newly damaged stock') && (bucket === 'Damaged' || bucket === '')) {
    balance.damaged += quantity;
    return;
  }
  if (type === 'Damaged stock disposal' && bucket === 'Damaged') {
    balance.damaged -= quantity;
    return;
  }
  balance.unreadAdjustment = true;
}

function masterBeginning_(masterRows, id) {
  var found = (masterRows || []).filter(function (row) {
    return String(row['Material ID'] || '').trim() === id;
  })[0];
  return found ? found['Beginning Stock'] : 0;
}

function stockCoverErrors_(balances, lines) {
  var running = {};
  Object.keys(balances || {}).forEach(function (id) {
    running[id] = { usable: balances[id].usable, damaged: balances[id].damaged };
  });
  var blocked = [];
  lines.forEach(function (line) {
    if (balances[line.materialId] && balances[line.materialId].unreadAdjustment) {
      blocked.push(line.materialId);
    }
    if (!running[line.materialId]) running[line.materialId] = { usable: 0, damaged: 0 };
    var slot = running[line.materialId];
    if (line.bucket === 'Usable' && line.direction === 'decrease') slot.usable -= line.quantity;
    if (line.bucket === 'Damaged' && line.direction === 'increase') slot.damaged += line.quantity;
    if (line.bucket === 'Damaged' && line.direction === 'decrease') slot.damaged -= line.quantity;
  });
  var errors = [];
  blocked.filter(function (id, index, list) { return list.indexOf(id) === index; }).forEach(function (id) {
    errors.push(leanbotError_('', 'NEGATIVE_STOCK', 'Material ' + id + ' has a stock adjustment this posting path does not interpret, so the balance cannot be rechecked (section 7.5).'));
  });
  Object.keys(running).forEach(function (id) {
    if (running[id].usable < 0 || running[id].damaged < 0) {
      errors.push(leanbotError_('', 'NEGATIVE_STOCK', 'Material ' + id + ' would go below zero. Usable stock cannot go below zero (section 5.2).'));
    }
  });
  return errors;
}

var REPAIR_CHECKING_VERSIONS_ = ['V1', 'V2', 'V3'];

var REPAIR_CHECKING_PARTS_ = [
  'Arduino Nano',
  'Left Servo',
  'Right Servo',
  'RGB LEDs',
  'Ultrasonic Sensor HC-SR04',
  'Stepper Motor Left',
  'Stepper Motor Right',
  'IR Sensors (8x) ITR20001/T',
  'Bluetooth Module HC-05',
  'Color & Gesture Sensor APDS-9960',
  'Sound Sensor MAX4466',
  'Gyro Sensor MPU6050',
  'WiFi Module ESP-01S',
  'Soil Moisture Sensor HW-390',
  'Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)',
  'Pulse Oximeter MAX30102',
  'OLED Display SSD1306 128\u00d764 I2C',
  'Motion Detector HC-SR501',
  'IOT Extension',
  'Type C Converter',
  'Download Cable',
  'Red Remover',
  'Power Bank',
  'Main Board',
  'Power Meter',
  'Lithium Battery 3.2V',
  'Power Button'
];

var REPAIR_CHECKING_PART_ALIASES_ = {
  'sound sensor max4466 (a6)': 'Sound Sensor MAX4466',
  'soil moisture sensor hw-390 (a0)': 'Soil Moisture Sensor HW-390',
  'oled display ssd1306 128x64 i2c': 'OLED Display SSD1306 128\u00d764 I2C',
  'battery': 'Lithium Battery 3.2V'
};

function repairCheckingPart_(name) {
  var key = String(name || '').replace(/\u00d7/g, 'x').replace(/\s+/g, ' ').trim().toLowerCase();
  if (REPAIR_CHECKING_PART_ALIASES_[key]) return REPAIR_CHECKING_PART_ALIASES_[key];
  var found = '';
  REPAIR_CHECKING_PARTS_.forEach(function (part) {
    var partKey = part.replace(/\u00d7/g, 'x').replace(/\s+/g, ' ').trim().toLowerCase();
    if (partKey === key) found = part;
  });
  return found;
}

function repairCheckingSummary_(cells, actionRequired, remarks) {
  var parts = [];
  (cells || []).forEach(function (cell) {
    parts.push(cell.component + ': ' + cell.word);
  });
  var text = parts.join('; ');
  var action = String(actionRequired || '').trim();
  var note = String(remarks || '').trim();
  if (action) text = text ? text + '. Action required: ' + action : 'Action required: ' + action;
  if (note) text = text ? text + '. Remarks: ' + note : 'Remarks: ' + note;
  return text;
}

function partWordFromDetail_(row) {
  var source = row || {};
  var action = String(source['Action'] || source.action || '').trim();
  var presence = String(source['Presence'] || source.presence || '').trim();
  var functionality = String(source['Functionality'] || source.functionality || '').trim();
  if (action === 'Fixed' || action === 'Replaced' || action === 'Added' || action === 'Removed') return action;
  if (presence === 'Missing') return 'Missing';
  if (presence === 'N/A') return 'N/A';
  if (functionality === 'Defective') return 'Defective';
  if (functionality === 'Not Tested') return 'Present';
  if (functionality === 'Working') return 'Working';
  if (presence === 'Present') return 'Present';
  return '';
}

function checklistLine_(parts) {
  var missing = [];
  var defective = [];
  var present = 0;
  (parts || []).forEach(function (part) {
    var name = String(part.component || '').trim();
    var word = String(part.word || '').trim();
    if (!name || !word) return;
    if (word === 'Missing' || word === 'Not Present') missing.push(name);
    else if (word === 'Defective' || word === 'Not Working') defective.push(name);
    else if (word !== 'N/A') present += 1;
  });
  var bits = [];
  if (missing.length) bits.push('Missing: ' + missing.join(', '));
  if (defective.length) bits.push('Defective: ' + defective.join(', '));
  if (present) bits.push(present + ' present');
  return bits.join(' · ');
}

function stripCheckingDate_(line) {
  return String(line || '').replace(/^\d{1,2}\/\d{1,2}\/\d{4}:\s*/, '').trim();
}

function parseChecklistLine_(line) {
  var body = stripCheckingDate_(line);
  if (!body) return { parts: [], note: '', action: '', checklist: false };
  var action = '';
  var note = '';
  var actionMark = '. Action required:';
  var remarkMark = '. Remarks:';
  var actionAt = body.indexOf(actionMark);
  if (actionAt !== -1) {
    action = body.slice(actionAt + actionMark.length).trim();
    body = body.slice(0, actionAt).trim();
    var remarkInAction = action.indexOf(remarkMark);
    if (remarkInAction !== -1) {
      note = action.slice(remarkInAction + remarkMark.length).trim();
      action = action.slice(0, remarkInAction).trim();
    }
  } else {
    var remarkAt = body.indexOf(remarkMark);
    if (remarkAt !== -1) {
      note = body.slice(remarkAt + remarkMark.length).trim();
      body = body.slice(0, remarkAt).trim();
    }
  }
  var parts = [];
  body.split(';').forEach(function (piece) {
    var trimmed = piece.trim();
    var at = trimmed.lastIndexOf(': ');
    if (at < 1) return;
    var name = repairCheckingPart_(trimmed.slice(0, at));
    var word = trimmed.slice(at + 2).trim();
    if (!name) return;
    if (!LEANBOT_COMPONENT_WORDS[word] && word !== 'N/A') return;
    parts.push({ component: name, word: word });
  });
  return { parts: parts, note: note, action: action, checklist: parts.length > 0 };
}

function parseChecklistRemark_(text) {
  var parts = [];
  var notes = [];
  var checklist = false;
  String(text || '').split(/\n/).forEach(function (raw) {
    var line = String(raw || '').trim();
    if (!line) return;
    var parsed = parseChecklistLine_(line);
    if (parsed.checklist) {
      checklist = true;
      parts = parts.concat(parsed.parts);
      if (parsed.note) notes.push(parsed.note);
      if (parsed.action) notes.push('Action required: ' + parsed.action);
    } else {
      notes.push(stripCheckingDate_(line));
    }
  });
  return { parts: parts, note: notes.filter(Boolean).join('\n'), checklist: checklist };
}

function checklistView_(parts, humanNote) {
  var line = checklistLine_(parts);
  var note = String(humanNote || '').trim();
  var issue = line || note || '';
  var secondary = note && note !== issue ? note : '';
  var timelineNote = note || line || '';
  var partsLine = line && line !== timelineNote ? line : '';
  return {
    issue: issue,
    note: secondary,
    timelineNote: timelineNote,
    partsLine: partsLine,
    parts: parts || []
  };
}

function shapeCheckingDisplay_(raw, parts) {
  var stored = parts || [];
  var parsed = parseChecklistRemark_(raw);
  var human = parsed.checklist ? parsed.note : (parsed.note || String(raw || '').trim());
  var used = stored.length ? stored : (parsed.checklist ? parsed.parts : []);
  return checklistView_(used, human);
}

function checkingRepairRemark_(dated, update) {
  var note = String(update && update.remarks || '').trim();
  var action = String(update && update.actionRequired || '').trim();
  var bits = [];
  if (note) bits.push(note);
  if (action) bits.push('Action required: ' + action);
  if (!bits.length) return '';
  return dated + ': ' + bits.join('. ');
}

function repairOutcomeCode_(value) {
  var key = String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  var map = {
    'succeeded': 'succeeded',
    'failed': 'failed',
    'stoptrying': 'stopTrying',
    'leasedtakeout': 'leasedTakeOut',
    'repaired (functional)': 'succeeded',
    'failed visit (stays under repair / defective)': 'failed',
    'repair will not be attempted again (sold only)': 'stopTrying',
    'take defective serial out (leased only)': 'leasedTakeOut',
    'inspected': 'inspected'
  };
  return map[key] || '';
}

function checkingInspectionDate_(value, fallback) {
  var text = String(value == null ? '' : value).trim();
  if (!text) return { ok: true, date: fallback || null, iso: '' };
  if (/^\d+(\.\d+)?$/.test(text)) {
    var serial = Number(text);
    if (serial > 20000 && serial < 80000) {
      var utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
      var month = utc.getUTCMonth() + 1;
      var day = utc.getUTCDate();
      text = utc.getUTCFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
    }
  }
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return { ok: false, message: 'Inspection Date must be yyyy-mm-dd.' };
  var year = Number(match[1]);
  var monthNum = Number(match[2]);
  var dayNum = Number(match[3]);
  var date = new Date(year, monthNum - 1, dayNum, 12, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== monthNum - 1 || date.getDate() !== dayNum) {
    return { ok: false, message: 'Inspection Date is not a real date. Use yyyy-mm-dd.' };
  }
  return { ok: true, date: date, iso: match[1] + '-' + match[2] + '-' + match[3] };
}

function parseAcquisitionDate_(value) {
  var text = String(value || '').trim();
  if (/^\d+(\.\d+)?$/.test(text)) {
    var serial = Number(text);
    if (serial > 20000 && serial < 80000) {
      var utc = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
      var y = utc.getUTCFullYear();
      var m = utc.getUTCMonth() + 1;
      var d = utc.getUTCDate();
      text = y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
    }
  }
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return { ok: false, message: 'Acquisition Date is required. Use yyyy-mm-dd.' };
  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { ok: false, message: 'Acquisition Date is not a real date. Use yyyy-mm-dd.' };
  }
  return { ok: true, iso: match[1] + '-' + match[2] + '-' + match[3], year: match[1] };
}

function requiredCheckingParts_(context, kitType, version) {
  var named = (context && context.checklist || []).filter(function (row) {
    return row.kitType === kitType && row.version === version && row.componentName;
  });
  if (named.length) {
    return named.filter(function (row) { return row.required; }).map(function (row) { return row.componentName; });
  }
  if (typeof DHPC_KIT_PARTS !== 'undefined' && DHPC_KIT_PARTS[kitType]) return DHPC_KIT_PARTS[kitType].slice();
  return REPAIR_CHECKING_PARTS_.slice();
}

function repairMasterStatus_(outcome, current) {
  if (outcome === 'succeeded') return 'Fixed';
  if (outcome === 'stopTrying') return 'Repair will not be attempted again';
  if (outcome === 'leasedTakeOut') return 'Taken out';
  if (outcome === 'failed' && current && current.assignedSchool) return 'Under Repair';
  return 'In progress';
}

function checkingCondition_(cells, requiredNames) {
  var names = requiredNames === undefined || requiredNames === null ? REPAIR_CHECKING_PARTS_ : requiredNames;
  var byName = {};
  (cells || []).forEach(function (cell) {
    var name = repairCheckingPart_(cell.component || '');
    if (name) byName[name] = cell;
  });
  var defective = false;
  var incomplete = false;
  names.forEach(function (name) {
    var cell = byName[name];
    var word = cell ? String(cell.word || '').trim() : '';
    if (!word) {
      incomplete = true;
      return;
    }
    if (word === 'Missing' || word === 'Not Present' || word === 'Defective' || word === 'Not Working') {
      defective = true;
      return;
    }
    if (word === 'N/A' || word === 'Working' || word === 'Fixed' || word === 'Replaced' || word === 'Added') return;
    incomplete = true;
  });
  if (defective) return 'Defective';
  if (incomplete) return 'Incomplete';
  return 'Functional';
}

function wideComponentRow_(txn, serial, cells) {
  var row = {
    'Transaction ID / Transaction Reference': txn,
    'Serial Number': serial
  };
  REPAIR_CHECKING_PARTS_.forEach(function (name) { row[name] = ''; });
  (cells || []).forEach(function (cell) {
    var name = repairCheckingPart_(cell.component || cell.componentName || '');
    if (!name) return;
    var word = String(cell.word || partWordFromDetail_(cell) || '').trim();
    if (word) row[name] = word;
  });
  return row;
}

function partsFromWideRow_(row) {
  var source = row || {};
  var parts = [];
  REPAIR_CHECKING_PARTS_.forEach(function (name) {
    var word = String(source[name] || '').trim();
    if (!word) return;
    var mapped = word === 'N/A'
      ? { presence: 'N/A', functionality: 'N/A', action: 'None' }
      : LEANBOT_COMPONENT_WORDS[word];
    if (!mapped) return;
    parts.push({
      component: name,
      word: word,
      presence: mapped.presence,
      functionality: mapped.functionality,
      action: mapped.action
    });
  });
  return parts;
}

function repairStatusFromOutcome_(outcome) {
  if (outcome === 'succeeded') return 'Fixed';
  if (outcome === 'stopTrying') return 'Unrepairable';
  if (outcome === 'leasedTakeOut') return 'Taken out';
  return 'In progress';
}

function planRepairCheckingBulk_(lines) {
  var source = lines || [];
  if (!source.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A checking upload needs at least one Leanbot row.')] };
  }
  var updates = [];
  var errors = [];
  var seen = {};
  source.forEach(function (line, index) {
    var rawSerial = line && line.serialNumber !== undefined ? String(line.serialNumber) : '';
    var serial = leanbotTextSerial_(rawSerial);
    var where = line && line.sourceRow ? 'row ' + line.sourceRow : 'line ' + (index + 1);
    if (!serial.ok) {
      errors.push(leanbotError_(rawSerial, 'VALIDATION', where + ': ' + serial.error.message));
      return;
    }
    if (seen[serial.serial]) {
      errors.push(leanbotError_(serial.serial, 'DUPLICATE_IN_BATCH', where + ': that serial is repeated in this file. Nothing was written.'));
      return;
    }
    seen[serial.serial] = true;
    var version = String(line.version || '').trim();
    if (REPAIR_CHECKING_VERSIONS_.indexOf(version) === -1) {
      errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': Version must be V1, V2, or V3. It is not detected from the serial or the kit.'));
      return;
    }
    var cells = [];
    var cellErrors = false;
    (line.cells || []).forEach(function (cell) {
      var component = repairCheckingPart_(cell && cell.component);
      var word = String(cell && cell.word || '').trim();
      if (!word) return;
      if (!component) {
        var shown = String(cell && cell.component || '').replace(/\s+/g, ' ').trim();
        errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': "' + shown + '" is not a column on the checking template.'));
        cellErrors = true;
        return;
      }
      if (LEANBOT_UNMAPPED_WORDS.indexOf(word) !== -1) {
        errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': ' + component + ' says ' + word + ', which does not choose Fixed or Replaced and does not change stock (section 5.2). The file was not posted.'));
        cellErrors = true;
        return;
      }
      var mapped = word === 'N/A'
        ? { presence: 'N/A', functionality: 'N/A', action: 'None' }
        : LEANBOT_COMPONENT_WORDS[word];
      if (!mapped) {
        errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': "' + word + '" on ' + component + ' is not a section 5.2 value.'));
        cellErrors = true;
        return;
      }
      cells.push({
        component: component,
        word: word,
        presence: mapped.presence,
        functionality: mapped.functionality,
        action: mapped.action
      });
    });
    if (cellErrors) return;
    var outcome = repairOutcomeCode_(line.outcome);
    var visit = String(line.visitLocation || '').trim();
    if (!outcome) {
      errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': Outcome must be one of the dropdown values.'));
      return;
    }
    if (!visit) {
      errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': Visit Location is required.'));
      return;
    }
    var dated = checkingInspectionDate_(line.inspectionDate, null);
    if (!dated.ok) {
      errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': ' + dated.message));
      return;
    }
    var summary = repairCheckingSummary_(cells, line.actionRequired, line.remarks);
    if (!summary) {
      errors.push(leanbotError_(serial.serial, 'VALIDATION', where + ': the row has no part result and no remark, so there is nothing to update.'));
      return;
    }
    updates.push({
      serialNumber: serial.serial,
      version: version,
      inspector: String(line.inspector || '').trim(),
      remarks: String(line.remarks || '').trim(),
      actionRequired: String(line.actionRequired || '').trim(),
      sourceRow: line.sourceRow || '',
      outcome: outcome,
      visitLocation: visit,
      inspectionDate: dated.iso,
      cells: cells,
      summary: summary,
      status: repairStatusFromOutcome_(outcome)
    });
  });
  if (errors.length) return { ok: false, errors: errors };
  return { ok: true, updates: updates };
}

function componentQuantity_(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  var number = Number(value);
  if (!isFinite(number)) return null;
  return Math.round(number * 1000000) / 1000000;
}

function findComponentRow_(rows, name) {
  var index;
  for (index = 0; index < rows.length; index++) {
    if (String(rows[index].values['Component Name'] || '').trim() === name) return rows[index];
  }
  return null;
}

function componentIsInactive_(row) {
  return String(row.values['Active/Inactive'] || '').trim() === 'Inactive';
}

function signedComponentQuantity_(request, name) {
  var quantity = componentQuantity_(request && request.quantity);
  if (quantity === null || quantity === 0) {
    return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'A component quantity change cannot be zero.')] };
  }
  var direction = String(request.direction || '').trim().toLowerCase();
  if (!direction) return { ok: true, quantity: quantity };
  if (direction !== 'increase' && direction !== 'decrease') {
    return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component quantity direction must be increase or decrease.')] };
  }
  if (quantity < 0) {
    return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Send a positive quantity when direction is set.')] };
  }
  return { ok: true, quantity: direction === 'decrease' ? -quantity : quantity };
}

function planComponentStockChange_(request, store) {
  return planComponentStockAgainst_(request, store.listRows('COMPONENT_MASTER'));
}

function planComponentStockAgainst_(request, componentRows) {
  var mode = String(request.mode || request.changeType || request.action || '').trim().toLowerCase();
  if (mode === 'update quantity') mode = 'update';
  if (mode === 'disposal') mode = 'dispose';
  if (mode === 'mark damaged' || mode === 'transfer') mode = 'damage';
  var name = String(request.componentName || request['Component Name'] || '').trim();
  if (!name) return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'Component Name is required.')] };
  var existing = findComponentRow_(componentRows || [], name);
  if (mode === 'create') {
    if (existing) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' is already on COMPONENT_MASTER.')] };
    }
    var opening = componentQuantity_(request.quantity !== undefined && request.quantity !== '' ? request.quantity : request.onHand);
    if (opening === null || opening < 0) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Opening On Hand must be zero or greater.')] };
    }
    var minimum = request.minimum === undefined || request.minimum === '' ? 0 : componentQuantity_(request.minimum);
    if (minimum === null || minimum < 0) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Minimum must be zero or greater.')] };
    }
    var created = {
      'Component Name': name,
      'Category': 'Components',
      'Notes': '',
      'On Hand': opening,
      'Minimum': minimum,
      'Active/Inactive': 'Active'
    };
    var location = String(request.location || request.Location || '').trim();
    if (location) created.Location = location;
    return {
      ok: true,
      masterKeys: ['Component Name', 'Category', 'On Hand', 'Minimum', 'Active/Inactive'],
      create: created,
      logRows: [{
        'Component Name': name,
        'Change Type': 'Opening',
        'Quantity Change': opening,
        'Previous On Hand': '',
        'New On Hand': opening,
        'Remarks': String(request.remarks || '').trim()
      }]
    };
  }
  if (!existing) {
    return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' is not on COMPONENT_MASTER.')] };
  }
  if (mode === 'deactivate') {
    if (componentIsInactive_(existing)) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' is already inactive.')] };
    }
    var held = componentQuantity_(existing.values['On Hand']);
    return {
      ok: true,
      masterKeys: ['Active/Inactive'],
      patch: { rowNumber: existing.rowNumber, values: { 'Active/Inactive': 'Inactive' } },
      logRows: [{
        'Component Name': name,
        'Change Type': 'Deactivate',
        'Quantity Change': 0,
        'Previous On Hand': held === null ? '' : held,
        'New On Hand': held === null ? '' : held,
        'Remarks': String(request.reason || request.remarks || '').trim()
      }]
    };
  }
  if (mode === 'location') {
    return {
      ok: true,
      locationOnly: true,
      patch: { rowNumber: existing.rowNumber, values: { 'Location': String(request.location || '').trim() } },
      logRows: []
    };
  }
  if (mode === 'update') {
    if (componentIsInactive_(existing)) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' is inactive. Quantity was not changed.')] };
    }
    var reason = String(request.reason || '').trim();
    if (!reason) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'A component quantity change requires a reason.')] };
    }
    var signed = signedComponentQuantity_(request, name);
    if (!signed.ok) return signed;
    var bucketName = String(request.stockBucket || request.bucket || '').trim().toLowerCase();
    if (bucketName === 'damaged' && !componentHasUsable_(existing)) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' has no usable quantity. Post an opening usable quantity before changing damaged stock.')] };
    }
    var useDamaged = bucketName === 'damaged';
    var column = useDamaged ? 'Damaged' : (componentHasUsable_(existing) ? 'Usable' : 'On Hand');
    var stored = componentQuantity_(existing.values[column]);
    var prior = stored === null ? 0 : stored;
    var next = Math.round((prior + signed.quantity) * 1000000) / 1000000;
    if (next < 0) {
      return { ok: false, errors: [leanbotError_(name, 'NEGATIVE_STOCK', 'Component ' + name + ' would go below zero. ' + column + ' cannot go below zero.')] };
    }
    var patchValues = {};
    patchValues[column] = next;
    if (column === 'Usable') patchValues['On Hand'] = next;
    return {
      ok: true,
      masterKeys: [column],
      patch: { rowNumber: existing.rowNumber, values: patchValues },
      logRows: [{
        'Component Name': name,
        'Change Type': 'Adjustment',
        'Quantity Change': signed.quantity,
        'Previous On Hand': stored === null ? '' : stored,
        'New On Hand': next,
        'Remarks': reason
      }]
    };
  }
  if (mode === 'dispose' || mode === 'damage') {
    if (componentIsInactive_(existing)) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' is inactive. Quantity was not changed.')] };
    }
    if (!componentHasUsable_(existing)) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component ' + name + ' has no usable quantity. Post an opening usable quantity before this stock change.')] };
    }
    var moveReason = String(request.reason || '').trim();
    if (!moveReason) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'A component quantity change requires a reason.')] };
    }
    var moved = componentQuantity_(request.quantity);
    if (moved === null || moved <= 0) {
      return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'A component quantity change cannot be zero.')] };
    }
    var usableNow = componentQuantity_(existing.values.Usable);
    var damagedStored = componentQuantity_(existing.values.Damaged);
    var damagedNow = damagedStored === null ? 0 : damagedStored;
    if (mode === 'dispose') {
      var damagedAfter = Math.round((damagedNow - moved) * 1000000) / 1000000;
      if (damagedAfter < 0) {
        return { ok: false, errors: [leanbotError_(name, 'NEGATIVE_STOCK', 'Component ' + name + ' would go below zero. Damaged cannot go below zero.')] };
      }
      return {
        ok: true,
        masterKeys: ['Damaged'],
        patch: { rowNumber: existing.rowNumber, values: { 'Damaged': damagedAfter } },
        logRows: [{
          'Component Name': name,
          'Change Type': 'Adjustment',
          'Quantity Change': -moved,
          'Previous On Hand': damagedNow,
          'New On Hand': damagedAfter,
          'Remarks': 'Disposal. ' + moveReason
        }]
      };
    }
    var usableAfter = Math.round((usableNow - moved) * 1000000) / 1000000;
    var damagedUp = Math.round((damagedNow + moved) * 1000000) / 1000000;
    if (usableAfter < 0) {
      return { ok: false, errors: [leanbotError_(name, 'NEGATIVE_STOCK', 'Component ' + name + ' would go below zero. Usable cannot go below zero.')] };
    }
    return {
      ok: true,
      masterKeys: ['Usable', 'On Hand', 'Damaged'],
      patch: {
        rowNumber: existing.rowNumber,
        values: { 'Usable': usableAfter, 'On Hand': usableAfter, 'Damaged': damagedUp }
      },
      logRows: [{
        'Component Name': name,
        'Change Type': 'Adjustment',
        'Quantity Change': -moved,
        'Previous On Hand': usableNow,
        'New On Hand': usableAfter,
        'Remarks': 'Marked damaged. Damaged ' + damagedNow + ' → ' + damagedUp + '. ' + moveReason
      }]
    };
  }
  return { ok: false, errors: [leanbotError_(name, 'VALIDATION', 'Component stock mode must be create, update, deactivate, dispose, or mark damaged.')] };
}

function componentValuesCopy_(values) {
  var next = {};
  Object.keys(values || {}).forEach(function (key) { next[key] = values[key]; });
  return next;
}

function planComponentStockBatch_(lines, componentRows) {
  if (!Array.isArray(lines) || !lines.length) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A component file needs at least one row.')] };
  }
  if (lines.length > 200) {
    return { ok: false, errors: [leanbotError_('', 'VALIDATION', 'A component file can post 200 rows at a time. Split the file and send each part on its own.')] };
  }
  var rows = (componentRows || []).map(function (row) {
    return { rowNumber: row.rowNumber, values: componentValuesCopy_(row.values) };
  });
  var errors = [];
  var logRows = [];
  var creates = [];
  var patchByRow = {};
  lines.forEach(function (line, index) {
    var where = 'Row ' + (line.sourceRow || (index + 2));
    var planned = planComponentStockAgainst_(line, rows);
    if (!planned.ok) {
      (planned.errors || []).forEach(function (error) {
        errors.push(leanbotError_(error.serialNumber || '', error.code || 'VALIDATION', where + ': ' + (error.message || 'Rejected.')));
      });
      return;
    }
    if (planned.create) {
      var pending = { rowNumber: -(creates.length + 1), values: componentValuesCopy_(planned.create) };
      creates.push(pending.values);
      rows.push(pending);
    }
    if (planned.patch) {
      var target = null;
      rows.forEach(function (row) {
        if (row.rowNumber === planned.patch.rowNumber) target = row;
      });
      if (target) {
        Object.keys(planned.patch.values).forEach(function (key) {
          target.values[key] = planned.patch.values[key];
        });
        if (target.rowNumber > 0) {
          if (!patchByRow[target.rowNumber]) patchByRow[target.rowNumber] = {};
          Object.keys(planned.patch.values).forEach(function (key) {
            patchByRow[target.rowNumber][key] = planned.patch.values[key];
          });
        }
      }
    }
    (planned.logRows || []).forEach(function (row) { logRows.push(row); });
  });
  if (errors.length) return { ok: false, errors: errors };
  return {
    ok: true,
    creates: creates,
    patches: Object.keys(patchByRow).map(function (rowNumber) {
      return { rowNumber: Number(rowNumber), values: patchByRow[rowNumber] };
    }),
    logRows: logRows
  };
}

function componentNameForLine_(line, checklist, componentNames) {
  var named = String((line && (line.component || line.componentName)) || '').trim();
  if (named) return named;
  var materialId = String((line && line.materialId) || '').trim();
  if (!materialId) return '';
  if (componentNames[materialId]) return materialId;
  var found = '';
  (checklist || []).forEach(function (row) {
    if (row.materialId === materialId && row.componentName) found = row.componentName;
  });
  return found;
}

function componentRepairEventsFromPlans_(plans, context, store) {
  var componentNames = {};
  store.listRows('COMPONENT_MASTER').forEach(function (row) {
    var name = String(row.values['Component Name'] || '').trim();
    if (name) componentNames[name] = true;
  });
  var events = [];
  (plans || []).forEach(function (item) {
    var components = item.plan && item.plan.components;
    if (!components || components.draft || !components.components) return;
    components.components.forEach(function (line) {
      if (line.action !== 'Replaced' && line.action !== 'Added') return;
      var name = componentNameForLine_(line, context && context.checklist, componentNames);
      if (!name) return;
      events.push({ componentName: name, serial: item.serial, count: 1, action: line.action });
    });
  });
  return events;
}

function componentHasUsable_(row) {
  return !!(row && componentQuantity_(row.values && row.values.Usable) !== null);
}

function planComponentRepairReleases_(store, events, request) {
  var headers = store.headers('COMPONENT_MASTER');
  if (headers.indexOf('On Hand') === -1 && headers.indexOf('Usable') === -1) {
    return { ok: true, logRows: [], patches: [] };
  }
  var rows = store.listRows('COMPONENT_MASTER');
  var needsAck = (events || []).some(function (event) {
    if (event.action !== 'Replaced') return false;
    var row = findComponentRow_(rows, String(event.componentName || '').trim());
    return componentHasUsable_(row);
  });
  if (needsAck && !(request && request.acknowledgeDamaged === true)) {
    return {
      ok: false,
      errors: [leanbotError_('', 'VALIDATION', 'Tick the acknowledgement that replaced components are marked as damaged. Nothing was written.')]
    };
  }
  var errors = [];
  var logRows = [];
  var running = {};
  (events || []).forEach(function (event) {
    var name = String(event.componentName || '').trim();
    if (!name) return;
    var row = findComponentRow_(rows, name);
    if (!row) return;
    if (componentIsInactive_(row)) {
      errors.push(leanbotError_(name, 'VALIDATION', 'Component ' + name + ' is inactive, so this repair was not posted.'));
      return;
    }
    var count = Number(event.count) || 1;
    if (componentHasUsable_(row)) {
      var usableNow = running[name] ? running[name].usable : componentQuantity_(row.values.Usable);
      if (usableNow === null) {
        errors.push(leanbotError_(name, 'VALIDATION', 'Component ' + name + ' has no usable quantity. Post an opening usable quantity before this repair.'));
        return;
      }
      var usableNext = Math.round((usableNow - count) * 1000000) / 1000000;
      if (usableNext < 0) {
        errors.push(leanbotError_(name, 'NEGATIVE_STOCK', 'Component ' + name + ' would go below zero. Usable cannot go below zero.'));
        return;
      }
      var damagedNow = running[name]
        ? running[name].damaged
        : (componentQuantity_(row.values.Damaged) === null ? 0 : componentQuantity_(row.values.Damaged));
      var damagedNext = event.action === 'Replaced'
        ? Math.round((damagedNow + count) * 1000000) / 1000000
        : damagedNow;
      running[name] = {
        rowNumber: row.rowNumber,
        buckets: true,
        usable: usableNext,
        damaged: damagedNext
      };
      logRows.push({
        'Component Name': name,
        'Change Type': 'Repair release',
        'Quantity Change': -count,
        'Previous On Hand': usableNow,
        'New On Hand': usableNext,
        'Remarks': (event.action || 'Replaced') + (event.serial ? ' on ' + event.serial : '') +
          (event.action === 'Replaced' ? '. Damaged ' + damagedNow + ' → ' + damagedNext : '')
      });
      return;
    }
    var stored = running[name] ? running[name].next : componentQuantity_(row.values['On Hand']);
    if (stored === null) return;
    var next = Math.round((stored - count) * 1000000) / 1000000;
    if (next < 0) {
      errors.push(leanbotError_(name, 'NEGATIVE_STOCK', 'Component ' + name + ' would go below zero. On Hand cannot go below zero.'));
      return;
    }
    running[name] = { rowNumber: row.rowNumber, next: next };
    logRows.push({
      'Component Name': name,
      'Change Type': 'Repair release',
      'Quantity Change': -count,
      'Previous On Hand': stored,
      'New On Hand': next,
      'Remarks': event.serial ? (event.action || 'Replaced') + ' on ' + event.serial : ''
    });
  });
  if (errors.length) return { ok: false, errors: errors };
  return {
    ok: true,
    logRows: logRows,
    patches: Object.keys(running).map(function (name) {
      if (running[name].buckets) {
        return {
          rowNumber: running[name].rowNumber,
          onHand: running[name].usable,
          usable: running[name].usable,
          damaged: running[name].damaged
        };
      }
      return { rowNumber: running[name].rowNumber, onHand: running[name].next };
    })
  };
}
