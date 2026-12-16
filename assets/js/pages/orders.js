import { loadAll, showLoadError } from '../data.js';
import { escapeHtml, avatarHue, icon } from '../app.js';
import { sortRows, filterRows, paginate, pageList } from '../lib/table.js';
import { formatCurrency, formatDate, initials, humanize } from '../lib/format.js';

const form = document.getElementById('order-filters');
const body = document.getElementById('orders-body');
const summary = document.getElementById('orders-summary');
const pages = document.getElementById('orders-pages');
const headers = [...document.querySelectorAll('#orders-table th[data-sort]')];
const dialog = document.getElementById('order-dialog');

// Table state lives in the URL, so a filtered view can be bookmarked or shared.
const params = new URLSearchParams(location.search);
const state = {
  q: params.get('q') || '',
  status: params.get('status') || 'all',
  channel: params.get('channel') || 'all',
  size: Number(params.get('size')) || 10,
  page: Number(params.get('page')) || 1,
  sort: params.get('sort') || 'date',
  dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
};

function syncUrl() {
  const next = new URLSearchParams();
  if (state.q) next.set('q', state.q);
  if (state.status !== 'all') next.set('status', state.status);
  if (state.channel !== 'all') next.set('channel', state.channel);
  if (state.size !== 10) next.set('size', state.size);
  if (state.page > 1) next.set('page', state.page);
  if (state.sort !== 'date' || state.dir !== 'desc') {
    next.set('sort', state.sort);
    next.set('dir', state.dir);
  }
  const query = next.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

function visibleRows(orders) {
  const filtered = filterRows(orders, {
    query: state.q,
    fields: ['id', 'customer', 'email'],
    where: { status: state.status, channel: state.channel },
  });
  return sortRows(filtered, state.sort, state.dir);
}

async function init() {
  let app;
  let orders;
  try {
    [app, orders] = await loadAll(['app', 'orders']);
  } catch (error) {
    showLoadError(error);
    body.innerHTML = '<tr><td colspan="7" class="table-empty">No data loaded.</td></tr>';
    return;
  }
  const money = (v) => formatCurrency(v, app);

  form.q.value = state.q;
  form.status.value = [...form.status.options].some((o) => o.value === state.status) ? state.status : 'all';
  form.channel.value = [...form.channel.options].some((o) => o.value === state.channel) ? state.channel : 'all';
  form.size.value = String(state.size);
  const topSearch = document.getElementById('global-search');
  if (topSearch) topSearch.value = state.q;

  const render = () => {
    const rows = visibleRows(orders);
    const view = paginate(rows, state.page, state.size);
    state.page = view.page;

    body.innerHTML = view.items.length === 0
      ? `<tr><td colspan="7" class="table-empty">No orders match these filters. <button type="button" class="link-button" data-action="clear">Clear filters</button></td></tr>`
      : view.items.map((order) => `<tr>
        <td><button type="button" class="link-button id-link" data-order="${escapeHtml(order.id)}" aria-haspopup="dialog">${escapeHtml(order.id)}</button></td>
        <td><span class="person"><span class="avatar avatar-sm" style="--hue:${avatarHue(order.customer)}" aria-hidden="true">${escapeHtml(initials(order.customer))}</span>
          <span><a class="person-name" href="customer.html?id=${encodeURIComponent(order.customerId)}">${escapeHtml(order.customer)}</a><span class="person-meta">${escapeHtml(order.email)}</span></span></span></td>
        <td><time datetime="${escapeHtml(order.date)}">${formatDate(order.date)}</time></td>
        <td>${escapeHtml(order.channel)}</td>
        <td class="num">${order.items}</td>
        <td><span class="badge badge-${escapeHtml(order.status)}">${escapeHtml(humanize(order.status))}</span></td>
        <td class="num">${money(order.total)}</td>
      </tr>`).join('');

    summary.textContent = view.total === 0
      ? 'No matching orders'
      : `Showing ${view.from} to ${view.to} of ${view.total} orders`;

    headers.forEach((th) => {
      if (th.dataset.sort === state.sort) th.setAttribute('aria-sort', state.dir === 'asc' ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });

    const list = pageList(view.page, view.pages);
    pages.innerHTML = [
      `<li><button type="button" data-page="${view.page - 1}" aria-label="Previous page"${view.page === 1 ? ' disabled' : ''}>${icon('chevron-left', 'icon icon-sm')}</button></li>`,
      ...list.map((p) => (p === 'gap'
        ? '<li><span class="gap" aria-hidden="true">&hellip;</span></li>'
        : `<li><button type="button" data-page="${p}" aria-label="Page ${p}"${p === view.page ? ' aria-current="page"' : ''}>${p}</button></li>`)),
      `<li><button type="button" data-page="${view.page + 1}" aria-label="Next page"${view.page === view.pages ? ' disabled' : ''}>${icon('chevron-right', 'icon icon-sm')}</button></li>`,
    ].join('');
    syncUrl();
  };

  let typing;
  form.addEventListener('input', (event) => {
    if (event.target.name === 'q') {
      clearTimeout(typing);
      typing = setTimeout(() => {
        state.q = form.q.value.trim();
        state.page = 1;
        render();
      }, 150);
    }
  });
  form.addEventListener('change', (event) => {
    if (event.target.name === 'q') return;
    state[event.target.name] = event.target.name === 'size' ? Number(event.target.value) : event.target.value;
    state.page = 1;
    render();
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('reset', () => {
    Object.assign(state, { q: '', status: 'all', channel: 'all', size: 10, page: 1 });
    setTimeout(render);
  });

  headers.forEach((th) => th.querySelector('button').addEventListener('click', () => {
    const key = th.dataset.sort;
    if (state.sort === key) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
    else {
      state.sort = key;
      state.dir = ['date', 'total', 'items'].includes(key) ? 'desc' : 'asc';
    }
    render();
  }));

  pages.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled) return;
    state.page = Number(button.dataset.page);
    render();
    document.querySelector('#orders-pages [aria-current="page"]')?.focus();
  });

  body.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="clear"]')) {
      form.reset();
      return;
    }
    const trigger = event.target.closest('[data-order]');
    if (trigger) openOrder(orders.find((o) => o.id === trigger.dataset.order), money);
  });

  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-dialog]') || event.target === dialog) dialog.close();
  });

  document.getElementById('export-orders').addEventListener('click', () => {
    const rows = visibleRows(orders);
    const escape = (cell) => (/[",\n]/.test(String(cell)) ? `"${String(cell).replace(/"/g, '""')}"` : String(cell));
    const csv = [['Order', 'Date', 'Customer', 'Email', 'Channel', 'Items', 'Status', 'Payment', 'Total'],
      ...rows.map((o) => [o.id, o.date, o.customer, o.email, o.channel, o.items, o.status, o.payment, o.total])]
      .map((row) => row.map(escape).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'orbit-orders.csv' });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  render();
}

function openOrder(order, money) {
  if (!order) return;
  document.getElementById('order-dialog-title').textContent = `Order ${order.id}`;
  document.getElementById('order-dialog-customer').href = `customer.html?id=${encodeURIComponent(order.customerId)}`;
  const subtotal = order.lines.reduce((sum, line) => sum + line.qty * line.price, 0);
  const shipping = Math.max(0, order.total - subtotal);
  document.getElementById('order-dialog-content').innerHTML = `
    <dl class="dl-grid">
      <dt>Customer</dt><dd>${escapeHtml(order.customer)}</dd>
      <dt>Placed</dt><dd>${formatDate(order.date, { style: 'long' })}</dd>
      <dt>Status</dt><dd><span class="badge badge-${escapeHtml(order.status)}">${escapeHtml(humanize(order.status))}</span></dd>
      <dt>Payment</dt><dd>${escapeHtml(order.payment)}</dd>
      <dt>Channel</dt><dd>${escapeHtml(order.channel)}</dd>
    </dl>
    <div class="table-wrap order-lines">
      <table class="table">
        <caption class="visually-hidden">Items in order ${escapeHtml(order.id)}</caption>
        <thead><tr><th scope="col">Item</th><th scope="col" class="num">Qty</th><th scope="col" class="num">Price</th></tr></thead>
        <tbody>${order.lines.map((line) => `<tr><td>${escapeHtml(line.name)}</td><td class="num">${line.qty}</td><td class="num">${money(line.qty * line.price)}</td></tr>`).join('')}</tbody>
        <tfoot>
          <tr><th scope="row" colspan="2">Shipping</th><td class="num">${shipping ? money(shipping) : 'Free'}</td></tr>
          <tr><th scope="row" colspan="2">Total</th><td class="num"><strong>${money(order.total)}</strong></td></tr>
        </tfoot>
      </table>
    </div>`;
  dialog.showModal();
}

init();
