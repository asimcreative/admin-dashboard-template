import { attachValidation, initPasswordToggles } from '../form-ui.js';
import { rules, passwordStrength } from '../lib/validate.js';

const form = document.getElementById('register-form');
const success = document.getElementById('register-success');
const meter = document.getElementById('register-strength');
const strengthText = document.getElementById('register-strength-text');

form.password.addEventListener('input', () => {
  const value = form.password.value;
  const { score, label } = passwordStrength(value);
  meter.dataset.score = String(value ? Math.max(1, score) : 0);
  strengthText.textContent = value
    ? `Strength: ${label}.${score < 3 ? ' Add length and mix letters, numbers and symbols.' : ''}`
    : 'Use 12 or more characters with a mix of letters, numbers and symbols.';
});

attachValidation(form, {
  name: [rules.required('Enter your full name'), rules.maxLength(80, 'Name must be 80 characters or fewer')],
  email: [rules.required('Enter your email address'), rules.email('Enter an email address like name@example.com')],
  store: [rules.required('Enter your store name')],
  password: [rules.required('Choose a password'), rules.minLength(8, 'Use at least 8 characters'), rules.strongPassword('Choose a stronger password')],
  confirm: [rules.required('Enter the password again'), rules.matches('password', 'The passwords do not match')],
  terms: [rules.required('Accept the terms to continue')],
}, {
  onSuccess: () => {
    form.hidden = true;
    success.hidden = false;
    success.focus();
  },
});
initPasswordToggles(form);
