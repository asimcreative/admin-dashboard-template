// App shell: sidebar (collapsible rail and mobile drawer), topbar menus,
// notifications, theme switcher, toasts and keyboard shortcuts.
// Every page loads this module; page modules import the helpers they need.

import { loadJSON } from './data.js';
import { timeAgo } from './lib/format.js';

const root = document.documentElement;
const ICONS = 'assets/img/icons.svg';
const mobileQuery = window.matchMedia('(max-width: 1023.98px)');
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

export function icon(name, className = 'icon') {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="${ICONS}#i-${name}"></use></svg>`;
}

// Escapes text for the few places where markup is built as a string.
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// A stable colour for an avatar, picked from the person's name.
export function avatarHue(name = '') {
  let hash = 0;
  for (const char of String(name)) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return hash % 360;
}

function store(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the setting simply lasts for this page view.
  }
}

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/* Theme ----------------------------------------------------------------- */

export function getThemePreference() {
  return read('orbit-theme') || 'system';
}

export function setTheme(pref) {
  const dark = pref === 'dark' || (pref === 'system' && darkQuery.matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.themePref = pref;
  store('orbit-theme', pref === 'system' ? null : pref);
  updateThemeButtons();
  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: root.dataset.theme, pref } }));
}

function updateThemeButtons() {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  document.querySelectorAll('[data-action="toggle-theme"]').forEach((button) => {
    button.setAttribute('aria-label', `Switch to ${next} theme`);
    button.title = `Switch to ${next} theme`;
  });
}

function initTheme() {
  updateThemeButtons();
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="toggle-theme"]')) {
      setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
    }
  });
  darkQuery.addEventListener('change', () => {
    if (getThemePreference() === 'system') setTheme('system');
  });
}

/* Sidebar ---------------------------------------------------------------- */

function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const main = document.querySelector('.app-main');
  const toggles = document.querySelectorAll('[data-action="toggle-sidebar"]');
  const backdrop = document.querySelector('.sidebar-backdrop');
  if (!sidebar || toggles.length === 0) return;
  let lastToggle = toggles[0];

  const isOpen = () => root.dataset.drawer === 'open';

  const sync = () => {
    const expanded = mobileQuery.matches ? isOpen() : root.dataset.sidebar !== 'collapsed';
    toggles.forEach((button) => {
      button.setAttribute('aria-expanded', String(expanded));
      button.setAttribute('aria-label', mobileQuery.matches
        ? (expanded ? 'Close navigation' : 'Open navigation')
        : (expanded ? 'Collapse sidebar' : 'Expand sidebar'));
    });
    if (main) main.inert = mobileQuery.matches && isOpen();
  };

  const openDrawer = () => {
    root.dataset.drawer = 'open';
    sync();
    const current = sidebar.querySelector('[aria-current="page"]') || sidebar.querySelector('a, button');
    // Reading layout applies the new styles, so the drawer is visible and can take focus.
    void sidebar.offsetWidth;
    current?.focus();
  };

  const closeDrawer = (returnFocus = true) => {
    if (!isOpen()) return;
    delete root.dataset.drawer;
    sync();
    if (returnFocus) lastToggle.focus();
  };

  toggles.forEach((button) => button.addEventListener('click', () => {
    lastToggle = button;
    if (mobileQuery.matches) {
      if (isOpen()) closeDrawer();
      else openDrawer();
      return;
    }
    const collapsed = root.dataset.sidebar === 'collapsed';
    if (collapsed) delete root.dataset.sidebar;
    else root.dataset.sidebar = 'collapsed';
    store('orbit-sidebar', collapsed ? null : 'collapsed');
    sync();
    document.dispatchEvent(new CustomEvent('layoutchange'));
  }));

  sidebar.querySelector('[data-action="close-drawer"]')?.addEventListener('click', () => closeDrawer());
  backdrop?.addEventListener('click', () => closeDrawer());

  sidebar.addEventListener('keydown', (event) => {
    if (!mobileQuery.matches || !isOpen()) return;
    if (event.key === 'Escape') {
      closeDrawer();
      return;
    }
    // Keep Tab inside the open drawer.
    if (event.key === 'Tab') {
      const focusable = [...sidebar.querySelectorAll('a[href], button:not([disabled])')]
        .filter((el) => el.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  mobileQuery.addEventListener('change', () => {
    closeDrawer(false);
    sync();
  });
  sync();
}

/* Disclosure menus (notifications, profile) ------------------------------ */

function initMenus() {
  const buttons = [...document.querySelectorAll('[data-menu-button]')];

  const close = (button, returnFocus = false) => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (returnFocus) button.focus();
  };

  buttons.forEach((button) => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel) return;
    button.addEventListener('click', () => {
      const willOpen = panel.hidden;
      buttons.forEach((other) => close(other));
      if (willOpen) {
        panel.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        button.dispatchEvent(new CustomEvent('menuopen', { bubbles: true }));
      }
    });
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close(button, true);
    });
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close(button);
    });
    button.closest('.menu')?.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !button.closest('.menu').contains(event.relatedTarget)) close(button);
    });
  });

  document.addEventListener('click', (event) => {
    buttons.forEach((button) => {
      if (!button.closest('.menu').contains(event.target)) close(button);
    });
  });
}

/* Notifications ---------------------------------------------------------- */

const NOTIFICATION_ICONS = { order: 'cart', payment: 'dollar', stock: 'alert', customer: 'user-plus', review: 'star' };
const NOTIFICATION_TONES = { payment: 'is-success', stock: 'is-warning', review: '' };

async function initNotifications() {
  const list = document.getElementById('notification-list');
  const button = document.querySelector('[aria-controls="notifications-panel"]');
  const badge = button?.querySelector('.badge-dot');
  const markAll = document.querySelector('[data-action="mark-all-read"]');
  if (!list || !button) return;

  let items = [];
  try {
    items = await loadJSON('notifications');
  } catch {
    list.innerHTML = '<li class="notification"><span class="notification-meta">Notifications are unavailable.</span></li>';
    return;
  }

  const render = () => {
    const unread = items.filter((item) => item.unread).length;
    list.innerHTML = items.map((item) => {
      const when = timeAgo(new Date(Date.now() - item.minutesAgo * 60000));
      return `<li class="notification${item.unread ? ' is-unread' : ''}">
        <span class="notification-icon ${NOTIFICATION_TONES[item.type] ?? ''}">${icon(NOTIFICATION_ICONS[item.type] || 'bell')}</span>
        <span class="notification-body">
          <span class="notification-title">${escapeHtml(item.title)}${item.unread ? '<span class="visually-hidden"> (unread)</span>' : ''}</span>
          <span class="notification-meta">${escapeHtml(item.text)}</span>
          <span class="notification-meta"><time datetime="${new Date(Date.now() - item.minutesAgo * 60000).toISOString()}">${when}</time></span>
        </span>
      </li>`;
    }).join('');
    button.setAttribute('aria-label', unread ? `Notifications, ${unread} unread` : 'Notifications');
    if (badge) {
      badge.textContent = String(unread);
      badge.hidden = unread === 0;
    }
    if (markAll) markAll.disabled = unread === 0;
  };

  markAll?.addEventListener('click', () => {
    items = items.map((item) => ({ ...item, unread: false }));
    render();
    toast('All notifications marked as read.');
  });
  render();
}

/* Toasts ----------------------------------------------------------------- */

let toastRegion;

export function toast(message, type = 'success') {
  if (!toastRegion) return;
  const item = document.createElement('div');
  item.className = `toast${type === 'info' ? ' is-info' : ''}`;
  item.innerHTML = icon(type === 'info' ? 'info' : 'check-circle');
  const text = document.createElement('span');
  text.textContent = message;
  item.append(text);
  toastRegion.append(item);
  setTimeout(() => item.remove(), 4500);
}

function initToasts() {
  toastRegion = document.createElement('div');
  toastRegion.className = 'toast-region';
  toastRegion.setAttribute('role', 'status');
  toastRegion.setAttribute('aria-live', 'polite');
  document.body.append(toastRegion);
}

/* Keyboard shortcut: "/" focuses the search box -------------------------- */

function initShortcuts() {
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const search = document.getElementById('global-search');
    if (search) {
      event.preventDefault();
      search.focus();
    }
  });
}

/* Demo-only links: show a note instead of navigating to a missing page ---- */

function initDemoLinks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-demo]');
    if (!link) return;
    event.preventDefault();
    toast(link.dataset.demo, 'info');
  });
}

initToasts();
initTheme();
initSidebar();
initMenus();
initShortcuts();
initDemoLinks();
initNotifications();
