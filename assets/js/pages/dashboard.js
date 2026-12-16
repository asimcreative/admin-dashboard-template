import { loadAll, showLoadError } from '../data.js';
import { icon, escapeHtml, avatarHue } from '../app.js';
import { mountLineChart, mountBarChart, mountDonutChart } from '../chart-ui.js';
import { sparkline } from '../lib/charts.js';
import {
  formatCurrency, formatNumber, formatPercent, formatDate, percentChange, formatDelta, initials,
} from '../lib/format.js';

const RANGE_TEXT = {
  '7d': { compare: 'vs previous 7 days', unit: 'Orders per day', period: 'last 7 days' },
  '30d': { compare: 'vs previous 30 days', unit: 'Orders per day', period: 'last 30 days' },
  '12m': { compare: 'vs previous 12 months', unit: 'Orders per month', period: 'last 12 months' },
};

const STATUS_LABELS = {
  pending: 'Pending', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded',
};

function trend(change) {
  const direction = change === null || Math.abs(change) < 0.05 ? 'flat' : change > 0 ? 'up' : 'down';
  const iconName = direction === 'up' ? 'arrow-up' : direction === 'down' ? 'arrow-down' : 'chevron-right';
  const words = { up: 'up', down: 'down', flat: 'unchanged' }[direction];
  return `<span class="trend is-${direction}">${icon(iconName)}<span class="visually-hidden">${words} </span>${formatDelta(change)}</span>`;
}

