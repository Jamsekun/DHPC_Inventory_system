(function () {
  function urlStorageKey() {
    var cfg = window.DHPC_CONFIG || {};
    return 'dhpc-webapp-url-' + (cfg.env || 'live');
  }
  var USER_KEY = 'dhpc-processed-by';

  // Seeded masters from Plan 01 Phase C. These are the dropdown choices.
  var DHPC_PLACES = ['Black Box A', 'Black Box B', 'Brown Box A', 'James room'];
  var SCHOOLS = [
    'International Christian Academy',
    'MGC New Life Christian Academy',
    'Fortridge Asian School',
    'Merry Sunshine Montessori School',
    'Berean Crosspointe International (BCI)',
    'Miriam College',
    'Gracel Christian College Foundation',
    'Victoria Heights School - Manila',
    'Thy Covenant Montessori School',
    'Harrell Horne Integrated School',
    'The Little Farm House Holistic Education and Development Center',
    'The Manila Times College of Subic',
    'United Christian Academy',
    'Bestlink College of the Philippines',
    'San Lorenzo School of Polomolok',
    "Davao Doctor's College",
    'Harmony Heights Montessori',
    'The College of Maasin',
    'SJC',
    'San Vicente Parochial School',
    'San Beda College Alabang',
    'St. Paul College Pasig'
  ];
  var PARTNERS = [
    'OITC (OPTIMUS)',
    'DHPC (Digital Hub PH Corp)',
    'ACSI (Association of Christian School International)',
    'TGSI (The Gifted Solutions Inc.)'
  ];
  var KIT_TYPES = ['Standard Kit', 'Advanced kit', 'IoT kit'];
  var USERS = ['James Balolong', 'Juis Astronomo', 'Miss Bev'];
  var VERSIONS = ['V1', 'V2', 'V3'];
  var LOCATIONS = DHPC_PLACES.concat(SCHOOLS);

  function fillSelect(select, values) {
    if (!select) return;
    var current = select.value;
    var blank = select.querySelector('option[value=""]');
    var label = blank ? blank.textContent : 'Select...';
    select.innerHTML = '';
    var empty = document.createElement('option');
    empty.value = '';
    empty.textContent = label;
    select.appendChild(empty);
    values.forEach(function (name) {
      var option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
    if (values.indexOf(current) !== -1) select.value = current;
  }

  function fillNamed(form, name, values) {
    if (!form) return;
    fillSelect(form.querySelector('[name="' + name + '"]'), values);
  }

  var regForm = document.getElementById('tx-form-register');
  var moveForm = document.getElementById('tx-form-move');
  var repairForm = document.getElementById('tx-form-repair');

  fillNamed(regForm, 'kitType', KIT_TYPES);
  fillNamed(regForm, 'physicalLocation', LOCATIONS);
  fillNamed(regForm, 'assignedSchool', SCHOOLS);
  fillNamed(regForm, 'assignedBusinessPartner', PARTNERS);
  fillNamed(moveForm, 'newPhysicalLocation', LOCATIONS);
  fillNamed(moveForm, 'newAssignedSchool', SCHOOLS);
  fillNamed(moveForm, 'newAssignedBusinessPartner', PARTNERS);
  fillNamed(repairForm, 'visitLocation', LOCATIONS);
  fillNamed(repairForm, 'storageLocation', DHPC_PLACES);

  var versionSelect = regForm && regForm.querySelector('[name="version"]');
  fillSelect(versionSelect, VERSIONS);

  var urlInput = document.getElementById('tx-webapp-url');
  var userInput = document.getElementById('tx-processed-by');
  var pingBtn = document.getElementById('tx-ping-btn');
  var resultBox = document.getElementById('tx-result');

  if (!urlInput || !userInput || !resultBox) return;

  function applyConfiguredUrl() {
    var cfg = window.DHPC_CONFIG || {};
    var url = cfg.webAppUrl || '';
    if (url) {
      urlInput.value = url;
      localStorage.setItem(urlStorageKey(), url);
    } else {
      urlInput.value = localStorage.getItem(urlStorageKey()) || '';
    }
  }

  applyConfiguredUrl();
  window.addEventListener('dhpc-sheet-target', applyConfiguredUrl);
  fillSelect(userInput, USERS);
  var savedUser = localStorage.getItem(USER_KEY) || '';
  if (USERS.indexOf(savedUser) !== -1) userInput.value = savedUser;
  if (window.DHPC_LOAD_SHEET) window.DHPC_LOAD_SHEET(urlInput.value.trim());

  urlInput.addEventListener('change', function () {
    localStorage.setItem(urlStorageKey(), urlInput.value.trim());
  });
  userInput.addEventListener('change', function () {
    localStorage.setItem(USER_KEY, userInput.value.trim());
  });

  var tabs = document.querySelectorAll('[data-tx-tab]');
  var panels = document.querySelectorAll('[data-tx-panel]');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var target = tab.getAttribute('data-tx-tab');
      tabs.forEach(function (btn) {
        var active = btn === tab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-tx-panel') !== target;
      });
    });
  });

  function showResult(ok, title, detail) {
    resultBox.hidden = false;
    resultBox.className = 'tx-result ' + (ok ? 'tx-result-ok' : 'tx-result-err');
    resultBox.textContent = title + (detail ? '\n' + detail : '');
  }

  function errorText(json) {
    var errors = ((json && json.errors) || []).map(function (error) { return error.message || String(error); });
    return errors.join('\n') || JSON.stringify(json, null, 2);
  }

  function reloadPostedSheet() {
    if (!window.DHPC_LOAD_SHEET) return Promise.resolve({ ok: false });
    if (window.DHPC_LOADING) window.DHPC_LOADING.update('Reading the sheet...', 'Copying deployability and condition');
    return window.DHPC_LOAD_SHEET({ refresh: true, keepPlace: true, quiet: true });
  }

  function postAction(action, data, submitBtn, options) {
    options = options || {};
    var url = urlInput.value.trim();
    if (!url) {
      if (!options.silent) showResult(false, 'Missing Apps Script Web App URL.', 'Paste your /exec URL above before submitting.');
      return Promise.resolve({ ok: false, json: { errors: [{ message: 'Missing Apps Script Web App URL.' }] } });
    }
    if (/script\.googleusercontent\.com|\/macros\/echo/i.test(url) || !/\/exec\/?$/.test(url.split('?')[0])) {
      var urlHint = 'Paste the deployment URL that ends with /exec. In Apps Script open Deploy, then Manage deployments, and copy the Web app URL. Do not copy the address bar after Google redirects to script.googleusercontent.com.';
      if (!options.silent) showResult(false, 'That is not a web app URL.', urlHint);
      return Promise.resolve({ ok: false, json: { errors: [{ message: urlHint }] } });
    }
    var processedBy = userInput.value.trim();
    if (action !== 'ping' && !processedBy) {
      if (!options.silent) showResult(false, 'Missing Processed By.', 'Select a USER_MASTER display name before submitting.');
      return Promise.resolve({ ok: false, json: { errors: [{ message: 'Select a USER_MASTER display name before submitting.' }] } });
    }
    localStorage.setItem(urlStorageKey(), url);
    if (processedBy) localStorage.setItem(USER_KEY, processedBy);

    if (submitBtn) submitBtn.disabled = true;
    if (!options.silent) {
      showResult(true, 'Sending ' + action + '...', '');
      if (window.DHPC_LOADING) window.DHPC_LOADING.show('Sending ' + action + '...', 'Waiting for the Google Sheet');
    }

    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, data: data })
    })
      .then(function (res) {
        return res.text().then(function (text) {
          try {
            return JSON.parse(text);
          } catch (e) {
            throw new Error('Non-JSON response (' + res.status + '): ' + text.slice(0, 200));
          }
        });
      })
      .then(function (json) {
        var ok = !!(json && json.ok);
        var reload = ok && action !== 'ping' && !options.hold ? reloadPostedSheet() : Promise.resolve();
        return reload.then(function () {
          if (!options.silent) {
            if (ok) {
              var ref = json.transactionReference || json.inspectionId || '';
              showResult(true, 'Success' + (ref ? ' (' + ref + ')' : ''), JSON.stringify(json, null, 2));
            } else {
              showResult(false, 'Rejected by sheet validation', JSON.stringify(json, null, 2));
            }
          }
          return { ok: ok, json: json };
        });
      })
      .catch(function (err) {
        var message = String(err && err.message ? err.message : err);
        if (/failed to fetch/i.test(message)) {
          message += '\nThe browser blocked the call. Use the /exec URL from Deploy → Manage deployments, and set Who has access to Anyone.';
        }
        if (!options.silent) showResult(false, 'Request failed', message);
        return { ok: false, json: { errors: [{ message: message }] } };
      })
      .finally(function () {
        if (submitBtn && !options.hold) submitBtn.disabled = false;
        if (!options.silent && window.DHPC_LOADING) window.DHPC_LOADING.hide();
      });
  }

  if (pingBtn) {
    pingBtn.addEventListener('click', function () {
      postAction('ping', {}, pingBtn);
    });
  }

  function formDataObj(form) {
    var fd = new FormData(form);
    var out = {};
    fd.forEach(function (value, key) {
      out[key] = typeof value === 'string' ? value.trim() : value;
    });
    return out;
  }

  if (regForm) {
    regForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(regForm);
      v.processedBy = userInput.value.trim();
      postAction('register', v, regForm.querySelector('button[type="submit"]'));
    });
  }

  if (moveForm) {
    moveForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(moveForm);
      var serials = String(v.serialNumbers || '')
        .split(/[\s,]+/)
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      var endPartner = !!moveForm.querySelector('[name="endBusinessPartner"]').checked;
      var payload = {
        processedBy: userInput.value.trim(),
        movementType: v.movementType,
        transactionDate: v.transactionDate || '',
        lines: serials.map(function (sn) {
          return {
            serialNumber: sn,
            newPhysicalLocation: v.newPhysicalLocation || '',
            newAssignedSchool: v.newAssignedSchool || '',
            newAssignedBusinessPartner: v.newAssignedBusinessPartner || '',
            soldOrLeased: v.soldOrLeased || '',
            endBusinessPartner: endPartner,
            referenceDocument: v.referenceDocument || '',
            remarks: v.remarks || ''
          };
        })
      };
      postAction('move', payload, moveForm.querySelector('button[type="submit"]'));
    });
  }

  if (repairForm) {
    repairForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(repairForm);
      var button = repairForm.querySelector('button[type="submit"]');
      var inspectPayload = {
        processedBy: userInput.value.trim(),
        serialNumber: v.serialNumber,
        inspectionDate: v.inspectionDate || '',
        isDraft: !!repairForm.querySelector('[name="isDraft"]').checked,
        remarks: v.inspectionRemarks || '',
        components: []
      };
      if (v.outcome === 'inspected') {
        inspectPayload.outcome = 'inspected';
        inspectPayload.recordOnly = true;
        postAction('inspect', inspectPayload, button).then(function (inspected) {
          if (button) button.disabled = false;
          if (!inspected.ok) {
            showResult(false, 'The inspection was not saved.', errorText(inspected.json));
            return;
          }
          var inspectionRef = (inspected.json && (inspected.json.transactionReference || inspected.json.inspectionId)) || '';
          showResult(true, 'Inspection saved.', inspectionRef);
        });
        return;
      }
      var repairPayload = {
        processedBy: userInput.value.trim(),
        lines: [{
          serialNumber: v.serialNumber,
          outcome: v.outcome,
          visitLocation: v.visitLocation || '',
          storageLocation: v.storageLocation || '',
          referenceDocument: v.referenceDocument || '',
          remarks: v.repairRemarks || ''
        }]
      };
      if (button) button.disabled = true;
      postAction('inspect', inspectPayload, null, { silent: true, hold: true }).then(function (inspected) {
        if (!inspected.ok) {
          if (button) button.disabled = false;
          showResult(false, 'The inspection was not saved, so the repair was not sent.', errorText(inspected.json));
          return;
        }
        var inspectionRef = (inspected.json && (inspected.json.transactionReference || inspected.json.inspectionId)) || '';
        postAction('repair', repairPayload, null, { silent: true, hold: true }).then(function (repaired) {
          reloadPostedSheet().then(function () {
            if (button) button.disabled = false;
            if (!repaired.ok) {
              showResult(false, 'The inspection was saved' + (inspectionRef ? ' (' + inspectionRef + ')' : '') + '. The repair was not.', errorText(repaired.json));
              return;
            }
            var repairRef = (repaired.json && repaired.json.transactionReference) || '';
            showResult(true, 'Inspection and repair saved.', [inspectionRef, repairRef].filter(Boolean).join('\n'));
          });
        });
      });
    });
  }

  var stockForm = document.getElementById('tx-form-stock');
  var MATERIAL_TYPE_HELP = {
    'Receiving': 'Adds the quantity to usable stock.',
    'Releasing': 'Subtracts the quantity from usable stock. A release is used up. It is not a loan.',
    'Good-condition returns': 'Adds the quantity to usable stock.',
    'Damaged returns': 'Adds the quantity to damaged stock. Damaged stock is not usable.',
    'Recording newly damaged stock': 'Adds the quantity to damaged stock. If it came out of usable storage, that same quantity is also subtracted from usable stock.',
    'Damaged stock disposal': 'Subtracts the quantity from damaged stock.',
    'Stock adjustments': 'Increases or decreases the usable or damaged bucket you choose. A reason is required. The count cannot go below zero.',
    'Opening balances': 'Records the starting usable or damaged quantity once. A usable opening is also Beginning Stock.'
  };
  var MATERIAL_UOMS = ['Boxes', 'pieces', 'sets', 'packs', 'rolls', 'meters', 'liters'];

  function stockItems(category) {
    var inventory = (window.DHPC_DATA && window.DHPC_DATA.inventory) || [];
    return inventory.filter(function (item) { return item.category === category; });
  }

  function keepSelect(select, values, labelOf) {
    if (!select) return;
    var current = select.value;
    select.innerHTML = '';
    var empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Select...';
    select.appendChild(empty);
    values.forEach(function (item) {
      var option = document.createElement('option');
      option.value = item.value;
      option.textContent = labelOf(item);
      select.appendChild(option);
    });
    var matched = values.some(function (item) { return item.value === current; });
    if (matched) select.value = current;
  }

  function materialChoices() {
    return stockItems('Materials').map(function (item) {
      return { value: item.id, name: item.name };
    });
  }

  function materialLabel(item) {
    return item.name && item.value && item.name !== item.value ? item.name + ' (' + item.value + ')' : (item.name || item.value);
  }

  function uomChoices() {
    var seen = {};
    MATERIAL_UOMS.forEach(function (name) { seen[name] = true; });
    stockItems('Materials').forEach(function (item) {
      if (item.uom) seen[item.uom] = true;
    });
    return Object.keys(seen).map(function (name) { return { value: name, name: name }; });
  }

  function locationChoices() {
    var source = document.querySelector('#tx-form-register [name="physicalLocation"]');
    var values = [];
    if (!source) return values;
    var i;
    for (i = 0; i < source.options.length; i++) {
      if (source.options[i].value) values.push({ value: source.options[i].value, name: source.options[i].textContent });
    }
    return values;
  }

  function fillStockForms() {
    if (!stockForm) return;
    keepSelect(stockForm.querySelector('[name="materialId"]'), materialChoices(), materialLabel);
    keepSelect(stockForm.querySelector('[name="existingComponent"]'), stockItems('Components').map(function (item) {
      return { value: item.name, name: item.name };
    }), function (item) { return item.name; });
    keepSelect(stockForm.querySelector('[name="materialUom"]'), uomChoices(), function (item) { return item.name; });
    keepSelect(stockForm.querySelector('[name="materialLocation"]'), locationChoices(), function (item) { return item.name; });
  }

  function syncStockForm() {
    if (!stockForm) return;
    var kind = stockForm.querySelector('[name="stockKind"]').value;
    var mode = stockForm.querySelector('[name="mode"]').value;
    var action = stockForm.querySelector('[name="materialAction"]').value;
    var type = stockForm.querySelector('[name="transactionType"]').value;
    var componentOn = {
      'new-name': mode === 'create',
      existing: mode !== 'create',
      quantity: mode === 'create' || mode === 'update',
      minimum: mode === 'create',
      direction: mode === 'update',
      reason: mode === 'update' || mode === 'deactivate'
    };
    var materialOn = {
      existing: action !== 'create',
      name: action === 'create' || action === 'edit',
      uom: action === 'create' || action === 'edit',
      minimum: action === 'create' || action === 'edit',
      location: action === 'create' || action === 'edit',
      opening: action === 'create',
      type: action === 'stock',
      help: action === 'stock',
      quantity: action === 'stock',
      counterparty: action === 'stock',
      bucket: action === 'stock' && (type === 'Stock adjustments' || type === 'Opening balances'),
      direction: action === 'stock' && type === 'Stock adjustments',
      storage: action === 'stock' && type === 'Recording newly damaged stock',
      similar: action === 'create' || action === 'edit',
      reason: action === 'deactivate' || action === 'edit' || (action === 'stock' && type === 'Stock adjustments')
    };
    stockForm.querySelectorAll('[data-stock-kind]').forEach(function (node) {
      var matchesKind = node.getAttribute('data-stock-kind') === kind;
      var extra = true;
      if (matchesKind && kind === 'Components' && node.hasAttribute('data-component-extra')) {
        extra = !!componentOn[node.getAttribute('data-component-extra')];
      }
      if (matchesKind && kind === 'Materials' && node.hasAttribute('data-material-extra')) {
        extra = !!materialOn[node.getAttribute('data-material-extra')];
      }
      node.hidden = !(matchesKind && extra);
    });
    var help = document.getElementById('material-type-help');
    if (help) help.textContent = MATERIAL_TYPE_HELP[type] || '';
    stockForm.querySelector('[name="componentName"]').required = kind === 'Components' && mode === 'create';
    stockForm.querySelector('[name="existingComponent"]').required = kind === 'Components' && mode !== 'create';
    stockForm.querySelector('[name="quantity"]').required = kind === 'Components' && (mode === 'create' || mode === 'update');
    stockForm.querySelector('[name="reason"]').required = kind === 'Components' && mode === 'update';
    stockForm.querySelector('[name="materialId"]').required = kind === 'Materials' && action !== 'create';
    stockForm.querySelector('[name="materialName"]').required = kind === 'Materials' && action === 'create';
    stockForm.querySelector('[name="materialUom"]').required = kind === 'Materials' && action === 'create';
    stockForm.querySelector('[name="stockQuantity"]').required = kind === 'Materials' && action === 'stock';
    stockForm.querySelector('[name="materialReason"]').required = kind === 'Materials' && action === 'stock' && type === 'Stock adjustments';
    var componentReason = stockForm.querySelector('[name="reason"]').parentNode.querySelector('span');
    if (componentReason) componentReason.textContent = mode === 'update' ? 'Reason *' : 'Reason';
    var materialReason = stockForm.querySelector('[name="materialReason"]').parentNode.querySelector('span');
    if (materialReason) materialReason.textContent = (action === 'stock' && type === 'Stock adjustments') ? 'Reason *' : 'Reason';
  }

  fillStockForms();
  syncStockForm();
  var priorApplySheet = window.DHPC_APPLY_SHEET;
  window.DHPC_APPLY_SHEET = function (next) {
    if (priorApplySheet) priorApplySheet(next);
    if (next) window.DHPC_DATA = next;
    fillStockForms();
    if (window.DHPC_STOCK_CARD) window.DHPC_STOCK_CARD.refresh();
  };

  if (stockForm) {
    ['stockKind', 'mode', 'materialAction', 'transactionType'].forEach(function (name) {
      stockForm.querySelector('[name="' + name + '"]').addEventListener('change', syncStockForm);
    });
    stockForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(stockForm);
      var button = stockForm.querySelector('button[type="submit"]');
      if (v.stockKind === 'Components') {
        var payload = {
          processedBy: userInput.value.trim(),
          mode: v.mode,
          componentName: v.mode === 'create' ? v.componentName : v.existingComponent,
          remarks: v.remarks || ''
        };
        if (v.mode === 'create') {
          payload.quantity = v.quantity;
          payload.minimum = v.minimum || '';
        }
        if (v.mode === 'update') {
          payload.quantity = v.quantity;
          payload.direction = v.direction;
          payload.reason = v.reason || '';
        }
        if (v.mode === 'deactivate') payload.reason = v.reason || '';
        postAction('componentStock', payload, button);
        return;
      }
      var line = {
        action: v.materialAction,
        materialId: v.materialId || '',
        materialName: v.materialName || '',
        unitOfMeasurement: v.materialUom || '',
        minimum: v.materialMinimum || '',
        locationId: v.materialLocation || '',
        openingQuantity: v.openingQuantity || '',
        transactionType: v.transactionType || '',
        quantity: v.stockQuantity || '',
        stockBucket: v.stockBucket || '',
        direction: v.stockDirection || '',
        counterparty: v.counterparty || '',
        reason: v.materialReason || '',
        remarks: v.remarks || '',
        fromStorage: !!(stockForm.querySelector('[name="fromStorage"]') && stockForm.querySelector('[name="fromStorage"]').checked),
        allowSimilar: !!(stockForm.querySelector('[name="allowSimilar"]') && stockForm.querySelector('[name="allowSimilar"]').checked)
      };
      var actionName = v.materialAction === 'stock' ? 'materials' : 'materialMaster';
      var data = v.materialAction === 'stock'
        ? { processedBy: userInput.value.trim(), lines: [line] }
        : line;
      if (v.materialAction !== 'stock') data.processedBy = userInput.value.trim();
      postAction(actionName, data, button);
    });
  }

  function selectValues(form, name) {
    var select = form && form.querySelector('[name="' + name + '"]');
    if (!select) return [];
    var values = [];
    var i;
    for (i = 0; i < select.options.length; i++) {
      if (select.options[i].value) values.push(select.options[i].value);
    }
    return values;
  }

  function downloadBytes(filename, bytes) {
    var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function showBulk(id, ok, message) {
    var notice = document.getElementById(id);
    if (!notice) return;
    notice.hidden = false;
    notice.className = 'notice' + (ok ? '' : ' tx-result-err');
    notice.textContent = message;
  }

  function hideBulk(id) {
    var notice = document.getElementById(id);
    if (!notice) return;
    notice.hidden = true;
    notice.textContent = '';
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(new Uint8Array(reader.result)); };
      reader.onerror = function () { reject(reader.error || new Error('The file could not be read.')); };
      reader.readAsArrayBuffer(file);
    });
  }

  function asDate(value) {
    var text = String(value || '').trim();
    if (!text) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    var slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
    if (slash) {
      var day = ('0' + slash[1]).slice(-2);
      var month = ('0' + slash[2]).slice(-2);
      return slash[3] + '-' + month + '-' + day;
    }
    if (/^\d+(\.\d+)?$/.test(text)) {
      var serial = Number(text);
      if (serial > 20000 && serial < 80000) {
        var utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
        return utc.toISOString().slice(0, 10);
      }
    }
    return text;
  }

  function inList(value, list) {
    return !value || list.indexOf(value) !== -1;
  }

  function formatDuration(ms) {
    var total = Math.max(0, Math.round(ms / 1000));
    var minutes = Math.floor(total / 60);
    var seconds = total % 60;
    return minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
  }

  function batchSummary(json) {
    var added = (json && json.added) || [];
    var skipped = (json && json.skipped) || [];
    var lines = ['Added ' + added.length + (added.length ? ': ' + added.join(', ') : '.')];
    skipped.forEach(function (row) {
      lines.push('Skipped ' + (row.serial || '(blank)') + ': ' + (row.reason || 'Rejected.'));
    });
    return lines.join('\n');
  }

  function postRegisterBatch(rows, button, noticeId) {
    var size = 200;
    var chunks = [];
    var index;
    for (index = 0; index < rows.length; index += size) chunks.push(rows.slice(index, index + size));
    var added = [];
    var skipped = [];
    var chunkIndex = 0;
    var started = Date.now();
    var timer = setInterval(function () {
      var sent = Math.min(rows.length, chunkIndex * size);
      var clock = formatDuration(Date.now() - started);
      var msg = 'Sending ' + rows.length + ' rows' + (chunks.length > 1 ? ' (' + sent + ' sent)' : '') + '. ' + clock;
      showBulk(noticeId, true, msg);
      showResult(true, 'Sending registration batch', clock);
      if (window.DHPC_LOADING) window.DHPC_LOADING.update('Uploading registration file...', msg);
    }, 1000);
    if (button) button.disabled = true;
    return new Promise(function (resolve, reject) {
      function finish(ok, title, detail) {
        clearInterval(timer);
        function done() {
          if (button) button.disabled = false;
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          hideBulk(noticeId);
          showResult(ok, title, detail);
          resolve();
        }
        if (ok || chunkIndex > 0) reloadPostedSheet().then(done, done);
        else done();
      }
      function next() {
        if (chunkIndex >= chunks.length) {
          finish(true, 'Registration batch finished in ' + formatDuration(Date.now() - started), batchSummary({ added: added, skipped: skipped }));
          return;
        }
        var startRow = chunkIndex * size + 1;
        var endRow = startRow + chunks[chunkIndex].length - 1;
        var clock = formatDuration(Date.now() - started);
        showResult(true, 'Sending rows ' + startRow + '–' + endRow + ' of ' + rows.length, clock);
        if (window.DHPC_LOADING) window.DHPC_LOADING.show('Uploading registration file...', 'Sending rows ' + startRow + '–' + endRow + ' of ' + rows.length + ' · ' + clock);
        postAction('registerBatch', {
          processedBy: userInput.value.trim(),
          rows: chunks[chunkIndex]
        }, null, { silent: true, hold: true }).then(function (result) {
          if (!result.ok) {
            var earlier = chunkIndex > 0 ? 'Earlier batches were already sent.' : 'Nothing was sent.';
            finish(false, 'Stopped after ' + formatDuration(Date.now() - started) + '. ' + earlier, errorText(result.json));
            return;
          }
          added = added.concat((result.json && result.json.added) || []);
          skipped = skipped.concat((result.json && result.json.skipped) || []);
          chunkIndex += 1;
          next();
        }).catch(reject);
      }
      next();
    });
  }

  function postQueue(items, button, label, noticeId) {
    var index = 0;
    var saved = [];
    var started = Date.now();
    if (button) button.disabled = true;
    var timer = setInterval(function () {
      var clock = formatDuration(Date.now() - started);
      var msg = 'Sending ' + label + ' ' + (index + 1) + ' of ' + items.length + ' · ' + clock;
      showBulk(noticeId, true, 'Sending ' + items.length + ' ' + label + (items.length === 1 ? '' : 's') + '. ' + clock);
      showResult(true, 'Sending ' + label + ' ' + (index + 1) + ' of ' + items.length, clock);
      if (window.DHPC_LOADING) window.DHPC_LOADING.update('Uploading ' + label + ' file...', msg);
    }, 1000);
    function stop(ok, title, detail) {
      clearInterval(timer);
      function done() {
        if (button) button.disabled = false;
        if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
        hideBulk(noticeId);
        showResult(ok, title, detail || '');
      }
      if (ok || index > 0) reloadPostedSheet().then(done, done);
      else done();
    }
    function next() {
      if (index >= items.length) {
        stop(true, 'Uploaded ' + items.length + ' ' + label + ' in ' + formatDuration(Date.now() - started) + '.', saved.join('\n'));
        return;
      }
      var current = index + 1;
      var clock = formatDuration(Date.now() - started);
      showBulk(noticeId, true, 'Sending ' + label + ' ' + current + ' of ' + items.length + '. ' + clock);
      showResult(true, 'Sending ' + label + ' ' + current + ' of ' + items.length, clock);
      if (window.DHPC_LOADING) window.DHPC_LOADING.show('Uploading ' + label + ' file...', 'Sending ' + label + ' ' + current + ' of ' + items.length + ' · ' + clock);
      postAction(items[index].action, items[index].data, null, { silent: true, hold: true }).then(function (result) {
        if (!result.ok) {
          var earlier = index > 0 ? 'Earlier rows were already sent.' : 'Nothing was sent.';
          stop(false, 'Stopped at ' + label + ' ' + current + ' after ' + formatDuration(Date.now() - started) + '. ' + earlier, errorText(result.json));
          return;
        }
        var ref = result.json && (result.json.transactionReference || result.json.inspectionId);
        saved.push(label + ' ' + current + (ref ? ': ' + ref : ': saved'));
        index += 1;
        next();
      });
    }
    next();
  }

  function acquisitionDateOf(value) {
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
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return match[1] + '-' + match[2] + '-' + match[3];
  }

  function bindUpload(buttonId, inputId, noticeId, filename, spec, toItems, downloadNote) {
    var button = document.getElementById(buttonId);
    var input = document.getElementById(inputId);
    if (button) {
      button.addEventListener('click', function (event) {
        if (typeof downloadNote === 'function') {
          event.preventDefault();
          var builtDownload;
          try {
            builtDownload = downloadNote();
          } catch (err) {
            showBulk(noticeId, false, 'The template could not be built.');
            return;
          }
          if (!builtDownload || !builtDownload.ok) {
            showBulk(noticeId, false, (builtDownload && builtDownload.message) || 'The template could not be built.');
            return;
          }
          downloadBytes(builtDownload.filename, builtDownload.bytes);
          showBulk(noticeId, true, builtDownload.note);
          return;
        }
        showBulk(noticeId, true, downloadNote || ('Downloaded ' + filename + '. Fill one row per Leanbot. Use the dropdowns. Leave unused rows blank. Then upload the file.'));
      });
    }
    if (!input) return;
    input.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file || !window.DHPC_SHEETS) return;
      if (window.DHPC_LOADING) window.DHPC_LOADING.show('Reading file...', file.name || '');
      readFile(file).then(function (bytes) {
        return window.DHPC_SHEETS.parse(bytes).then(function (parsed) {
        if (!parsed.ok) {
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          showBulk(noticeId, false, 'Nothing was sent.\n' + (parsed.errors || []).join('\n'));
          return;
        }
        var built = toItems(parsed.rows, bytes, parsed.headers || []);
        if (!built.ok) {
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          showBulk(noticeId, false, 'Nothing was sent.\n' + built.errors.join('\n'));
          return;
        }
        var listed = built.rows || built.items || [];
        var count = built.count != null ? built.count : listed.length;
        if (!urlInput.value.trim()) {
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          showBulk(noticeId, false, 'Read ' + count + ' ' + (count === 1 ? 'row' : 'rows') + '. The Google Sheet was not written. Paste the web app URL first.');
          return;
        }
        if (!userInput.value.trim()) {
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          showBulk(noticeId, false, 'Read the file. Select a USER_MASTER display name before uploading.');
          return;
        }
        showBulk(noticeId, true, 'Sending ' + count + ' ' + (count === 1 ? 'row' : 'rows') + '. 0:00');
        if (window.DHPC_LOADING) window.DHPC_LOADING.update('Uploading file...', 'Sending ' + count + ' ' + (count === 1 ? 'row' : 'rows') + ' · 0:00');
        if (built.batchAction) {
          postAction(built.batchAction, {
            processedBy: userInput.value.trim(),
            clientSubmissionId: built.submissionId || '',
            lines: built.rows
          }, null, { silent: true, hold: true }).then(function (result) {
            function showUpload() {
              if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
              if (!result.ok) {
                showBulk(noticeId, false, 'Nothing was written.\n' + errorText(result.json));
                showResult(false, 'Nothing was written.', errorText(result.json));
                return;
              }
              hideBulk(noticeId);
              var json = result.json || {};
              var ref = json.transactionReference ? ' (' + json.transactionReference + ')' : '';
              var names = (json.materialIds || json.componentNames || []).join(', ');
              var title = json.replayed ? 'This file was already posted' + ref + '.' : 'Uploaded ' + count + ' ' + (count === 1 ? 'row' : 'rows') + ref + '.';
              showResult(true, title, names);
            }
            if (result.ok) reloadPostedSheet().then(showUpload, showUpload);
            else showUpload();
          });
          return;
        }
        if (built.batch) return postRegisterBatch(built.rows, input, noticeId);
        postQueue(built.items, input, built.label, noticeId);
        });
      }).catch(function (err) {
        if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
        var message = String(err && err.message ? err.message : err);
        if (!message || /is not defined/.test(message)) message = 'The Excel file could not be read.';
        showBulk(noticeId, false, 'Nothing was sent.\n' + message);
      });
    });
  }

  bindUpload('register-template-btn', 'register-upload', 'register-bulk-notice', 'leanbot-register-template.xlsx', function () {
    return {
      sheetName: 'Register',
      columns: [
        { header: 'Serial Number' },
        { header: 'Kit Type', list: selectValues(regForm, 'kitType') },
        { header: 'Version', list: selectValues(regForm, 'version') },
        { header: 'Acquisition Date' },
        { header: 'Sold or Leased', list: selectValues(regForm, 'soldOrLeased') },
        { header: 'Physical Location', list: selectValues(regForm, 'physicalLocation') },
        { header: 'Assigned School', list: selectValues(regForm, 'assignedSchool') },
        { header: 'Assigned Business Partner', list: selectValues(regForm, 'assignedBusinessPartner') },
        { header: 'Remarks' }
      ],
      notes: [
        'One row is one new Leanbot. Leave unused rows blank.',
        'Serial Number cells are text. Type 000000 with the zeros. Do not let Excel turn it into 0.',
        'Kit Type, Version, Sold or Leased, location, school, and partner use the dropdowns.',
        'Acquisition Date is required. Type yyyy-mm-dd, such as 2026-03-15.',
        'Version must be V1, V2, or V3.',
        'Sold or Leased must be Sold, Leased, or N/A.',
        'Do not add a column.'
      ]
    };
  }, function (rows) {
    var kits = selectValues(regForm, 'kitType');
    var versions = selectValues(regForm, 'version');
    var sales = selectValues(regForm, 'soldOrLeased');
    var places = selectValues(regForm, 'physicalLocation');
    var schools = selectValues(regForm, 'assignedSchool');
    var partners = selectValues(regForm, 'assignedBusinessPartner');
    var errors = [];
    var items = [];
    rows.forEach(function (row, index) {
      var line = index + 2;
      var serial = row['Serial Number'] || '';
      var kit = row['Kit Type'] || '';
      var version = row['Version'] || '';
      var acquisitionDate = acquisitionDateOf(row['Acquisition Date']);
      var sale = row['Sold or Leased'] || '';
      if (!serial) errors.push('Row ' + line + ': Serial Number is required.');
      if (!kit) errors.push('Row ' + line + ': Kit Type is required.');
      else if (!inList(kit, kits)) errors.push('Row ' + line + ': Kit Type must be a dropdown value.');
      if (!version) errors.push('Row ' + line + ': Version is required.');
      else if (!inList(version, versions)) errors.push('Row ' + line + ': Version must be V1, V2, or V3.');
      if (!acquisitionDate) errors.push('Row ' + line + ': Acquisition Date is required. Use yyyy-mm-dd, such as 2026-03-15.');
      if (!sale) errors.push('Row ' + line + ': Sold or Leased is required.');
      else if (!inList(sale, sales)) errors.push('Row ' + line + ': Sold or Leased must be Sold, Leased, or N/A.');
      if (!inList(row['Physical Location'], places)) errors.push('Row ' + line + ': Physical Location must be a dropdown value.');
      if (!inList(row['Assigned School'], schools)) errors.push('Row ' + line + ': Assigned School must be a dropdown value.');
      if (!inList(row['Assigned Business Partner'], partners)) errors.push('Row ' + line + ': Assigned Business Partner must be a dropdown value.');
      items.push({
        serialNumber: serial,
        kitType: kit,
        version: version,
        acquisitionDate: acquisitionDate || '',
        soldOrLeased: sale,
        physicalLocation: row['Physical Location'] || '',
        assignedSchool: row['Assigned School'] || '',
        assignedBusinessPartner: row['Assigned Business Partner'] || '',
        remarks: row['Remarks'] || ''
      });
    });
    if (errors.length) return { ok: false, errors: errors };
    return { ok: true, batch: true, rows: items, label: 'registration', count: items.length };
  });

  bindUpload('move-template-btn', 'move-upload', 'move-bulk-notice', 'leanbot-movement-template.xlsx', function () {
    return {
      sheetName: 'Movement',
      columns: [
        { header: 'Movement Type', list: selectValues(moveForm, 'movementType') },
        { header: 'Serial Number' },
        { header: 'Transaction Date' },
        { header: 'New Physical Location', list: selectValues(moveForm, 'newPhysicalLocation') },
        { header: 'New Assigned School', list: selectValues(moveForm, 'newAssignedSchool') },
        { header: 'New Assigned Business Partner', list: selectValues(moveForm, 'newAssignedBusinessPartner') },
        { header: 'Sold or Leased', list: selectValues(moveForm, 'soldOrLeased') },
        { header: 'End business partner', list: ['Yes', 'No'] },
        { header: 'Reference Document' },
        { header: 'Remarks' }
      ],
      notes: [
        'One row is one Leanbot. Leave unused rows blank.',
        'Movement type, location, school, partner, Sold or Leased, and End business partner use the dropdowns.',
        'Sold or Leased is for Delivery. A delivery away from a DHPC place must be Sold or Leased. A delivery back to a DHPC place may be N/A. Leave it blank on other movements.',
        'Type the date as yyyy-mm-dd. A blank date is allowed.',
        'End business partner Yes clears the school and the partner and moves the Leanbot to DHPC storage.',
        'Rows with the same movement type and the same date are sent together.',
        'Do not add a column.'
      ]
    };
  }, function (rows) {
    var types = selectValues(moveForm, 'movementType');
    var places = selectValues(moveForm, 'newPhysicalLocation');
    var schools = selectValues(moveForm, 'newAssignedSchool');
    var partners = selectValues(moveForm, 'newAssignedBusinessPartner');
    var errors = [];
    var groups = [];
    var indexOf = {};
    rows.forEach(function (row, index) {
      var line = index + 2;
      var type = row['Movement Type'] || '';
      var serial = row['Serial Number'] || '';
      var date = asDate(row['Transaction Date'] || '');
      var end = row['End business partner'] || '';
      if (!type) errors.push('Row ' + line + ': Movement Type is required.');
      else if (!inList(type, types)) errors.push('Row ' + line + ': Movement Type must be a dropdown value.');
      if (!serial) errors.push('Row ' + line + ': Serial Number is required.');
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('Row ' + line + ': Transaction Date must be yyyy-mm-dd.');
      if (end && end !== 'Yes' && end !== 'No') errors.push('Row ' + line + ': End business partner must be Yes or No.');
      if (!inList(row['New Physical Location'], places)) errors.push('Row ' + line + ': New Physical Location must be a dropdown value.');
      if (!inList(row['New Assigned School'], schools)) errors.push('Row ' + line + ': New Assigned School must be a dropdown value.');
      if (!inList(row['New Assigned Business Partner'], partners)) errors.push('Row ' + line + ': New Assigned Business Partner must be a dropdown value.');
      var sale = row['Sold or Leased'] || '';
      if (sale && !inList(sale, selectValues(moveForm, 'soldOrLeased'))) errors.push('Row ' + line + ': Sold or Leased must be Sold, Leased, or N/A.');
      var key = type + '\n' + date;
      if (indexOf[key] == null) {
        indexOf[key] = groups.length;
        groups.push({
          action: 'move',
          data: {
            processedBy: userInput.value.trim(),
            movementType: type,
            transactionDate: date,
            lines: []
          }
        });
      }
      groups[indexOf[key]].data.lines.push({
        serialNumber: serial,
        newPhysicalLocation: row['New Physical Location'] || '',
        newAssignedSchool: row['New Assigned School'] || '',
        newAssignedBusinessPartner: row['New Assigned Business Partner'] || '',
        soldOrLeased: sale,
        endBusinessPartner: end === 'Yes',
        referenceDocument: row['Reference Document'] || '',
        remarks: row['Remarks'] || ''
      });
    });
    if (errors.length) return { ok: false, errors: errors };
    return { ok: true, items: groups, label: 'movement', count: rows.length };
  });

  function fileKey(bytes, label) {
    var hash = 5381;
    var i;
    for (i = 0; i < bytes.length; i++) hash = ((hash * 33) ^ bytes[i]) >>> 0;
    return label + ':' + hash.toString(16) + ':' + bytes.length;
  }

  function yesNo(value) {
    return String(value || '').trim().toLowerCase() === 'yes';
  }

  bindUpload('component-template-btn', 'component-upload', 'component-bulk-notice', 'component-stock-template.xlsx', function () {
    return { sheetName: 'Components', columns: [], notes: [] };
  }, function (rows, bytes) {
    var actions = ['Create', 'Update quantity', 'Deactivate', 'Dispose', 'Mark damaged'];
    var directions = ['Increase', 'Decrease'];
    var buckets = ['Usable', 'Damaged'];
    var errors = [];
    var items = [];
    rows.forEach(function (row, index) {
      var line = index + 2;
      var action = row.Action || '';
      var name = row['Component Name'] || '';
      var direction = row.Direction || '';
      if (!action) errors.push('Row ' + line + ': Action is required.');
      else if (actions.indexOf(action) === -1) errors.push('Row ' + line + ': Action must be Create, Update quantity, Deactivate, Dispose, or Mark damaged.');
      if (!name) errors.push('Row ' + line + ': Component Name is required.');
      if (direction && directions.indexOf(direction) === -1) errors.push('Row ' + line + ': Direction must be Increase or Decrease.');
      var needsQuantity = action === 'Create' || action === 'Update quantity' || action === 'Dispose' || action === 'Mark damaged';
      if (needsQuantity && (row.Quantity === '' || row.Quantity === undefined || row.Quantity === null)) errors.push('Row ' + line + ': Quantity is required.');
      if ((action === 'Update quantity' || action === 'Dispose' || action === 'Mark damaged') && !row.Reason) errors.push('Row ' + line + ': Reason is required for a quantity change.');
      var bucket = row['Stock Bucket'] || '';
      if (bucket && buckets.indexOf(bucket) === -1) errors.push('Row ' + line + ': Stock Bucket must be Usable or Damaged.');
      var item = {
        sourceRow: line,
        action: action,
        componentName: name,
        quantity: row.Quantity,
        minimum: row.Minimum,
        direction: direction,
        stockBucket: bucket,
        reason: row.Reason || '',
        remarks: row.Remarks || ''
      };
      if (action === 'Create') item.location = row.Location || '';
      items.push(item);
    });
    if (!items.length) errors.push('The file has no rows.');
    if (items.length > 200) errors.push('A component file can post 200 rows at a time.');
    if (errors.length) return { ok: false, errors: errors };
    return { ok: true, batchAction: 'componentStockBatch', rows: items, submissionId: fileKey(bytes || [], 'component'), count: items.length };
  }, 'Downloaded component-stock-template.xlsx. One row is one part. Leave unused rows blank. One bad row writes nothing. Uploading the same file again does not post it twice.');

  var MATERIAL_CREATE_HEADERS = ['Material Name', 'Unit of Measurement', 'Minimum', 'Location', 'Opening usable', 'Allow similar name', 'Remarks'];
  var MATERIAL_EDIT_HEADERS = ['Material ID', 'Material Name', 'Unit of Measurement', 'Minimum', 'Location', 'Allow similar name', 'Reason', 'Remarks'];
  var MATERIAL_DEACTIVATE_HEADERS = ['Material ID', 'Reason', 'Remarks'];

  function materialStockHeaders(type) {
    var headers = ['Material ID', 'Transaction Type', 'Quantity', 'Received from / Released to'];
    if (type === 'Stock adjustments' || type === 'Opening balances') headers.push('Stock Bucket');
    if (type === 'Stock adjustments') headers.push('Direction');
    if (type === 'Recording newly damaged stock') headers.push('From storage');
    if (type === 'Stock adjustments') headers.push('Reason');
    headers.push('Remarks');
    return headers;
  }

  function sameHeaders(actual, expected) {
    if (actual.length !== expected.length) return false;
    var i;
    for (i = 0; i < expected.length; i++) {
      if (actual.indexOf(expected[i]) === -1) return false;
    }
    return true;
  }

  function materialColumn(header, type) {
    var list = null;
    if (header === 'Material ID') list = selectValues(stockForm, 'materialId');
    else if (header === 'Unit of Measurement') list = selectValues(stockForm, 'materialUom');
    else if (header === 'Location') list = selectValues(stockForm, 'materialLocation');
    else if (header === 'Allow similar name' || header === 'From storage') list = ['Yes', 'No'];
    else if (header === 'Transaction Type') list = [type];
    else if (header === 'Stock Bucket') list = ['Usable', 'Damaged'];
    else if (header === 'Direction') list = ['Increase', 'Decrease'];
    var column = { header: header };
    if (list && list.length) column.list = list;
    return column;
  }

  function materialsFileName(action, type) {
    var slug = action === 'stock' ? type : { create: 'create', edit: 'edit-record', deactivate: 'deactivate' }[action];
    slug = String(slug || 'materials').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return 'materials-' + slug + '.xlsx';
  }

  function materialsTemplateSpec(action, type) {
    var headers;
    var label;
    if (action === 'create') {
      label = 'Create';
      headers = MATERIAL_CREATE_HEADERS;
    } else if (action === 'edit') {
      label = 'Edit record';
      headers = MATERIAL_EDIT_HEADERS;
    } else if (action === 'deactivate') {
      label = 'Deactivate';
      headers = MATERIAL_DEACTIVATE_HEADERS;
    } else if (action === 'stock') {
      if (!MATERIAL_TYPE_HELP[type]) return null;
      label = 'Post stock';
      headers = materialStockHeaders(type);
    } else return null;
    var which = label === 'Post stock' ? label + ' — ' + type : label;
    var notes = [
      'This file is ' + which + '.',
      'One row is one line. Leave unused rows blank.',
      'One bad row writes nothing. Uploading the same file again does not post it twice.',
      'Do not add a column.'
    ];
    if (action === 'create') notes.splice(1, 0, 'Material Name and Unit of Measurement are required. The sheet assigns the Material ID.');
    if (action === 'edit' || action === 'deactivate') notes.splice(1, 0, 'Material ID is required. The id does not change.');
    if (action === 'stock') notes.splice(1, 0, 'Material ID, Transaction Type, and Quantity are required. Transaction Type stays ' + type + '.');
    if (action === 'stock' && type === 'Stock adjustments') notes.splice(2, 0, 'Reason and Direction are required. Stock Bucket is Usable or Damaged.');
    if (action === 'stock' && type === 'Opening balances') notes.splice(2, 0, 'Stock Bucket is Usable or Damaged.');
    if (action === 'stock' && type === 'Recording newly damaged stock') notes.splice(2, 0, 'From storage Yes also subtracts that quantity from usable stock.');
    var filename = materialsFileName(action, type);
    return {
      sheetName: 'Materials',
      columns: headers.map(function (header) { return materialColumn(header, type); }),
      notes: notes,
      filename: filename,
      note: 'Downloaded ' + filename + '. This file is ' + which + '. One row is one line. Leave unused rows blank. One bad row writes nothing. Uploading the same file again does not post it twice.'
    };
  }

  function materialFileShape(headers) {
    var names = headers.filter(function (header) { return header; });
    if (names.indexOf('Action') !== -1) return { wide: true };
    if (names.indexOf('Transaction Type') !== -1) {
      var matched = Object.keys(MATERIAL_TYPE_HELP).filter(function (type) {
        return sameHeaders(names, materialStockHeaders(type));
      });
      if (!matched.length) return { error: 'The columns do not match a Post stock form. Download the template again for that transaction type.' };
      return { action: 'Post stock', types: matched };
    }
    if (sameHeaders(names, MATERIAL_CREATE_HEADERS)) return { action: 'Create' };
    if (sameHeaders(names, MATERIAL_EDIT_HEADERS)) return { action: 'Edit record' };
    if (sameHeaders(names, MATERIAL_DEACTIVATE_HEADERS)) return { action: 'Deactivate' };
    return { error: 'The columns do not match a materials form. Download the template for the action you want.' };
  }

  function materialUploadLine(row, line, action) {
    return {
      sourceRow: line,
      action: action,
      materialId: row['Material ID'] || '',
      materialName: row['Material Name'] || '',
      unitOfMeasurement: row['Unit of Measurement'] || '',
      minimum: row.Minimum,
      locationId: row.Location || '',
      openingQuantity: row['Opening usable'],
      transactionType: row['Transaction Type'] || '',
      quantity: row.Quantity,
      stockBucket: row['Stock Bucket'] || '',
      direction: row.Direction || '',
      counterparty: row['Received from / Released to'] || '',
      reason: row.Reason || '',
      fromStorage: yesNo(row['From storage']),
      allowSimilar: yesNo(row['Allow similar name']),
      remarks: row.Remarks || ''
    };
  }

  bindUpload('materials-template-btn', 'materials-upload', 'materials-bulk-notice', 'materials-stock-template.xlsx', function () {
    return { sheetName: 'Materials', columns: [], notes: [] };
  }, function (rows, bytes, headers) {
    var shape = materialFileShape(headers || []);
    var actions = ['Create', 'Edit record', 'Deactivate', 'Post stock'];
    var types = Object.keys(MATERIAL_TYPE_HELP);
    var errors = [];
    var items = [];
    if (shape.error) return { ok: false, errors: [shape.error] };
    rows.forEach(function (row, index) {
      var line = index + 2;
      var action = shape.wide ? (row.Action || '') : shape.action;
      if (shape.wide && !action) errors.push('Row ' + line + ': Action is required.');
      else if (shape.wide && actions.indexOf(action) === -1) errors.push('Row ' + line + ': Action must be Create, Edit record, Deactivate, or Post stock.');
      if (action === 'Create' && !row['Material Name']) errors.push('Row ' + line + ': Material Name is required.');
      if (action === 'Create' && !row['Unit of Measurement']) errors.push('Row ' + line + ': Unit of Measurement is required.');
      if (action && action !== 'Create' && !row['Material ID']) errors.push('Row ' + line + ': Material ID is required.');
      if (action === 'Post stock' && shape.wide && types.indexOf(row['Transaction Type'] || '') === -1) errors.push('Row ' + line + ': Transaction Type must be one of the eight stock types.');
      if (action === 'Post stock' && !shape.wide && shape.types.indexOf(row['Transaction Type'] || '') === -1) errors.push('Row ' + line + ': Transaction Type must be ' + shape.types.join(', ') + '.');
      if (action === 'Post stock' && (row.Quantity === '' || row.Quantity === undefined || row.Quantity === null)) errors.push('Row ' + line + ': Quantity is required.');
      items.push(materialUploadLine(row, line, action));
    });
    if (!items.length) errors.push('The file has no rows.');
    if (items.length > 200) errors.push('A materials file can post 200 rows at a time.');
    if (errors.length) return { ok: false, errors: errors };
    return { ok: true, batchAction: 'materialsBatch', rows: items, submissionId: fileKey(bytes || [], 'materials'), count: items.length };
  }, function () {
    if (!stockForm || !window.DHPC_SHEETS) return { ok: false, message: 'The template could not be built.' };
    var action = stockForm.querySelector('[name="materialAction"]').value;
    var type = stockForm.querySelector('[name="transactionType"]').value;
    var spec = materialsTemplateSpec(action, type);
    if (!spec) return { ok: false, message: 'Choose a transaction type before downloading a Post stock template.' };
    return {
      ok: true,
      filename: spec.filename,
      bytes: window.DHPC_SHEETS.workbook(spec),
      note: spec.note
    };
  });

  function round6(value) {
    return Math.round(Number(value) * 1000000) / 1000000;
  }

  function materialOutlook(item, input) {
    var usable = Number(item.qty) || 0;
    var damaged = Number(item.damaged) || 0;
    var qty = Number(input.quantity);
    var type = input.transactionType;
    var bucket = input.stockBucket || 'Usable';
    if (!type) return { text: 'Choose a transaction type.' };
    if (!isFinite(qty) || qty <= 0) return { text: 'Enter a quantity greater than zero.' };
    if (type === 'Receiving' || type === 'Good-condition returns') usable = round6(usable + qty);
    else if (type === 'Releasing') usable = round6(usable - qty);
    else if (type === 'Damaged returns') damaged = round6(damaged + qty);
    else if (type === 'Damaged stock disposal') damaged = round6(damaged - qty);
    else if (type === 'Recording newly damaged stock') {
      damaged = round6(damaged + qty);
      if (input.fromStorage) usable = round6(usable - qty);
    } else if (type === 'Stock adjustments') {
      var signed = String(input.direction || '') === 'decrease' ? -qty : qty;
      if (bucket === 'Damaged') damaged = round6(damaged + signed);
      else usable = round6(usable + signed);
    } else if (type === 'Opening balances') {
      if (bucket === 'Damaged') damaged = round6(damaged + qty);
      else if (Number(item.priorQty) && Number(item.priorQty) !== qty) {
        return { text: 'Beginning stock is ' + item.priorQty + '. The opening usable quantity has to match it. Nothing will be written.' };
      } else if (!Number(item.priorQty)) usable = round6(usable + qty);
    }
    var text = 'Usable ' + (Number(item.qty) || 0) + ' → ' + usable + '. Damaged ' + (Number(item.damaged) || 0) + ' → ' + damaged + '.';
    if (usable < 0 || damaged < 0) text += ' This post will be refused. Nothing will be written.';
    else text += ' ' + (MATERIAL_TYPE_HELP[type] || '');
    return { text: text, qty: usable, damaged: damaged, refused: usable < 0 || damaged < 0 };
  }

  var cardItem = null;
  var cardForm = document.getElementById('stock-card-form');
  var cardFields = document.getElementById('stock-card-fields');
  var cardNext = document.getElementById('stock-card-next');

  function cardInput(name, type, value) {
    var input = document.createElement('input');
    input.name = name;
    input.type = type || 'text';
    if (type === 'number') {
      input.min = '0';
      input.step = 'any';
    }
    if (value !== undefined && value !== null) input.value = value;
    return input;
  }

  function cardSelect(name, options, value) {
    var select = document.createElement('select');
    select.name = name;
    options.forEach(function (option) {
      var node = document.createElement('option');
      node.value = option.value;
      node.textContent = option.label;
      if (option.value === value) node.selected = true;
      select.appendChild(node);
    });
    return select;
  }

  function cardWrap(label, control) {
    var wrap = document.createElement('label');
    wrap.className = 'tx-field';
    var span = document.createElement('span');
    span.textContent = label;
    wrap.appendChild(span);
    wrap.appendChild(control);
    return wrap;
  }

  function paintCardFields() {
    if (!cardFields || !cardForm || !cardItem) return;
    var action = cardForm.querySelector('[name="cardAction"]').value;
    cardFields.textContent = '';
    if (cardItem.category === 'Components' && action === 'update') {
      cardFields.appendChild(cardWrap('Quantity *', cardInput('quantity', 'number')));
      cardFields.appendChild(cardWrap('Bucket *', cardSelect('stockBucket', [
        { value: 'Usable', label: 'Usable' },
        { value: 'Damaged', label: 'Damaged' }
      ], 'Usable')));
      cardFields.appendChild(cardWrap('Direction *', cardSelect('direction', [
        { value: 'increase', label: 'Increase' },
        { value: 'decrease', label: 'Decrease' }
      ], 'increase')));
      cardFields.appendChild(cardWrap('Reason *', cardInput('reason', 'text')));
    } else if (cardItem.category === 'Components' && (action === 'damage' || action === 'dispose')) {
      cardFields.appendChild(cardWrap('Quantity *', cardInput('quantity', 'number', '1')));
      cardFields.appendChild(cardWrap('Reason *', cardInput('reason', 'text')));
    } else if (cardItem.category === 'Components' && action === 'correct') {
      cardFields.appendChild(cardWrap('Usable quantity *', cardInput('usableQuantity', 'number')));
      cardFields.appendChild(cardWrap('Usable direction *', cardSelect('usableDirection', [
        { value: 'increase', label: 'Increase' },
        { value: 'decrease', label: 'Decrease' }
      ], 'increase')));
      cardFields.appendChild(cardWrap('Damaged quantity *', cardInput('damagedQuantity', 'number')));
      cardFields.appendChild(cardWrap('Damaged direction *', cardSelect('damagedDirection', [
        { value: 'decrease', label: 'Decrease' },
        { value: 'increase', label: 'Increase' }
      ], 'decrease')));
      cardFields.appendChild(cardWrap('Reason *', cardInput('reason', 'text')));
    } else if (cardItem.category === 'Components' && action === 'location') {
      var known = [];
      stockItems('Components').concat(stockItems('Materials')).forEach(function (item) {
        if (item.location && known.indexOf(item.location) === -1) known.push(item.location);
      });
      known.sort();
      cardFields.appendChild(cardWrap('Location', cardInput('location', 'text', cardItem.location || '')));
      if (known.length) {
        var hint = document.createElement('p');
        hint.className = 'tx-help';
        hint.textContent = 'Already used: ' + known.join(', ');
        cardFields.appendChild(hint);
      }
    } else if (cardItem.category === 'Components') {
      cardFields.appendChild(cardWrap('Reason', cardInput('reason', 'text')));
    } else if (action === 'stock') {
      var typeOptions = [];
      Object.keys(MATERIAL_TYPE_HELP).forEach(function (name) {
        typeOptions.push({ value: name, label: name });
      });
      cardFields.appendChild(cardWrap('Transaction type *', cardSelect('transactionType', typeOptions, 'Receiving')));
      cardFields.appendChild(cardWrap('Quantity *', cardInput('quantity', 'number')));
      cardFields.appendChild(cardWrap('Stock bucket', cardSelect('stockBucket', [
        { value: 'Usable', label: 'Usable' },
        { value: 'Damaged', label: 'Damaged' }
      ], 'Usable')));
      cardFields.appendChild(cardWrap('Direction', cardSelect('direction', [
        { value: 'increase', label: 'Increase' },
        { value: 'decrease', label: 'Decrease' }
      ], 'increase')));
      var storage = document.createElement('label');
      storage.className = 'tx-check';
      storage.innerHTML = '<input name="fromStorage" type="checkbox"> This damaged unit came out of usable storage';
      cardFields.appendChild(storage);
      cardFields.appendChild(cardWrap('Reason', cardInput('reason', 'text')));
    } else if (action === 'edit') {
      cardFields.appendChild(cardWrap('Material name *', cardInput('materialName', 'text', cardItem.name)));
      cardFields.appendChild(cardWrap('Unit *', cardSelect('materialUom', uomChoices().map(function (item) {
        return { value: item.value, label: item.name };
      }), cardItem.uom || '')));
      cardFields.appendChild(cardWrap('Minimum', cardInput('materialMinimum', 'number', cardItem.reorder || 0)));
      cardFields.appendChild(cardWrap('Location', cardSelect('materialLocation', [{ value: '', label: 'Select...' }].concat(locationChoices().map(function (item) {
        return { value: item.value, label: item.name };
      })), cardItem.location || '')));
      cardFields.appendChild(cardWrap('Remarks', cardInput('remarks', 'text', cardItem.remarks || '')));
    } else {
      cardFields.appendChild(cardWrap('Reason', cardInput('reason', 'text')));
    }
    paintCardNext();
  }

  function paintCardNext() {
    if (!cardNext || !cardItem || !cardForm) return;
    var action = cardForm.querySelector('[name="cardAction"]').value;
    var values = formDataObj(cardForm);
    var text = 'Choose an action to see the numbers this post would change.';
    if (cardItem.category === 'Components' && action === 'update') {
      var qty = Number(values.quantity);
      var bucket = values.stockBucket === 'Damaged' ? 'damaged' : 'qty';
      var onHand = Number(cardItem[bucket]) || 0;
      var label = bucket === 'damaged' ? 'Damaged' : 'Usable';
      if (!isFinite(qty) || qty <= 0) text = 'Enter a quantity greater than zero.';
      else {
        var next = values.direction === 'decrease' ? round6(onHand - qty) : round6(onHand + qty);
        text = label + ' ' + onHand + ' → ' + next + '. The other bucket stays.';
        if (next < 0) text += ' This post will be refused. Nothing will be written.';
        if (!values.reason) text += ' A reason is required.';
      }
    } else if (cardItem.category === 'Components' && action === 'damage') {
      var mark = Number(values.quantity);
      var usableNow = Number(cardItem.qty) || 0;
      var damagedNow = Number(cardItem.damaged) || 0;
      if (!isFinite(mark) || mark <= 0) text = 'Enter a quantity greater than zero.';
      else {
        text = 'Usable ' + usableNow + ' → ' + round6(usableNow - mark) + '. Damaged ' + damagedNow + ' → ' + round6(damagedNow + mark) + '. One log line.';
        if (usableNow - mark < 0) text += ' This post will be refused. Nothing will be written.';
        if (!values.reason) text += ' A reason is required.';
      }
    } else if (cardItem.category === 'Components' && action === 'dispose') {
      var thrown = Number(values.quantity);
      var damagedHeld = Number(cardItem.damaged) || 0;
      if (!isFinite(thrown) || thrown <= 0) text = 'Enter a quantity greater than zero.';
      else {
        text = 'Damaged ' + damagedHeld + ' → ' + round6(damagedHeld - thrown) + '. Usable stays ' + (Number(cardItem.qty) || 0) + '.';
        if (damagedHeld - thrown < 0) text += ' This post will be refused. Nothing will be written.';
        if (!values.reason) text += ' A reason is required.';
      }
    } else if (cardItem.category === 'Components' && action === 'correct') {
      var usableQty = Number(values.usableQuantity);
      var damagedQty = Number(values.damagedQuantity);
      if (!isFinite(usableQty) || usableQty <= 0 || !isFinite(damagedQty) || damagedQty <= 0) {
        text = 'Enter a usable quantity and a damaged quantity. Both lines post together. If either line fails, nothing is written.';
      } else {
        var usableNext = values.usableDirection === 'decrease' ? round6((Number(cardItem.qty) || 0) - usableQty) : round6((Number(cardItem.qty) || 0) + usableQty);
        var damagedNext = values.damagedDirection === 'decrease' ? round6((Number(cardItem.damaged) || 0) - damagedQty) : round6((Number(cardItem.damaged) || 0) + damagedQty);
        text = 'Usable ' + (Number(cardItem.qty) || 0) + ' → ' + usableNext + '. Damaged ' + (Number(cardItem.damaged) || 0) + ' → ' + damagedNext + '. Both lines are one post. If either line fails, nothing is written.';
        if (usableNext < 0 || damagedNext < 0) text += ' This post will be refused.';
        if (!values.reason) text += ' A reason is required.';
      }
    } else if (cardItem.category === 'Components' && action === 'location') {
      text = 'Location ' + (cardItem.location || '—') + ' → ' + (values.location || '—') + '. No stock log line is written.';
    } else if (cardItem.category === 'Components') {
      text = 'The row stays. Active becomes Inactive. On hand stays ' + (Number(cardItem.qty) || 0) + '.';
    } else if (action === 'stock') {
      values.fromStorage = !!(cardForm.querySelector('[name="fromStorage"]') && cardForm.querySelector('[name="fromStorage"]').checked);
      text = materialOutlook(cardItem, values).text;
    } else if (action === 'edit') {
      var bits = [];
      if (values.materialName && values.materialName !== cardItem.name) bits.push('Name ' + cardItem.name + ' → ' + values.materialName + '.');
      if (values.materialUom && values.materialUom !== (cardItem.uom || '')) bits.push('Unit ' + (cardItem.uom || '—') + ' → ' + values.materialUom + '. The unit stays once a stock line exists.');
      if (String(values.materialMinimum || '') !== '' && Number(values.materialMinimum) !== Number(cardItem.reorder || 0)) bits.push('Minimum ' + (cardItem.reorder || 0) + ' → ' + values.materialMinimum + '.');
      text = bits.length ? bits.join(' ') + ' Material ID stays ' + cardItem.id + '.' : 'No master field is changing. Material ID stays ' + cardItem.id + '.';
    } else {
      text = 'The row stays. Active becomes Inactive. Usable stays ' + (Number(cardItem.qty) || 0) + '.';
    }
    cardNext.textContent = text;
  }

  function rememberCard(patch) {
    if (!cardItem) return;
    Object.keys(patch).forEach(function (key) { cardItem[key] = patch[key]; });
    if (window.DHPC_RENDER_STOCK) window.DHPC_RENDER_STOCK();
  }

  if (cardForm) {
    cardForm.addEventListener('input', paintCardNext);
    cardForm.addEventListener('change', function (event) {
      if (event.target && event.target.name === 'cardAction') paintCardFields();
      else paintCardNext();
    });
    cardForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!cardItem) return;
      var values = formDataObj(cardForm);
      var button = cardForm.querySelector('button[type="submit"]');
      var actionName = '';
      var data = { processedBy: userInput.value.trim() };
      if (cardItem.category === 'Components') {
        actionName = 'componentStock';
        data.mode = values.cardAction;
        data.componentName = cardItem.name;
        data.remarks = values.remarks || '';
        if (values.cardAction === 'update') {
          data.quantity = values.quantity;
          data.direction = values.direction;
          data.reason = values.reason || '';
          data.stockBucket = values.stockBucket || 'Usable';
        }
        if (values.cardAction === 'damage' || values.cardAction === 'dispose') {
          data.mode = values.cardAction;
          data.quantity = values.quantity;
          data.reason = values.reason || '';
        }
        if (values.cardAction === 'correct') {
          actionName = 'componentStockBatch';
          data = {
            processedBy: userInput.value.trim(),
            lines: [
              {
                action: 'update',
                componentName: cardItem.name,
                quantity: values.usableQuantity,
                direction: values.usableDirection,
                stockBucket: 'Usable',
                reason: values.reason || ''
              },
              {
                action: 'update',
                componentName: cardItem.name,
                quantity: values.damagedQuantity,
                direction: values.damagedDirection,
                stockBucket: 'Damaged',
                reason: values.reason || ''
              }
            ]
          };
        }
        if (values.cardAction === 'location') data.location = values.location || '';
        if (values.cardAction === 'deactivate') data.reason = values.reason || '';
      } else if (values.cardAction === 'stock') {
        actionName = 'materials';
        data.lines = [{
          materialId: cardItem.id,
          transactionType: values.transactionType,
          quantity: values.quantity,
          stockBucket: values.stockBucket,
          direction: values.direction,
          reason: values.reason || '',
          fromStorage: !!(cardForm.querySelector('[name="fromStorage"]') && cardForm.querySelector('[name="fromStorage"]').checked)
        }];
      } else {
        actionName = 'materialMaster';
        data.action = values.cardAction;
        data.materialId = cardItem.id;
        data.reason = values.reason || '';
        if (values.cardAction === 'edit') {
          data.materialName = values.materialName || '';
          data.unitOfMeasurement = values.materialUom || '';
          data.minimum = values.materialMinimum || '';
          data.locationId = values.materialLocation || '';
          data.remarks = values.remarks || '';
        }
      }
      postAction(actionName, data, button).then(function (result) {
        if (!result.ok) return;
        if (cardItem.category === 'Components' && values.cardAction === 'update') {
          var qty = Number(values.quantity);
          var bucket = values.stockBucket === 'Damaged' ? 'damaged' : 'qty';
          var onHand = Number(cardItem[bucket]) || 0;
          var patch = {};
          patch[bucket] = values.direction === 'decrease' ? round6(onHand - qty) : round6(onHand + qty);
          rememberCard(patch);
        } else if (cardItem.category === 'Components' && values.cardAction === 'damage') {
          var marked = Number(values.quantity);
          rememberCard({
            qty: round6((Number(cardItem.qty) || 0) - marked),
            damaged: round6((Number(cardItem.damaged) || 0) + marked)
          });
        } else if (cardItem.category === 'Components' && values.cardAction === 'dispose') {
          rememberCard({ damaged: round6((Number(cardItem.damaged) || 0) - Number(values.quantity)) });
        } else if (cardItem.category === 'Components' && values.cardAction === 'correct') {
          var usableMove = Number(values.usableQuantity);
          var damagedMove = Number(values.damagedQuantity);
          rememberCard({
            qty: values.usableDirection === 'decrease' ? round6((Number(cardItem.qty) || 0) - usableMove) : round6((Number(cardItem.qty) || 0) + usableMove),
            damaged: values.damagedDirection === 'decrease' ? round6((Number(cardItem.damaged) || 0) - damagedMove) : round6((Number(cardItem.damaged) || 0) + damagedMove)
          });
        } else if (cardItem.category === 'Components' && values.cardAction === 'location') {
          rememberCard({ location: values.location || '' });
        } else if (cardItem.category === 'Components') {
          rememberCard({ active: 'Inactive' });
        } else if (values.cardAction === 'stock') {
          var outlook = materialOutlook(cardItem, {
            transactionType: values.transactionType,
            quantity: values.quantity,
            stockBucket: values.stockBucket,
            direction: values.direction,
            fromStorage: !!(cardForm.querySelector('[name="fromStorage"]') && cardForm.querySelector('[name="fromStorage"]').checked)
          });
          if (!outlook.refused && outlook.qty !== undefined) rememberCard({ qty: outlook.qty, damaged: outlook.damaged });
        } else if (values.cardAction === 'edit') {
          rememberCard({
            name: values.materialName || cardItem.name,
            uom: values.materialUom || cardItem.uom,
            reorder: values.materialMinimum === '' ? cardItem.reorder : Number(values.materialMinimum),
            location: values.materialLocation || '',
            remarks: values.remarks || cardItem.remarks || ''
          });
        } else rememberCard({ active: 'Inactive' });
      });
    });
  }

  window.DHPC_STOCK_CARD = {
    show: function (item) {
      var same = cardItem && item && cardItem.category === item.category && cardItem.id === item.id;
      cardItem = item;
      if (!cardForm || !item) return;
      var select = cardForm.querySelector('[name="cardAction"]');
      var options = item.category === 'Components'
        ? [
          { value: 'update', label: 'Update quantity' },
          { value: 'damage', label: 'Mark damaged' },
          { value: 'dispose', label: 'Dispose' },
          { value: 'correct', label: 'Correct both buckets' },
          { value: 'location', label: 'Set location' },
          { value: 'deactivate', label: 'Deactivate' }
        ]
        : [{ value: 'stock', label: 'Post stock' }, { value: 'edit', label: 'Edit record' }, { value: 'deactivate', label: 'Deactivate' }];
      var current = select.value;
      select.innerHTML = '';
      options.forEach(function (option) {
        var node = document.createElement('option');
        node.value = option.value;
        node.textContent = option.label;
        select.appendChild(node);
      });
      if (options.some(function (option) { return option.value === current; })) select.value = current;
      if (same) paintCardNext();
      else paintCardFields();
    },
    refresh: function () {
      if (cardItem) paintCardNext();
    }
  };
})();
