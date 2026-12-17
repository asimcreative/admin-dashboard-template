import { toast, setTheme, getThemePreference } from '../app.js';
import { attachValidation, initPasswordToggles } from '../form-ui.js';
import { rules, passwordStrength } from '../lib/validate.js';

/* Tabs: progressive enhancement. Without JavaScript every section is shown. */

const tablist = document.querySelector('[role="tablist"]');
const tabs = [...tablist.querySelectorAll('[role="tab"]')];
const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

function selectTab(tab, { focus = false, updateHash = true } = {}) {
  tabs.forEach((t, i) => {
    const selected = t === tab;
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
    panels[i].hidden = !selected;
  });
  if (focus) tab.focus();
  if (updateHash) history.replaceState(null, '', `#${tab.getAttribute('aria-controls')}`);
}

panels.forEach((panel, i) => {
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tabs[i].id);
  panel.tabIndex = 0;
});
tablist.hidden = false;
tabs.forEach((tab) => tab.addEventListener('click', () => selectTab(tab)));
tablist.addEventListener('keydown', (event) => {
  const index = tabs.indexOf(document.activeElement);
  if (index === -1) return;
  const moves = { ArrowRight: 1, ArrowLeft: -1, Home: -index, End: tabs.length - 1 - index };
  if (!(event.key in moves)) return;
  event.preventDefault();
  selectTab(tabs[(index + moves[event.key] + tabs.length) % tabs.length], { focus: true });
});

const fromHash = () => tabs.find((t) => `#${t.getAttribute('aria-controls')}` === location.hash) || tabs[0];
selectTab(fromHash(), { updateHash: false });
window.addEventListener('hashchange', () => selectTab(fromHash(), { updateHash: false }));

/* Profile */

const profile = document.getElementById('profile-form');
const bio = document.getElementById('bio');
const bioCount = document.getElementById('bio-count');
const BIO_MAX = 280;
const updateCount = () => {
  const left = BIO_MAX - bio.value.length;
  bioCount.textContent = left >= 0 ? `${left} characters left` : `${-left} characters too many`;
};
bio.addEventListener('input', updateCount);
profile.addEventListener('reset', () => setTimeout(updateCount));
updateCount();

attachValidation(profile, {
  firstName: [rules.required('Enter your first name'), rules.maxLength(40, 'First name must be 40 characters or fewer')],
  lastName: [rules.required('Enter your last name'), rules.maxLength(40, 'Last name must be 40 characters or fewer')],
  email: [rules.required('Enter your email address'), rules.email('Enter an email address like name@example.com')],
  username: [
    rules.required('Choose a username'),
    rules.pattern(/^[a-z0-9._]{3,20}$/, 'Use 3 to 20 lowercase letters, numbers, dots or underscores'),
  ],
  website: [rules.url('Enter a full web address starting with https://')],
  bio: [rules.maxLength(BIO_MAX, `Keep your bio to ${BIO_MAX} characters`)],
}, {
  onSuccess: (values) => toast(`Profile saved for ${values.firstName} ${values.lastName} (demo only, not sent anywhere).`),
});

/* Notifications */

document.getElementById('notifications-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const on = [...event.target.querySelectorAll('input:checked')].length;
  toast(`Notification preferences saved: ${on} email types on.`);
});

/* Security */

const passwordForm = document.getElementById('password-form');
// The published demo leaves this form out (see scripts/build-pages.mjs).
if (passwordForm) {
  const meter = document.getElementById('strength-meter');
  const strengthText = document.getElementById('strength-text');
  passwordForm.newPassword.addEventListener('input', (event) => {
    const { score, label } = passwordStrength(event.target.value);
    meter.dataset.score = String(event.target.value ? Math.max(1, score) : 0);
    strengthText.textContent = event.target.value
      ? `Strength: ${label}.${score < 3 ? ' Add length and mix letters, numbers and symbols.' : ''}`
      : 'Use 12 or more characters with a mix of letters, numbers and symbols.';
  });

  attachValidation(passwordForm, {
    currentPassword: [rules.required('Enter your current password')],
    newPassword: [rules.required('Enter a new password'), rules.minLength(8, 'Use at least 8 characters'), rules.strongPassword('Choose a stronger password')],
    confirmPassword: [rules.required('Enter the new password again'), rules.matches('newPassword', 'The passwords do not match')],
  }, {
    onSuccess: (values, form) => {
      form.reset();
      meter.dataset.score = '0';
      toast('Password updated (demo only, nothing was changed).');
    },
  });
  initPasswordToggles(passwordForm);
}

const dialog = document.getElementById('delete-dialog');
const deleteForm = document.getElementById('delete-form');
document.getElementById('open-delete').addEventListener('click', () => {
  deleteForm.reset();
  dialog.showModal();
});
document.getElementById('cancel-delete').addEventListener('click', () => dialog.close());
attachValidation(deleteForm, {
  confirm: [rules.required('Type DELETE to confirm'), rules.pattern(/^DELETE$/, 'Type DELETE in capital letters')],
}, {
  summary: false,
  onSuccess: () => {
    dialog.close();
    toast('Demo: the account was not deleted.', 'info');
  },
});

/* Appearance */

const themeRadios = document.querySelectorAll('input[name="theme"]');
const syncTheme = () => themeRadios.forEach((radio) => { radio.checked = radio.value === getThemePreference(); });
themeRadios.forEach((radio) => radio.addEventListener('change', () => setTheme(radio.value)));
document.addEventListener('themechange', syncTheme);
syncTheme();

const collapsed = document.getElementById('pref-collapsed');
collapsed.checked = document.documentElement.dataset.sidebar === 'collapsed';
collapsed.addEventListener('change', () => {
  try {
    if (collapsed.checked) localStorage.setItem('orbit-sidebar', 'collapsed');
    else localStorage.removeItem('orbit-sidebar');
  } catch {
    // Storage blocked: nothing to remember.
  }
  if (collapsed.checked) document.documentElement.dataset.sidebar = 'collapsed';
  else delete document.documentElement.dataset.sidebar;
  document.dispatchEvent(new CustomEvent('layoutchange'));
  toast(collapsed.checked ? 'Sidebar will start collapsed.' : 'Sidebar will start expanded.');
});
