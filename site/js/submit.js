(function () {
  var cfg = window.DHPC_CONFIG || {};
  var URL_KEY = 'dhpc-webapp-url-' + (cfg.env || 'live');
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

  var DEFAULT_WEB_APP_URL = cfg.webAppUrl || '';
  if (DEFAULT_WEB_APP_URL) {
    urlInput.value = DEFAULT_WEB_APP_URL;
    localStorage.setItem(URL_KEY, DEFAULT_WEB_APP_URL);
  } else {
    urlInput.value = localStorage.getItem(URL_KEY) || '';
  }
  fillSelect(userInput, USERS);
  var savedUser = localStorage.getItem(USER_KEY) || '';
  if (USERS.indexOf(savedUser) !== -1) userInput.value = savedUser;
  if (window.DHPC_LOAD_SHEET) window.DHPC_LOAD_SHEET(urlInput.value.trim());

  urlInput.addEventListener('change', function () {
    localStorage.setItem(URL_KEY, urlInput.value.trim());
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
    localStorage.setItem(URL_KEY, url);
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
        if (!options.silent) {
          if (ok) {
            var ref = json.transactionReference || json.inspectionId || '';
            showResult(true, 'Success' + (ref ? ' (' + ref + ')' : ''), JSON.stringify(json, null, 2));
          } else {
            showResult(false, 'Rejected by sheet validation', JSON.stringify(json, null, 2));
          }
        }
        return { ok: ok, json: json };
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
  }

  var materialsForm = document.getElementById('tx-form-materials');
  var componentsForm = document.getElementById('tx-form-components');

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

  function fillStockForms() {
    keepSelect(
      materialsForm && materialsForm.querySelector('[name="materialId"]'),
      stockItems('Materials').map(function (item) {
        return { value: item.id, name: item.name };
      }),
      function (item) {
        return item.name && item.value && item.name !== item.value ? item.name + ' (' + item.value + ')' : (item.name || item.value);
      }
    );
    keepSelect(
      componentsForm && componentsForm.querySelector('[name="existingComponent"]'),
      stockItems('Components').map(function (item) {
        return { value: item.name, name: item.name };
      }),
      function (item) { return item.name; }
    );
  }

  function showExtra(form, attribute, visible) {
    if (!form) return;
    form.querySelectorAll('[' + attribute + ']').forEach(function (node) {
      node.hidden = !visible[node.getAttribute(attribute)];
    });
  }

  function syncMaterialsExtras() {
    if (!materialsForm) return;
    var type = materialsForm.querySelector('[name="transactionType"]').value;
    showExtra(materialsForm, 'data-materials-extra', {
      bucket: type === 'Stock adjustments' || type === 'Opening balances',
      direction: type === 'Stock adjustments',
      reason: type === 'Stock adjustments',
      storage: type === 'Recording newly damaged stock'
    });
    materialsForm.querySelector('[name="reason"]').required = type === 'Stock adjustments';
  }

  function syncComponentExtras() {
    if (!componentsForm) return;
    var mode = componentsForm.querySelector('[name="mode"]').value;
    showExtra(componentsForm, 'data-component-extra', {
      'new-name': mode === 'create',
      existing: mode !== 'create',
      quantity: mode === 'create' || mode === 'update',
      minimum: mode === 'create',
      direction: mode === 'update',
      reason: mode === 'update' || mode === 'deactivate'
    });
    componentsForm.querySelector('[name="componentName"]').required = mode === 'create';
    componentsForm.querySelector('[name="existingComponent"]').required = mode !== 'create';
    componentsForm.querySelector('[name="quantity"]').required = mode === 'create' || mode === 'update';
    var reason = componentsForm.querySelector('[name="reason"]');
    reason.required = mode === 'update';
    var reasonLabel = reason.parentNode.querySelector('span');
    if (reasonLabel) reasonLabel.textContent = mode === 'update' ? 'Reason *' : 'Reason';
  }

  fillStockForms();
  syncMaterialsExtras();
  syncComponentExtras();
  var priorApplySheet = window.DHPC_APPLY_SHEET;
  window.DHPC_APPLY_SHEET = function (next) {
    if (priorApplySheet) priorApplySheet(next);
    if (next) window.DHPC_DATA = next;
    fillStockForms();
  };

  if (materialsForm) {
    materialsForm.querySelector('[name="transactionType"]').addEventListener('change', syncMaterialsExtras);
    materialsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(materialsForm);
      var line = {
        materialId: v.materialId,
        transactionType: v.transactionType,
        quantity: v.quantity,
        counterparty: v.counterparty || '',
        remarks: v.remarks || ''
      };
      if (v.transactionType === 'Stock adjustments' || v.transactionType === 'Opening balances') {
        line.stockBucket = v.stockBucket;
      }
      if (v.transactionType === 'Stock adjustments') {
        line.direction = v.direction;
        line.reason = v.reason || '';
      }
      if (v.transactionType === 'Recording newly damaged stock' && materialsForm.querySelector('[name="fromStorage"]').checked) {
        line.fromStorage = true;
      }
      postAction('materials', {
        processedBy: userInput.value.trim(),
        lines: [line]
      }, materialsForm.querySelector('button[type="submit"]'));
    });
  }

  if (componentsForm) {
    componentsForm.querySelector('[name="mode"]').addEventListener('change', syncComponentExtras);
    componentsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(componentsForm);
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
      postAction('componentStock', payload, componentsForm.querySelector('button[type="submit"]'));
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
    function finish(ok, title, detail) {
      clearInterval(timer);
      if (button) button.disabled = false;
      if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
      hideBulk(noticeId);
      showResult(ok, title, detail);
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
      });
    }
    next();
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
      if (button) button.disabled = false;
      if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
      hideBulk(noticeId);
      showResult(ok, title, detail || '');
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

  function bindUpload(buttonId, inputId, noticeId, filename, spec, toItems) {
    var button = document.getElementById(buttonId);
    var input = document.getElementById(inputId);
    if (button) {
      button.addEventListener('click', function () {
        showBulk(noticeId, true, 'Downloaded ' + filename + '. Fill one row per Leanbot. Use the dropdowns. Leave unused rows blank. Then upload the file.');
      });
    }
    if (!input) return;
    input.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file || !window.DHPC_SHEETS) return;
      if (window.DHPC_LOADING) window.DHPC_LOADING.show('Reading file...', file.name || '');
      readFile(file).then(function (bytes) {
        return window.DHPC_SHEETS.parse(bytes);
      }).then(function (parsed) {
        if (!parsed.ok) {
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          showBulk(noticeId, false, 'Nothing was sent.\n' + (parsed.errors || []).join('\n'));
          return;
        }
        var built = toItems(parsed.rows);
        if (!built.ok) {
          if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
          showBulk(noticeId, false, 'Nothing was sent.\n' + built.errors.join('\n'));
          return;
        }
        var count = built.count || built.items.length;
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
        if (built.batch) postRegisterBatch(built.rows, input, noticeId);
        else postQueue(built.items, input, built.label, noticeId);
      }).catch(function (err) {
        if (window.DHPC_LOADING) window.DHPC_LOADING.hide();
        showBulk(noticeId, false, 'Nothing was sent.\n' + String(err && err.message ? err.message : err));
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
})();
