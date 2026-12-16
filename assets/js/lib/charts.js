// Small SVG chart module: line, bar, donut and sparkline.
//
// Every function here is pure. It takes plain data and returns either layout
// numbers or an SVG string, so the same code runs in the browser and in Node
// tests. Colours are not hard-coded: marks get classes such as "series-1" and
// the stylesheet maps them to CSS custom properties, which is how the charts
// follow the light and dark themes. Hover, focus and tooltips live in
// assets/js/chart-ui.js.

const round = (n) => Math.round(n * 100) / 100;

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// "Nice" axis ticks: steps of 1, 2, 2.5 or 5 times a power of ten that cover
// [min, max] in roughly `count` intervals. Always includes zero when the data
// straddles it.
export function niceTicks(min, max, count = 5) {
  let lo = Number(min);
  let hi = Number(max);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 1, step: 1, ticks: [0, 1] };
  if (lo > hi) [lo, hi] = [hi, lo];
  if (lo === hi) {
    if (lo === 0) hi = 1;
    else if (lo > 0) lo = 0;
    else hi = 0;
  }
  const rough = (hi - lo) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = niceMin; v <= niceMax + step / 2; v += step) {
    ticks.push(Number(v.toPrecision(12)));
  }
  return { min: ticks[0], max: ticks[ticks.length - 1], step, ticks };
}

export function scaleLinear([d0, d1], [r0, r1]) {
  const span = d1 - d0 || 1;
  return (value) => r0 + ((value - d0) / span) * (r1 - r0);
}

export function linePath(points) {
  return points
    .filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x)} ${round(p.y)}`)
    .join(' ');
}

export function areaPath(points, baseline) {
  const valid = points.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (valid.length === 0) return '';
  const first = valid[0];
  const last = valid[valid.length - 1];
  return `${linePath(valid)} L${round(last.x)} ${round(baseline)} L${round(first.x)} ${round(baseline)} Z`;
}

// Point on a circle; angle 0 is 12 o'clock, growing clockwise.
function polar(cx, cy, r, angle) {
  return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
}

// Ring segment from `start` to `end` (radians, clockwise from 12 o'clock).
export function arcPath(cx, cy, outer, inner, start, end) {
  const sweep = Math.min(end - start, Math.PI * 2 - 1e-4);
  const stop = start + sweep;
  const large = sweep > Math.PI ? 1 : 0;
  const a = polar(cx, cy, outer, start);
  const b = polar(cx, cy, outer, stop);
  const c = polar(cx, cy, inner, stop);
  const d = polar(cx, cy, inner, start);
  return [
    `M${round(a.x)} ${round(a.y)}`,
    `A${outer} ${outer} 0 ${large} 1 ${round(b.x)} ${round(b.y)}`,
    `L${round(c.x)} ${round(c.y)}`,
    `A${inner} ${inner} 0 ${large} 0 ${round(d.x)} ${round(d.y)}`,
    'Z',
  ].join(' ');
}

// Angles and shares for a donut. Negative and invalid values count as zero.
export function donutSegments(values) {
  const clean = values.map((v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0));
  const total = clean.reduce((sum, v) => sum + v, 0);
  let angle = 0;
  return clean.map((value) => {
    const share = total === 0 ? 0 : value / total;
    const start = angle;
    angle += share * Math.PI * 2;
    return { value, share, start, end: angle };
  });
}

// Approximate text width for 12px system UI fonts, used to size the y axis.
const textWidth = (text) => String(text).length * 7;

function axisLabelStep(count, plotWidth, minGap = 56) {
  const fit = Math.max(1, Math.floor(plotWidth / minGap));
  return Math.max(1, Math.ceil(count / fit));
}

// ---------------------------------------------------------------- line chart

export function layoutLine(config) {
  const { labels = [], series = [], width = 640, height = 260, format = String, yTicks = 5 } = config;
  const all = series.flatMap((s) => s.values).filter((v) => Number.isFinite(v));
  const ticks = niceTicks(Math.min(0, ...all), all.length ? Math.max(...all) : 1, yTicks);
  const left = Math.max(...ticks.ticks.map((t) => textWidth(format(t)))) + 12;
  const plot = { left, top: 12, right: width - 12, bottom: height - 28 };
  const count = Math.max(labels.length, ...series.map((s) => s.values.length));
  const plotWidth = plot.right - plot.left;
  const xs = Array.from({ length: count }, (_, i) =>
    count === 1 ? plot.left + plotWidth / 2 : plot.left + (i * plotWidth) / (count - 1));
  const y = scaleLinear([ticks.min, ticks.max], [plot.bottom, plot.top]);
  return {
    width, height, plot, xs, ticks, y,
    labelStep: axisLabelStep(count, plotWidth),
    series: series.map((s) => ({
      ...s,
      points: s.values.map((v, i) => (Number.isFinite(v) ? { x: xs[i], y: y(v), value: v, index: i } : null)),
    })),
  };
}

function yAxis(layout, format) {
  const { plot, ticks, y } = layout;
  return ticks.ticks.map((t) => {
    const ty = round(y(t));
    return `<line class="chart-grid${t === 0 ? ' chart-zero' : ''}" x1="${plot.left}" x2="${plot.right}" y1="${ty}" y2="${ty}"/>`
      + `<text class="chart-tick" x="${plot.left - 8}" y="${ty}" text-anchor="end" dominant-baseline="middle">${escapeXml(format(t))}</text>`;
  }).join('');
}

// Which x labels to draw: every `step`-th one plus the last, skipping any
// label that would crowd the last one.
export function visibleLabelIndexes(count, step) {
  const last = count - 1;
  const result = [];
  for (let i = 0; i < count; i++) {
    if (i === last || (i % step === 0 && (i === 0 || last - i >= step))) result.push(i);
  }
  return result;
}

function xAxis(labels, positions, step, baseline, edgeAnchor = true) {
  const last = labels.length - 1;
  return visibleLabelIndexes(labels.length, step).map((i) => {
    let anchor = 'middle';
    if (edgeAnchor && last > 0 && i === 0) anchor = 'start';
    if (edgeAnchor && last > 0 && i === last) anchor = 'end';
    return `<text class="chart-tick" x="${round(positions[i])}" y="${baseline + 18}" text-anchor="${anchor}">${escapeXml(labels[i])}</text>`;
  }).join('');
}

function svgOpen(width, height, title, desc, id) {
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  return `<svg class="chart-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="${titleId} ${descId}">`
    + `<title id="${titleId}">${escapeXml(title)}</title><desc id="${descId}">${escapeXml(desc)}</desc>`;
}

