import { loadAll, showLoadError } from '../data.js';
import { escapeHtml, toast } from '../app.js';
import { invoiceTotals, effectiveStatus, daysBetween } from '../lib/invoice.js';
import { formatCurrency, formatDate, humanize } from '../lib/format.js';

const list = document.getElementById('invoice-list');
const filters = document.getElementById('invoice-filters');
const today = new Date().toISOString().slice(0, 10);

async function init() {
  let app;
  let invoices;
  try {
    [app, invoices] = await loadAll(['app', 'invoices']);
  } catch (error) {
    showLoadError(error);
    return;
  }
  const money = (v) => formatCurrency(v, app);
  invoices = invoices.map((inv) => ({ ...inv, totals: invoiceTotals(inv), state: effectiveStatus(inv, today) }));

  let filter = 'all';
  let selectedId = new URLSearchParams(location.search).get('id') || invoices[0]?.id;

  const renderStats = () => {
    const sum = (rows) => rows.reduce((total, inv) => total + inv.totals.total, 0);
    const open = invoices.filter((inv) => ['sent', 'overdue'].includes(inv.state));
    const overdue = invoices.filter((inv) => inv.state === 'overdue');
    const paid = invoices.filter((inv) => inv.state === 'paid');
    const set = (key, value, note) => {
      document.querySelector(`[data-stat="${key}"]`).textContent = value;
      document.querySelector(`[data-stat-note="${key}"]`).textContent = note;
    };
    set('outstanding', money(sum(open)), `${open.length} unpaid invoices`);
    set('overdue', money(sum(overdue)), `${overdue.length} past the due date`);
    set('paid', money(sum(paid)), `${paid.length} invoices settled`);
    for (const chip of filters.querySelectorAll('[data-status]')) {
      const count = chip.dataset.status === 'all' ? invoices.length : invoices.filter((inv) => inv.state === chip.dataset.status).length;
      chip.innerHTML = `${humanize(chip.dataset.status)} <span class="chip-count">${count}</span>`;
    }
  };

  const renderList = () => {
    const rows = filter === 'all' ? invoices : invoices.filter((inv) => inv.state === filter);
    list.innerHTML = rows.length === 0
      ? '<li class="empty-state">No invoices with this status.</li>'
      : rows.map((inv) => `<li>
        <a class="invoice-item" href="?id=${encodeURIComponent(inv.id)}" data-id="${escapeHtml(inv.id)}"${inv.id === selectedId ? ' aria-current="true"' : ''}>
          <span class="invoice-item-main">
            <span class="person-name">${escapeHtml(inv.customer)}</span>
            <span class="person-meta">${escapeHtml(inv.id)} &middot; due ${formatDate(inv.due, { style: 'short' })}</span>
          </span>
          <span class="invoice-item-side">
            <strong class="num">${money(inv.totals.total)}</strong>
            <span class="badge badge-${escapeHtml(inv.state)}">${escapeHtml(humanize(inv.state))}</span>
          </span>
        </a>
      </li>`).join('');
  };

  const renderPreview = () => {
    const inv = invoices.find((i) => i.id === selectedId);
    if (!inv) return;
    const { totals } = inv;
    document.getElementById('invoice-title').textContent = `Invoice ${inv.id}`;
    document.getElementById('invoice-status').innerHTML = `<span class="badge badge-${escapeHtml(inv.state)}">${escapeHtml(humanize(inv.state))}</span>`;
    document.getElementById('invoice-bill-to').innerHTML = [inv.customer, ...inv.address, inv.email].map(escapeHtml).join('<br>');
    const dueIn = daysBetween(today, inv.due);
    const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
    const dueNote = inv.state === 'paid' ? 'Paid' : dueIn < 0 ? `${days(-dueIn)} overdue` : dueIn === 0 ? 'Due today' : `Due in ${days(dueIn)}`;
    document.getElementById('invoice-dates').innerHTML = `
      <dt>Issued</dt><dd>${formatDate(inv.issued)}</dd>
      <dt>Due</dt><dd>${formatDate(inv.due)}</dd>
      <dt>Terms</dt><dd>${escapeHtml(dueNote)}</dd>`;
    document.getElementById('invoice-items').innerHTML = inv.items.map((item, i) => `<tr>
      <td class="invoice-desc">${escapeHtml(item.description)}</td>
      <td class="num">${item.qty}</td>
      <td class="num">${money(item.unitPrice)}</td>
      <td class="num">${money(totals.lines[i])}</td>
    </tr>`).join('');
    document.getElementById('invoice-totals').innerHTML = `
      <dt>Subtotal</dt><dd class="num">${money(totals.subtotal)}</dd>
      ${totals.discount ? `<dt>Discount</dt><dd class="num">&minus;${money(totals.discount)}</dd>` : ''}
      <dt>Tax (${inv.taxRate}%)</dt><dd class="num">${money(totals.tax)}</dd>
      <dt class="invoice-grand">Total due</dt><dd class="num invoice-grand">${money(inv.state === 'paid' ? 0 : totals.total)}</dd>`;
    document.getElementById('invoice-notes').textContent = inv.notes;
    const markPaid = document.getElementById('mark-paid');
    markPaid.disabled = inv.state === 'paid' || inv.state === 'draft';
  };

  const renderAll = () => {
    renderStats();
    renderList();
    renderPreview();
  };

  filters.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-status]');
    if (!chip) return;
    filter = chip.dataset.status;
    filters.querySelectorAll('[data-status]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    renderList();
  });

  list.addEventListener('click', (event) => {
    const link = event.target.closest('[data-id]');
    if (!link) return;
    event.preventDefault();
    selectedId = link.dataset.id;
    history.replaceState(null, '', `?id=${encodeURIComponent(selectedId)}`);
    renderList();
    renderPreview();
    if (window.matchMedia('(max-width: 1199.98px)').matches) {
      document.getElementById('invoice-preview').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  document.getElementById('print-invoice').addEventListener('click', () => window.print());
  document.getElementById('mark-paid').addEventListener('click', () => {
    const inv = invoices.find((i) => i.id === selectedId);
    if (!inv) return;
    inv.state = 'paid';
    renderAll();
    toast(`${inv.id} marked as paid (demo only, not saved).`);
  });

  renderAll();
}

init();
