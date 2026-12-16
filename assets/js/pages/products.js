import { loadAll, showLoadError } from '../data.js';
import { escapeHtml, icon } from '../app.js';
import { sortRows, filterRows } from '../lib/table.js';
import { formatCurrency, formatNumber, humanize } from '../lib/format.js';

const form = document.getElementById('product-filters');
const list = document.getElementById('product-list');
const summary = document.getElementById('products-summary');

async function init() {
  let app;
  let products;
  try {
    [app, products] = await loadAll(['app', 'products']);
  } catch (error) {
    showLoadError(error);
    return;
  }
  const money = (v) => formatCurrency(v, app);

  // Summary cards
  const stat = (key, value) => { document.querySelector(`[data-stat="${key}"]`).textContent = value; };
  stat('count', formatNumber(products.length));
  stat('value', formatCurrency(products.reduce((sum, p) => sum + p.price * p.stock, 0), { ...app, compact: true }));
  stat('low', formatNumber(products.filter((p) => p.status === 'low-stock').length));
  stat('out', formatNumber(products.filter((p) => p.status === 'out-of-stock').length));

  // Category options come from the data, so new categories appear automatically.
  const categories = [...new Set(products.map((p) => p.category))].sort();
  form.category.insertAdjacentHTML('beforeend', categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join(''));

  const render = () => {
    const [key, dir] = form.sort.value.split(':');
    const rows = sortRows(filterRows(products, {
      query: form.q.value,
      fields: ['name', 'sku', 'category'],
      where: { category: form.category.value, status: form.status.value },
    }), key, dir);

    summary.textContent = `${rows.length} of ${products.length} products`;
    if (rows.length === 0) {
      list.innerHTML = `<li class="empty-state">${icon('box')}<p>No products match these filters.</p></li>`;
      return;
    }
    list.innerHTML = rows.map((p) => `<li class="product-card">
      <span class="product-thumb shape-${escapeHtml(p.shape)}" style="--hue:${Number(p.hue)}" aria-hidden="true"></span>
      <div class="product-info">
        <h3 class="product-name">${escapeHtml(p.name)}</h3>
        <p class="product-meta">${escapeHtml(p.category)} &middot; <span class="mono">${escapeHtml(p.sku)}</span></p>
      </div>
      <p class="product-price num">${money(p.price)}</p>
      <p class="product-stock"><span class="badge badge-${escapeHtml(p.status)}">${escapeHtml(humanize(p.status))}</span> <span class="muted num">${formatNumber(p.stock)} left</span></p>
      <p class="product-foot">
        <span class="rating">${icon('star', 'icon icon-sm')}<span class="visually-hidden">Rating: </span>${p.rating.toFixed(1)}</span>
        <span class="num">${formatNumber(p.sold)} sold</span>
      </p>
    </li>`).join('');
  };

  form.addEventListener('input', render);
  form.addEventListener('submit', (event) => event.preventDefault());
  document.querySelectorAll('input[name="view"]').forEach((radio) => radio.addEventListener('change', () => {
    list.classList.toggle('is-list', radio.value === 'list' && radio.checked);
  }));
  render();
}

init();
