(function () {
  var buttons = document.querySelectorAll('[data-open]');
  var panels = document.querySelectorAll('[data-movement]');
  var requiredNames = {
    'Serial Number': true,
    'Transaction Type': true,
    'Transaction Date': true,
    'Previous Location': true,
    'New Location': true,
    'Previous Custodian': true,
    'New Custodian': true,
    'Processed By': true
  };

  function show(name) {
    panels.forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-movement') !== name;
    });
    buttons.forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-open') === name ? 'true' : 'false');
    });
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      show(button.getAttribute('data-open'));
    });
  });

  function messageFor(field) {
    var label = field.getAttribute('data-label') || field.name;
    var value = String(field.value || '').trim();
    if (!requiredNames[field.name]) {
      return '';
    }
    if (field.tagName === 'SELECT' && !value) {
      if (field.name === 'Processed By') {
        return 'Processed By must be a name from USER_MASTER. No spreadsheet is connected, so the list is not loaded.';
      }
      return label + ' must be an approved value. No spreadsheet is connected, so the list is not loaded.';
    }
    if (!value) {
      return 'Enter ' + label + '.';
    }
    return '';
  }

  function validate(form, showErrors) {
    var fields = form.querySelectorAll('input, select, textarea');
    fields.forEach(function (field) {
      var note = form.querySelector('[data-note-for="' + field.id + '"]');
      var message = messageFor(field);
      var touched = field.getAttribute('data-touched') === 'true';
      if (note) {
        note.textContent = showErrors || touched ? message : '';
      }
      if (showErrors || touched) {
        field.setAttribute('aria-invalid', message ? 'true' : 'false');
      }
    });
    var submit = form.querySelector('[type="submit"]');
    if (submit) {
      submit.disabled = true;
      submit.setAttribute('aria-disabled', 'true');
    }
  }

  document.querySelectorAll('[data-movement-form]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      validate(form, true);
    });
    form.addEventListener('focusout', function (event) {
      var field = event.target;
      if (!field.name) {
        return;
      }
      field.setAttribute('data-touched', 'true');
      validate(form, false);
    });
    form.addEventListener('input', function () {
      validate(form, false);
    });
    validate(form, false);
  });

  show('receiving');
})();