export function lineChart(config) {
  const { labels = [], format = String, title = 'Line chart', desc = '', id = 'line', area = true } = config;
  const layout = layoutLine(config);
  const { width, height, plot, xs, labelStep } = layout;
  const lines = layout.series.map((s, i) => {
    const cls = s.className || `series-${i + 1}`;
    const valid = s.points.filter(Boolean);
    const fill = area && i === 0 ? `<path class="chart-area ${cls}" d="${areaPath(valid, plot.bottom)}"/>` : '';
    const dots = valid.map((p) => `<circle class="chart-dot ${cls}" cx="${round(p.x)}" cy="${round(p.y)}" r="4" data-index="${p.index}"/>`).join('');
    return `${fill}<path class="chart-line ${cls}${s.dashed ? ' is-dashed' : ''}" d="${linePath(valid)}"/><g class="chart-dots">${dots}</g>`;
  }).join('');
  return svgOpen(width, height, title, desc, id)
    + `<g class="chart-axis">${yAxis(layout, format)}${xAxis(labels, xs, labelStep, plot.bottom)}</g>`
    + `<line class="chart-crosshair" x1="0" x2="0" y1="${plot.top}" y2="${plot.bottom}" visibility="hidden"/>`
    + `<g class="chart-marks">${lines}</g>`
    + '</svg>';
}

// ----------------------------------------------------------------- bar chart

export function layoutBars(config) {
  const { labels = [], values = [], width = 640, height = 260, format = String, yTicks = 5, gap = 0.3 } = config;
  const clean = values.map((v) => (Number.isFinite(v) ? v : 0));
  const ticks = niceTicks(Math.min(0, ...clean), clean.length ? Math.max(...clean) : 1, yTicks);
  const left = Math.max(...ticks.ticks.map((t) => textWidth(format(t)))) + 12;
  const plot = { left, top: 12, right: width - 12, bottom: height - 28 };
  const band = (plot.right - plot.left) / Math.max(1, clean.length);
  const barWidth = Math.max(2, Math.min(48, band * (1 - gap)));
  const y = scaleLinear([ticks.min, ticks.max], [plot.bottom, plot.top]);
  const zero = y(0);
  const bars = clean.map((value, i) => {
    const center = plot.left + band * (i + 0.5);
    const top = Math.min(y(value), zero);
    return {
      value,
      label: labels[i],
      x: center - barWidth / 2,
      center,
      y: top,
      width: barWidth,
      height: Math.abs(zero - y(value)),
      negative: value < 0,
    };
  });
  return { width, height, plot, ticks, y, zero, band, bars, labelStep: axisLabelStep(clean.length, plot.right - plot.left, 44) };
}

