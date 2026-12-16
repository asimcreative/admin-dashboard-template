// Connects the validation rules in lib/validate.js to a real <form>:
// inline messages linked with aria-describedby, aria-invalid, an error summary
// that links to each field, and focus management. Used by the settings, login
// and register pages.

import { validateForm, validateField } from './lib/validate.js';

function valuesOf(form) {
  const values = {};
  for (const el of form.elements) {
    if (!el.name || el.type === 'submit' || el.type === 'button') continue;
    if (el.type === 'checkbox') values[el.name] = el.checked;
    else if (el.type === 'radio') {
      if (el.checked) values[el.name] = el.value;
      else if (!(el.name in values)) values[el.name] = '';
    } else values[el.name] = el.value;
  }
  return values;
}

function errorFor(field) {
  const id = `${field.id}-error`;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('p');
    el.className = 'field-error';
    el.id = id;
    // Directly after the control (or its wrapper), so it sits inside the field.
    (field.closest('.input-group, .input-search, .checkbox') || field).after(el);
  }
  const describedBy = new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  describedBy.add(id);
  field.setAttribute('aria-describedby', [...describedBy].join(' '));
  return el;
}

function showError(field, message) {
  const el = errorFor(field);
  el.textContent = message;
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

// Name used in the error summary: data-label wins, then the <label>, then the field name.
function labelText(form, field) {
  if (field.dataset.label) return field.dataset.label;
  const label = form.querySelector(`label[for="${field.id}"]`) || field.closest('label');
  return label ? label.textContent.replace('*', '').trim() : field.name;
}

export function attachValidation(form, schema, { onSuccess, summary = true } = {}) {
  form.noValidate = true;
  let submitted = false;
  let summaryBox = null;

  const fieldFor = (name) => form.elements[name] instanceof RadioNodeList ? form.elements[name][0] : form.elements[name];

  const renderSummary = (errors) => {
    if (!summary) return;
    summaryBox?.remove();
    summaryBox = null;
    const names = Object.keys(errors);
    if (names.length === 0) return;
    summaryBox = document.createElement('div');
    summaryBox.className = 'error-summary';
    summaryBox.tabIndex = -1;
    summaryBox.setAttribute('role', 'alert');
    const heading = document.createElement('h2');
    heading.textContent = names.length === 1 ? 'There is 1 problem to fix' : `There are ${names.length} problems to fix`;
    const list = document.createElement('ul');
    for (const name of names) {
      const field = fieldFor(name);
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${field.id}`;
      link.textContent = `${labelText(form, field)}: ${errors[name]}`;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        field.focus();
      });
      item.append(link);
      list.append(item);
    }
    summaryBox.append(heading, list);
    form.prepend(summaryBox);
  };

  // After the first submit, fields re-check themselves as the user fixes them.
  const recheck = (event) => {
    const field = event.target;
    if (!field.name || !(field.name in schema)) return;
    if (!submitted && event.type === 'input') return;
    if (!submitted && !field.value) return;
    const message = validateField(field.type === 'checkbox' ? field.checked : field.value, schema[field.name], valuesOf(form));
    showError(field, message);
  };
  form.addEventListener('focusout', recheck);
  form.addEventListener('input', recheck);
  form.addEventListener('change', recheck);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitted = true;
    const values = valuesOf(form);
    const { valid, errors } = validateForm(values, schema);
    for (const name of Object.keys(schema)) {
      const field = fieldFor(name);
      if (field) showError(field, errors[name] || '');
    }
    renderSummary(errors);
    if (!valid) {
      if (summaryBox) summaryBox.focus();
      else fieldFor(Object.keys(errors)[0])?.focus();
      return;
    }
    submitted = false;
    onSuccess?.(values, form);
  });

  form.addEventListener('reset', () => {
    submitted = false;
    summaryBox?.remove();
    summaryBox = null;
    for (const name of Object.keys(schema)) {
      const field = fieldFor(name);
      if (field) showError(field, '');
    }
  });
}

// Wires up "show password" toggle buttons: <button data-toggle-password="field-id">.
export function initPasswordToggles(root = document) {
  root.querySelectorAll('[data-toggle-password]').forEach((button) => {
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.querySelector('use')?.setAttribute('href', `assets/img/icons.svg#i-${show ? 'eye-off' : 'eye'}`);
    });
  });
}
