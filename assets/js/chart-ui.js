// Browser side of the chart module: renders charts at the container's real
// width, re-renders on resize and theme change, and adds the hover layer
// (crosshair and tooltip) plus arrow-key reading for keyboard users.

import { lineChart, layoutLine, barChart, layoutBars, donutChart } from './lib/charts.js';

let uid = 0;

function setup(container, label) {
  container.classList.add('chart');
  container.tabIndex = 0;
  container.setAttribute('role', 'group');
  container.setAttribute('aria-label', `${label}. Use the left and right arrow keys to read each value.`);
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip';
  tooltip.hidden = true;
  const live = document.createElement('p');
  live.className = 'visually-hidden';
  live.setAttribute('aria-live', 'polite');
  return { tooltip, live };
}

// Fills the tooltip with textContent only: labels come from data and are never parsed as HTML.
function fillTooltip(tooltip, heading, rows) {
  tooltip.replaceChildren();
  const title = document.createElement('p');
  title.className = 'chart-tooltip-title';
  title.textContent = heading;
  tooltip.append(title);
  for (const row of rows) {
    const line = document.createElement('p');
    line.className = 'chart-tooltip-row';
    const key = document.createElement('span');
    key.className = `chart-key ${row.className || ''} ${row.shape === 'rect' ? 'is-rect' : ''}${row.dashed ? ' is-dashed' : ''}`;
    const value = document.createElement('strong');
    value.textContent = row.value;
    const name = document.createElement('span');
    name.textContent = row.name;
    line.append(key, value, name);
    tooltip.append(line);
  }
}

function placeTooltip(container, tooltip, x, y) {
  tooltip.hidden = false;
  const box = container.getBoundingClientRect();
  const width = tooltip.offsetWidth;
  const height = tooltip.offsetHeight;
  let left = x + 14;
  if (left + width > box.width) left = x - width - 14;
  left = Math.max(0, left);
  const top = Math.min(Math.max(0, y - height / 2), Math.max(0, box.height - height));
  tooltip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
}

// Shared interaction: pointer and keyboard move an "active index".
function interactive(container, { count, show, hide, describe, hitTest }) {
  let active = -1;
  const ui = container.chartUi;

  const activate = (index, fromKeyboard = false) => {
    if (index < 0 || index >= count()) return;
    active = index;
    show(index);
    if (fromKeyboard) ui.live.textContent = describe(index);
  };

  const deactivate = () => {
    active = -1;
    hide();
    ui.tooltip.hidden = true;
  };

  container.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' && event.type === 'pointermove' && !event.isPrimary) return;
    const svg = container.querySelector('svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const index = hitTest(event.clientX - rect.left, event.clientY - rect.top, event.target);
    if (index === -1) deactivate();
    else if (index !== active) activate(index);
  });
  container.addEventListener('pointerleave', deactivate);
  container.addEventListener('blur', deactivate);
  container.addEventListener('keydown', (event) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (event.key === 'Escape') {
      deactivate();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      activate(event.key === 'Home' ? 0 : count() - 1, true);
      return;
    }
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = active === -1 ? (keys[event.key] > 0 ? 0 : count() - 1) : (active + keys[event.key] + count()) % count();
    activate(next, true);
  });
  return { refresh: () => (active === -1 ? null : show(active)) };
}

function observe(container, render) {
  let width = 0;
  const run = () => {
    const next = Math.floor(container.clientWidth);
    if (next > 0 && next !== width) {
      width = next;
      render(width);
    }
  };
  new ResizeObserver(run).observe(container);
  document.addEventListener('layoutchange', () => requestAnimationFrame(run));
  run();
  return { rerender: () => width && render(width) };
}

/* Line chart --------------------------------------------------------------- */

