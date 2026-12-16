import { loadAll, showLoadError } from '../data.js';
import { escapeHtml, avatarHue, toast } from '../app.js';
import { mountBarChart } from '../chart-ui.js';
import { filterRows, sortRows } from '../lib/table.js';
import { formatCurrency, formatDate, formatNumber, initials, humanize } from '../lib/format.js';

const MONTHS = [['2026-10', 'Oct'], ['2026-11', 'Nov'], ['2026-12', 'Dec']];

function readNotes(id) {
  try {
    return JSON.parse(localStorage.getItem(`orbit-notes-${id}`)) || [];
  } catch {
    return [];
  }
}

function saveNotes(id, notes) {
  try {
    localStorage.setItem(`orbit-notes-${id}`, JSON.stringify(notes));
  } catch {
    // Storage blocked: the note stays until the page is reloaded.
  }
}

async function init() {
  let app;
  let customers;
  let orders;
  try {
    [app, customers, orders] = await loadAll(['app', 'customers', 'orders']);
  } catch (error) {
    showLoadError(error);
    return;
  }
  const money = (v) => formatCurrency(v, app);
  const id = new URLSearchParams(location.search).get('id') || customers[0].id;
  const customer = customers.find((c) => c.id === id);

  // Directory of all customers, filterable.
  const directory = document.getElementById('customer-directory');
  const renderDirectory = (query = '') => {
    const rows = sortRows(filterRows(customers, { query, fields: ['name', 'city', 'country', 'email'] }), 'name');
    directory.innerHTML = rows.length === 0
      ? '<li class="muted">No customers match.</li>'
      : rows.map((c) => `<li><a class="directory-link" href="customer.html?id=${encodeURIComponent(c.id)}"${c.id === id ? ' aria-current="page"' : ''}>
        <span class="avatar avatar-sm" style="--hue:${avatarHue(c.name)}" aria-hidden="true">${escapeHtml(initials(c.name))}</span>
        <span><span class="person-name">${escapeHtml(c.name)}</span><span class="person-meta">${escapeHtml(c.city)}, ${escapeHtml(c.country)}</span></span>
      </a></li>`).join('');
  };
  document.getElementById('customer-filter').addEventListener('input', (event) => renderDirectory(event.target.value));
  renderDirectory();

  if (!customer) {
    document.getElementById('customer-heading').textContent = 'Customer not found';
    document.getElementById('crumb-name').textContent = 'Not found';
    document.getElementById('customer-subtitle').textContent = `There is no customer with the ID "${id}". Pick one from the list.`;
    document.title = 'Customer not found · Orbit Admin';
    return;
  }

  document.title = `${customer.name} · Customers · Orbit Admin`;
  document.getElementById('customer-heading').textContent = customer.name;
  document.getElementById('crumb-name').textContent = customer.name;
  document.getElementById('customer-subtitle').textContent = `Customer since ${formatDate(customer.joined, { style: 'long' })}`;
  document.getElementById('customer-email').href = `mailto:${customer.email}`;

  const avatar = document.getElementById('profile-avatar');
  avatar.textContent = initials(customer.name);
  avatar.style.setProperty('--hue', avatarHue(customer.name));
  document.getElementById('profile-title').textContent = customer.name;
  document.getElementById('profile-email').textContent = customer.email;
  document.getElementById('profile-status').innerHTML = `<span class="badge badge-${escapeHtml(customer.status)}">${escapeHtml(humanize(customer.status))}</span>`;
  document.getElementById('profile-tags').innerHTML = customer.tags.map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`).join('');

  const mine = sortRows(orders.filter((o) => o.customerId === customer.id), 'date', 'desc');
  const counted = mine.filter((o) => !['cancelled', 'refunded'].includes(o.status));
  const spend = counted.reduce((sum, o) => sum + o.total, 0);

  document.getElementById('profile-details').innerHTML = `
    <dt>Customer ID</dt><dd class="mono">${escapeHtml(customer.id)}</dd>
    <dt>Location</dt><dd>${escapeHtml(customer.city)}, ${escapeHtml(customer.country)}</dd>
    <dt>Joined</dt><dd>${formatDate(customer.joined)}</dd>
    <dt>Last order</dt><dd>${mine[0] ? formatDate(mine[0].date) : 'No orders yet'}</dd>`;

  const stat = (key, value) => { document.querySelector(`[data-stat="${key}"]`).textContent = value; };
  stat('spend', money(spend));
  stat('orders', formatNumber(mine.length));
  stat('average', counted.length ? money(spend / counted.length) : money(0));

  const monthly = MONTHS.map(([key]) => counted.filter((o) => o.date.startsWith(key)).reduce((sum, o) => sum + o.total, 0));
  const spendChart = document.getElementById('spend-chart');
  if (monthly.some((v) => v > 0)) {
    mountBarChart(spendChart, {
      title: `Monthly spend for ${customer.name}`,
      seriesName: 'Spend',
      labels: MONTHS.map(([, label]) => label),
      values: monthly,
      format: (v) => formatCurrency(v, { ...app, compact: true }),
      height: 200,
    });
  } else {
    spendChart.innerHTML = '<p class="empty-state">No completed orders in this period.</p>';
  }

  document.getElementById('customer-orders').innerHTML = mine.length === 0
    ? '<tr><td colspan="5" class="table-empty">This customer has no orders yet.</td></tr>'
    : mine.map((o) => `<tr>
      <td><a class="id-link" href="orders.html?q=${encodeURIComponent(o.id)}">${escapeHtml(o.id)}</a></td>
      <td>${formatDate(o.date)}</td>
      <td><span class="badge badge-${escapeHtml(o.status)}">${escapeHtml(humanize(o.status))}</span></td>
      <td class="num">${o.items}</td>
      <td class="num">${money(o.total)}</td>
    </tr>`).join('');

  // Notes: the sample note from the data plus any added in this browser.
  const noteList = document.getElementById('note-list');
  const renderNotes = () => {
    const notes = [{ text: customer.notes, date: customer.joined, author: 'Imported' }, ...readNotes(customer.id)];
    noteList.innerHTML = notes.map((n) => `<li class="note"><p>${escapeHtml(n.text)}</p><p class="person-meta">${escapeHtml(n.author)} &middot; ${formatDate(n.date)}</p></li>`).join('');
  };
  renderNotes();

  const form = document.getElementById('note-form');
  const field = form.note;
  const error = document.getElementById('note-error');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (text.length < 3) {
      error.textContent = 'Write at least 3 characters.';
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }
    error.textContent = '';
    field.removeAttribute('aria-invalid');
    saveNotes(customer.id, [...readNotes(customer.id), { text, date: new Date().toISOString().slice(0, 10), author: 'Hira Qureshi' }]);
    field.value = '';
    renderNotes();
    toast('Note saved in this browser.');
  });
}

init();
