(function () {
  var URL_KEY = 'dhpc-webapp-url';
  var USER_KEY = 'dhpc-processed-by';

  var urlInput = document.getElementById('tx-webapp-url');
  var userInput = document.getElementById('tx-processed-by');
  var pingBtn = document.getElementById('tx-ping-btn');
  var resultBox = document.getElementById('tx-result');

  if (!urlInput || !userInput || !resultBox) return;

  urlInput.value = localStorage.getItem(URL_KEY) || '';
  userInput.value = localStorage.getItem(USER_KEY) || '';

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

  function postAction(action, data, submitBtn) {
    var url = urlInput.value.trim();
    if (!url) {
      showResult(false, 'Missing Apps Script Web App URL.', 'Paste your /exec URL above before submitting.');
      return;
    }
    var processedBy = userInput.value.trim();
    if (action !== 'ping' && !processedBy) {
      showResult(false, 'Missing Processed By.', 'Enter a USER_MASTER display name before submitting.');
      return;
    }
    localStorage.setItem(URL_KEY, url);
    if (processedBy) localStorage.setItem(USER_KEY, processedBy);

    if (submitBtn) submitBtn.disabled = true;
    showResult(true, 'Sending ' + action + '...', '');

    fetch(url, {
      method: 'POST',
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
        if (json && json.ok) {
          var ref = json.transactionReference || json.inspectionId || '';
          showResult(true, 'Success' + (ref ? ' (' + ref + ')' : ''), JSON.stringify(json, null, 2));
        } else {
          showResult(false, 'Rejected by sheet validation', JSON.stringify(json, null, 2));
        }
      })
      .catch(function (err) {
        showResult(false, 'Request failed', String(err && err.message ? err.message : err));
      })
      .finally(function () {
        if (submitBtn) submitBtn.disabled = false;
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

  var regForm = document.getElementById('tx-form-register');
  if (regForm) {
    regForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(regForm);
      v.processedBy = userInput.value.trim();
      postAction('register', v, regForm.querySelector('button[type="submit"]'));
    });
  }

  var moveForm = document.getElementById('tx-form-move');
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
            endBusinessPartner: endPartner,
            referenceDocument: v.referenceDocument || '',
            remarks: v.remarks || ''
          };
        })
      };
      postAction('move', payload, moveForm.querySelector('button[type="submit"]'));
    });
  }

  var inspectForm = document.getElementById('tx-form-inspect');
  if (inspectForm) {
    inspectForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(inspectForm);
      var payload = {
        processedBy: userInput.value.trim(),
        serialNumber: v.serialNumber,
        inspectionDate: v.inspectionDate || '',
        isDraft: !!inspectForm.querySelector('[name="isDraft"]').checked,
        remarks: v.remarks || '',
        components: []
      };
      postAction('inspect', payload, inspectForm.querySelector('button[type="submit"]'));
    });
  }

  var repairForm = document.getElementById('tx-form-repair');
  if (repairForm) {
    repairForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = formDataObj(repairForm);
      var payload = {
        processedBy: userInput.value.trim(),
        lines: [{
          serialNumber: v.serialNumber,
          outcome: v.outcome,
          visitLocation: v.visitLocation || '',
          storageLocation: v.storageLocation || '',
          referenceDocument: v.referenceDocument || '',
          remarks: v.remarks || ''
        }]
      };
      postAction('repair', payload, repairForm.querySelector('button[type="submit"]'));
    });
  }
})();