function dataTable(caption, headers, rows) {
  return `<table class="table"><caption class="visually-hidden">${escapeHtml(caption)}</caption>
    <thead><tr>${headers.map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${escapeHtml(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.map((cell, i) => (i ? `<td class="num">${escapeHtml(cell)}</td>` : `<th scope="row">${escapeHtml(cell)}</th>`)).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

function toCsv(rows) {
  return rows.map((row) => row.map((cell) => {
    const text = String(cell);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(',')).join('\n');
}

async function init() {
  let app;
  let stats;
  let orders;
  let products;
  try {
    [app, stats, orders, products] = await loadAll(['app', 'stats', 'orders', 'products']);
  } catch (error) {
    showLoadError(error);
    return;
  }

  const money = (v) => formatCurrency(v, app);
  const moneyShort = (v) => formatCurrency(v, { ...app, compact: true });
  let range = document.querySelector('input[name="range"]:checked')?.value || '30d';
  const channelColours = ['series-1', 'series-2', 'series-3', 'series-4'];

  const current = () => stats.ranges[range];

  const revenueChart = mountLineChart(document.getElementById('revenue-chart'), {
    title: 'Revenue line chart',
    desc: 'Revenue for this period compared with the previous period.',
    labels: [],
    series: [],
    format: moneyShort,
  });
  const ordersChart = mountBarChart(document.getElementById('orders-chart'), {
    title: 'Orders bar chart',
    seriesName: 'Orders',
    labels: [],
    values: [],
    format: (v) => formatNumber(v),
  });
  const channelLegend = document.getElementById('channel-legend');
  const channelChart = mountDonutChart(document.getElementById('channel-chart'), {
    title: 'Orders by channel donut chart',
    labels: [],
    values: [],
    classNames: channelColours,
    format: (v) => `${formatNumber(v)} orders`,
    onActivate: (index) => {
      channelLegend.querySelectorAll('li').forEach((li, i) => li.classList.toggle('is-active', i === index));
    },
  });

  const renderKpis = () => {
    const { kpis, revenue, orders: orderSeries } = current();
    const text = RANGE_TEXT[range];
    const cards = {
      revenue: { value: money(kpis.revenue), change: percentChange(kpis.revenue, kpis.revenuePrev), spark: revenue },
      orders: { value: formatNumber(kpis.orders), change: percentChange(kpis.orders, kpis.ordersPrev), spark: orderSeries },
      customers: { value: formatNumber(kpis.customers), change: percentChange(kpis.customers, kpis.customersPrev), spark: orderSeries.map((v) => Math.round(v * 0.42)) },
      conversion: { value: formatPercent(kpis.conversion), change: percentChange(kpis.conversion, kpis.conversionPrev), spark: revenue.map((v, i) => v / (orderSeries[i] || 1)) },
    };
    for (const [key, card] of Object.entries(cards)) {
      const el = document.querySelector(`[data-kpi="${key}"]`);
      el.querySelector('[data-value]').textContent = card.value;
      el.querySelector('[data-compare]').innerHTML = `${trend(card.change)} ${escapeHtml(text.compare)}`;
      el.querySelector('[data-spark]').innerHTML = sparkline(card.spark, { width: 96, height: 32, label: `${el.querySelector('.kpi-label').textContent} trend, ${text.period}` });
    }
  };

  const renderCharts = () => {
    const data = current();
    const text = RANGE_TEXT[range];
    revenueChart.update({
      labels: data.labels,
      series: [
        { name: 'This period', values: data.revenue, className: 'series-1' },
        { name: 'Previous period', values: data.previous, className: 'series-muted', dashed: true },
      ],
    });
    const total = data.revenue.reduce((s, v) => s + v, 0);
    document.getElementById('revenue-subtitle').textContent = `${money(total)} in the ${text.period}, ${formatDelta(percentChange(total, data.previous.reduce((s, v) => s + v, 0)))} on the previous period`;
    document.getElementById('revenue-table').innerHTML = dataTable(
      'Revenue by date',
      ['Date', 'This period', 'Previous period'],
      data.labels.map((label, i) => [label, money(data.revenue[i]), money(data.previous[i])]),
    );

    ordersChart.update({ labels: data.labels, values: data.orders });
    document.getElementById('orders-chart-subtitle').textContent = `${text.unit}, ${text.period}`;
    document.getElementById('orders-table').innerHTML = dataTable(
      'Orders by date',
      ['Date', 'Orders'],
      data.labels.map((label, i) => [label, formatNumber(data.orders[i])]),
    );

    const totalOrders = data.kpis.orders;
    const counts = stats.channels.map((c) => Math.round((c.value / 100) * totalOrders));
    channelChart.update({
      labels: stats.channels.map((c) => c.label),
      values: counts,
      centerValue: formatNumber(totalOrders, { compact: totalOrders >= 10000 }),
      centerLabel: 'orders',
    });
    channelLegend.innerHTML = stats.channels.map((c, i) => `<li>
      <span class="chart-key is-rect ${channelColours[i]}"></span>
      <span>${escapeHtml(c.label)}</span>
      <span class="num">${formatNumber(counts[i])}</span>
      <strong class="num">${c.value}%</strong>
    </li>`).join('');
  };

  const renderRecentOrders = () => {
    const rows = orders.slice(0, 6);
    document.getElementById('recent-orders').innerHTML = rows.map((order) => `<tr>
      <td><a href="orders.html?q=${encodeURIComponent(order.id)}" class="id-link">${escapeHtml(order.id)}</a></td>
      <td><span class="person"><span class="avatar avatar-sm" style="--hue:${avatarHue(order.customer)}" aria-hidden="true">${escapeHtml(initials(order.customer))}</span>
        <a class="person-name" href="customer.html?id=${encodeURIComponent(order.customerId)}">${escapeHtml(order.customer)}</a></span></td>
      <td>${formatDate(order.date, { style: 'short' })}</td>
      <td><span class="badge badge-${order.status}">${STATUS_LABELS[order.status] || order.status}</span></td>
      <td class="num">${money(order.total)}</td>
    </tr>`).join('');
  };

  const renderTopProducts = () => {
    const top = [...products].sort((a, b) => b.sold - a.sold).slice(0, 5);
    const max = top[0]?.sold || 1;
    document.getElementById('top-products').innerHTML = top.map((p) => `<li class="rank-item">
      <span class="product-thumb product-thumb-sm shape-${escapeHtml(p.shape)}" style="--hue:${Number(p.hue)}" aria-hidden="true"></span>
      <span class="rank-main">
        <span class="rank-row"><span class="rank-name">${escapeHtml(p.name)}</span><span class="num">${formatNumber(p.sold)} sold</span></span>
        <span class="progress" aria-hidden="true"><span style="width:${((p.sold / max) * 100).toFixed(1)}%"></span></span>
        <span class="rank-meta">${escapeHtml(p.category)} &middot; ${money(p.sold * p.price)} revenue</span>
      </span>
    </li>`).join('');
  };

  const renderGoals = () => {
    document.getElementById('goals').innerHTML = stats.goals.map((goal) => {
      const pct = Math.min(100, Math.round((goal.value / goal.target) * 100));
      const fmt = (v) => (goal.unit === '%' ? `${v}%` : goal.target >= 10000 ? money(v) : formatNumber(v));
      return `<li class="goal">
        <span class="rank-row"><span class="rank-name">${escapeHtml(goal.label)}</span><strong class="num">${pct}%</strong></span>
        <span class="progress" role="progressbar" aria-label="${escapeHtml(goal.label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></span>
        <span class="rank-meta">${fmt(goal.value)} of ${fmt(goal.target)}</span>
      </li>`;
    }).join('');
  };

  const renderRange = () => {
    renderKpis();
    renderCharts();
  };

  document.getElementById('range-picker').addEventListener('change', (event) => {
    range = event.target.value;
    renderRange();
  });

  document.getElementById('download-report').addEventListener('click', () => {
    const data = current();
    const csv = toCsv([
      ['Period', 'Revenue', 'Previous period revenue', 'Orders'],
      ...data.labels.map((label, i) => [label, data.revenue[i], data.previous[i], data.orders[i]]),
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `orbit-report-${range}.csv` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  renderRange();
  renderRecentOrders();
  renderTopProducts();
  renderGoals();
}

init();