export function mountLineChart(container, initial) {
  let config = initial;
  let layout;
  const id = `chart-${++uid}`;
  container.chartUi = setup(container, config.title);
  const { tooltip, live } = container.chartUi;

  const render = (width) => {
    const height = config.height || (width < 480 ? 220 : 280);
    const full = { ...config, id, width, height };
    layout = layoutLine(full);
    container.innerHTML = lineChart(full);
    container.append(tooltip, live);
  };

  const getDots = (index) => container.querySelectorAll(`.chart-dot[data-index="${index}"]`);

  const api = interactive(container, {
    count: () => config.labels.length,
    hitTest: (x) => {
      if (!layout || x < layout.plot.left - 20 || x > layout.plot.right + 20) return -1;
      let best = 0;
      layout.xs.forEach((value, i) => {
        if (Math.abs(value - x) < Math.abs(layout.xs[best] - x)) best = i;
      });
      return best;
    },
    show: (index) => {
      container.querySelectorAll('.chart-dot.is-active').forEach((dot) => dot.classList.remove('is-active'));
      getDots(index).forEach((dot) => dot.classList.add('is-active'));
      const x = layout.xs[index];
      const crosshair = container.querySelector('.chart-crosshair');
      crosshair.setAttribute('x1', x);
      crosshair.setAttribute('x2', x);
      crosshair.setAttribute('visibility', 'visible');
      fillTooltip(tooltip, config.labels[index], config.series.map((s, i) => ({
        name: s.name,
        value: Number.isFinite(s.values[index]) ? config.format(s.values[index]) : 'No data',
        className: s.className || `series-${i + 1}`,
        dashed: s.dashed,
      })));
      const top = Math.min(...layout.series.map((s) => s.points[index]?.y ?? layout.plot.bottom));
      placeTooltip(container, tooltip, x, top);
    },
    hide: () => {
      container.querySelectorAll('.chart-dot.is-active').forEach((dot) => dot.classList.remove('is-active'));
      container.querySelector('.chart-crosshair')?.setAttribute('visibility', 'hidden');
    },
    describe: (index) => `${config.labels[index]}: ${config.series.map((s) => `${s.name} ${config.format(s.values[index])}`).join(', ')}`,
  });

  const view = observe(container, render);
  return {
    update(next) {
      config = { ...config, ...next };
      container.setAttribute('aria-label', `${config.title}. Use the left and right arrow keys to read each value.`);
      view.rerender();
      api.refresh();
    },
  };
}

/* Bar chart ---------------------------------------------------------------- */

export function mountBarChart(container, initial) {
  let config = initial;
  let layout;
  const id = `chart-${++uid}`;
  container.chartUi = setup(container, config.title);
  const { tooltip, live } = container.chartUi;

  const render = (width) => {
    const height = config.height || (width < 480 ? 220 : 260);
    const full = { ...config, id, width, height };
    layout = layoutBars(full);
    container.innerHTML = barChart(full);
    container.append(tooltip, live);
  };

  const api = interactive(container, {
    count: () => config.values.length,
    hitTest: (x, y) => {
      if (!layout || x < layout.plot.left || x > layout.plot.right || y > layout.plot.bottom + 4) return -1;
      return Math.min(layout.bars.length - 1, Math.floor((x - layout.plot.left) / layout.band));
    },
    show: (index) => {
      container.querySelectorAll('.chart-bar').forEach((bar) => {
        bar.classList.toggle('is-dim', Number(bar.dataset.index) !== index);
      });
      const bar = layout.bars[index];
      fillTooltip(tooltip, config.labels[index], [{
        name: config.seriesName || config.title,
        value: config.format(config.values[index]),
        className: config.className || 'series-1',
        shape: 'rect',
      }]);
      placeTooltip(container, tooltip, bar.center, bar.y);
    },
    hide: () => container.querySelectorAll('.chart-bar').forEach((bar) => bar.classList.remove('is-dim')),
    describe: (index) => `${config.labels[index]}: ${config.format(config.values[index])}`,
  });

  const view = observe(container, render);
  return {
    update(next) {
      config = { ...config, ...next };
      view.rerender();
      api.refresh();
    },
  };
}

/* Donut chart -------------------------------------------------------------- */

export function mountDonutChart(container, initial) {
  let config = initial;
  const id = `chart-${++uid}`;
  container.chartUi = setup(container, config.title);
  container.classList.add('chart-donut');
  const { tooltip, live } = container.chartUi;

  const render = () => {
    container.innerHTML = donutChart({ ...config, id });
    container.append(tooltip, live);
  };

  const total = () => config.values.reduce((sum, v) => sum + (v > 0 ? v : 0), 0);
  const share = (index) => (total() ? `${Math.round((config.values[index] / total()) * 100)}%` : '0%');

  interactive(container, {
    count: () => config.values.length,
    hitTest: (x, y, target) => {
      const slice = target.closest?.('.chart-slice');
      return slice ? Number(slice.dataset.index) : -1;
    },
    show: (index) => {
      container.querySelectorAll('.chart-slice').forEach((slice) => {
        slice.classList.toggle('is-dim', Number(slice.dataset.index) !== index);
      });
      config.onActivate?.(index);
      fillTooltip(tooltip, config.labels[index], [{
        name: share(index),
        value: config.format(config.values[index]),
        className: config.classNames?.[index] || `series-${index + 1}`,
        shape: 'rect',
      }]);
      const svg = container.querySelector('svg').getBoundingClientRect();
      const box = container.getBoundingClientRect();
      placeTooltip(container, tooltip, svg.left - box.left + svg.width / 2, svg.top - box.top + svg.height / 2);
    },
    hide: () => {
      container.querySelectorAll('.chart-slice').forEach((slice) => slice.classList.remove('is-dim'));
      config.onActivate?.(-1);
    },
    describe: (index) => `${config.labels[index]}: ${config.format(config.values[index])}, ${share(index)}`,
  });

  render();
  return {
    update(next) {
      config = { ...config, ...next };
      render();
    },
  };
}