// A bar whose data end has 4px rounded corners and whose baseline end is square.
export function barPath(bar, radius = 4) {
  const { x, y, width, height, negative } = bar;
  if (height <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  const right = x + width;
  const bottom = y + height;
  if (negative) {
    return `M${round(x)} ${round(y)} H${round(right)} V${round(bottom - r)} Q${round(right)} ${round(bottom)} ${round(right - r)} ${round(bottom)} H${round(x + r)} Q${round(x)} ${round(bottom)} ${round(x)} ${round(bottom - r)} Z`;
  }
  return `M${round(x)} ${round(bottom)} V${round(y + r)} Q${round(x)} ${round(y)} ${round(x + r)} ${round(y)} H${round(right - r)} Q${round(right)} ${round(y)} ${round(right)} ${round(y + r)} V${round(bottom)} Z`;
}

export function barChart(config) {
  const { labels = [], format = String, title = 'Bar chart', desc = '', id = 'bar', className = 'series-1' } = config;
  const layout = layoutBars(config);
  const { width, height, plot, bars, labelStep } = layout;
  const marks = bars.map((bar, i) =>
    `<path class="chart-bar ${className}" d="${barPath(bar)}" data-index="${i}"/>`).join('');
  return svgOpen(width, height, title, desc, id)
    + `<g class="chart-axis">${yAxis(layout, format)}${xAxis(labels, bars.map((b) => b.center), labelStep, plot.bottom, false)}</g>`
    + `<g class="chart-marks">${marks}</g>`
    + '</svg>';
}

// --------------------------------------------------------------- donut chart

export function donutChart(config) {
  const {
    values = [], size = 220, thickness = 0.28, title = 'Donut chart', desc = '', id = 'donut',
    centerLabel = '', centerValue = '', classNames = [],
  } = config;
  const cx = size / 2;
  const cy = size / 2;
  const outer = size / 2 - 2;
  const inner = outer * (1 - thickness);
  const segments = donutSegments(values);
  const paths = segments.map((seg, i) => {
    if (seg.share === 0) return '';
    const cls = classNames[i] || `series-${i + 1}`;
    if (seg.share >= 0.9999) {
      return `<circle class="chart-slice ${cls}" cx="${cx}" cy="${cy}" r="${round((outer + inner) / 2)}" fill="none" stroke-width="${round(outer - inner)}" data-index="${i}"/>`;
    }
    return `<path class="chart-slice ${cls}" d="${arcPath(cx, cy, outer, inner, seg.start, seg.end)}" data-index="${i}"/>`;
  }).join('');
  const empty = segments.every((s) => s.share === 0)
    ? `<circle class="chart-empty" cx="${cx}" cy="${cy}" r="${round((outer + inner) / 2)}" fill="none" stroke-width="${round(outer - inner)}"/>`
    : '';
  return svgOpen(size, size, title, desc, id)
    + `<g class="chart-marks">${empty}${paths}</g>`
    + (centerValue !== '' ? `<text class="chart-center-value" x="${cx}" y="${cy - 2}" text-anchor="middle">${escapeXml(centerValue)}</text>` : '')
    + (centerLabel ? `<text class="chart-center-label" x="${cx}" y="${cy + 18}" text-anchor="middle">${escapeXml(centerLabel)}</text>` : '')
    + '</svg>';
}

// ----------------------------------------------------------------- sparkline

export function sparkline(values, { width = 120, height = 36, className = 'series-1', label = 'Trend' } = {}) {
  const clean = values.filter((v) => Number.isFinite(v));
  if (clean.length === 0) return '';
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const x = scaleLinear([0, Math.max(1, clean.length - 1)], [2, width - 2]);
  const y = min === max ? () => height / 2 : scaleLinear([min, max], [height - 3, 3]);
  const points = clean.map((v, i) => ({ x: x(i), y: y(v) }));
  const last = points[points.length - 1];
  return `<svg class="sparkline" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(label)}">`
    + `<path class="chart-area ${className}" d="${areaPath(points, height)}"/>`
    + `<path class="chart-line ${className}" d="${linePath(points)}"/>`
    + `<circle class="chart-dot ${className}" cx="${round(last.x)}" cy="${round(last.y)}" r="2.5"/>`
    + '</svg>';
}
