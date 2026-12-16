import { attachValidation, initPasswordToggles } from '../form-ui.js';
import { rules } from '../lib/validate.js';

const form = document.getElementById('login-form');
const success = document.getElementById('login-success');

attachValidation(form, {
  email: [rules.required('Enter your email address'), rules.email('Enter an email address like name@example.com')],
  password: [rules.required('Enter your password'), rules.minLength(8, 'Passwords are at least 8 characters')],
}, {
  onSuccess: () => {
    form.hidden = true;
    success.hidden = false;
    success.focus();
  },
});
initPasswordToggles(form);

document.getElementById('fill-demo').addEventListener('click', () => {
  form.email.value = 'hira@example.com';
  form.password.value = 'orbit-demo-2026';
  form.querySelector('[type="submit"]').focus();
});
