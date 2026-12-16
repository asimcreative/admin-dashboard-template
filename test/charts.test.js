import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeXml, niceTicks, scaleLinear, linePath, areaPath, arcPath, donutSegments,
  layoutLine, lineChart, layoutBars, barPath, barChart, donutChart, sparkline, visibleLabelIndexes,
} from '../assets/js/lib/charts.js';

test('escapeXml escapes markup characters', () => {
  assert.equal(escapeXml('<b>"Tom" & \'Jerry\'</b>'), '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
  assert.equal(escapeXml(null), '');
});

test('niceTicks picks round steps that cover the range', () => {
  assert.deepEqual(niceTicks(0, 100, 5).ticks, [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(niceTicks(0, 87, 5).ticks, [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(niceTicks(0, 9, 4).ticks, [0, 2.5, 5, 7.5, 10]);
  const money = niceTicks(0, 48250, 4);
  assert.equal(money.min, 0);
  assert.ok(money.max >= 48250);
  assert.ok([10000, 20000, 25000].includes(money.step));
});

test('niceTicks handles negatives, flat data and bad input', () => {
  const mixed = niceTicks(-30, 70, 5);
  assert.ok(mixed.ticks.includes(0));
  assert.ok(mixed.min <= -30 && mixed.max >= 70);
  assert.deepEqual(niceTicks(0, 0).ticks, [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.equal(niceTicks(50, 50).min, 0, 'a flat positive series starts at zero');
  assert.deepEqual(niceTicks(NaN, 4).ticks, [0, 1]);
  assert.deepEqual(niceTicks(10, 0).ticks, niceTicks(0, 10).ticks, 'reversed input');
});

test('niceTicks avoids floating point noise', () => {
  for (const t of niceTicks(0, 0.7, 7).ticks) {
    assert.equal(String(t).length <= 4, true, `tick ${t} should be short`);
  }
});

test('scaleLinear maps domain to range, including inverted ranges', () => {
  const y = scaleLinear([0, 100], [200, 0]);
  assert.equal(y(0), 200);
  assert.equal(y(50), 100);
  assert.equal(y(100), 0);
  assert.equal(scaleLinear([5, 5], [0, 10])(5), 0, 'zero-width domain does not divide by zero');
});

test('linePath and areaPath skip missing points', () => {
  const pts = [{ x: 0, y: 10 }, null, { x: 20, y: 5.555 }];
  assert.equal(linePath(pts), 'M0 10 L20 5.56');
  assert.equal(areaPath(pts, 50), 'M0 10 L20 5.56 L20 50 L0 50 Z');
  assert.equal(areaPath([], 50), '');
});

test('donutSegments shares add up to a full turn', () => {
  const segs = donutSegments([50, 30, 20]);
  assert.deepEqual(segs.map((s) => s.share), [0.5, 0.3, 0.2]);
  assert.equal(segs[0].start, 0);
  assert.ok(Math.abs(segs.at(-1).end - Math.PI * 2) < 1e-9);
  assert.ok(Math.abs(segs[1].start - Math.PI) < 1e-9);
});

test('donutSegments treats negative and invalid values as zero', () => {
  const segs = donutSegments([10, -5, 'x', 10]);
  assert.deepEqual(segs.map((s) => s.share), [0.5, 0, 0, 0.5]);
  assert.deepEqual(donutSegments([0, 0]).map((s) => s.share), [0, 0]);
});

test('arcPath draws a closed ring segment starting at 12 o\'clock', () => {
  const d = arcPath(100, 100, 100, 60, 0, Math.PI / 2);
  assert.match(d, /^M100 0 A100 100 0 0 1 200 100 L160 100 A60 60 0 0 0 100 40 Z$/);
  assert.match(arcPath(100, 100, 100, 60, 0, Math.PI * 1.5), / 0 1 1 /, 'large arc flag for > 180 degrees');
});

test('visibleLabelIndexes thins labels and always keeps the last one', () => {
  assert.deepEqual(visibleLabelIndexes(5, 1), [0, 1, 2, 3, 4]);
  assert.deepEqual(visibleLabelIndexes(12, 3), [0, 3, 6, 11]);
  assert.deepEqual(visibleLabelIndexes(30, 7), [0, 7, 14, 21, 29]);
  assert.deepEqual(visibleLabelIndexes(1, 4), [0]);
});

test('layoutLine spreads points across the plot and scales values', () => {
  const layout = layoutLine({ labels: ['a', 'b', 'c'], series: [{ name: 'S', values: [0, 50, 100] }], width: 300, height: 200 });
  const [p0, p1, p2] = layout.series[0].points;
  assert.equal(p0.x, layout.plot.left);
  assert.equal(p2.x, layout.plot.right);
  assert.equal(p1.x, (layout.plot.left + layout.plot.right) / 2);
  assert.equal(p0.y, layout.plot.bottom);
  assert.equal(p2.y, layout.plot.top);
  assert.equal(p1.index, 1);
});

test('layoutLine centres a single point', () => {
  const layout = layoutLine({ labels: ['only'], series: [{ values: [5] }], width: 300 });
  assert.equal(layout.xs[0], layout.plot.left + (layout.plot.right - layout.plot.left) / 2);
});

test('lineChart renders an accessible SVG with one path per series', () => {
  const svg = lineChart({
    id: 'rev', title: 'Revenue <2026>', desc: 'Daily revenue',
    labels: ['Mon', 'Tue', 'Wed'],
    series: [{ name: 'This week', values: [3, 5, 4] }, { name: 'Last week', values: [2, 4, 6], dashed: true }],
  });
  assert.match(svg, /^<svg [^>]*role="img"[^>]*aria-labelledby="rev-title rev-desc"/);
  assert.match(svg, /<title id="rev-title">Revenue &lt;2026&gt;<\/title>/);
  assert.equal((svg.match(/class="chart-line /g) || []).length, 2);
  assert.equal((svg.match(/class="chart-area /g) || []).length, 1, 'only the first series is filled');
  assert.match(svg, /chart-line series-2 is-dashed/);
  assert.equal((svg.match(/<circle class="chart-dot/g) || []).length, 6);
  assert.ok(svg.endsWith('</svg>'));
});

test('lineChart escapes labels', () => {
  const svg = lineChart({ labels: ['<script>'], series: [{ values: [1] }] });
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('&lt;script&gt;'));
});

test('layoutBars places bars on the zero line', () => {
  const layout = layoutBars({ labels: ['a', 'b', 'c'], values: [10, 0, -5], width: 300, height: 200 });
  const [a, b, c] = layout.bars;
  assert.equal(Math.round(a.y + a.height), Math.round(layout.zero));
  assert.equal(b.height, 0);
  assert.equal(c.negative, true);
  assert.equal(Math.round(c.y), Math.round(layout.zero));
  assert.ok(a.width <= 48);
});

test('barPath rounds only the data end', () => {
  const up = barPath({ x: 0, y: 10, width: 20, height: 50, negative: false });
  assert.match(up, /^M0 60 V14 Q0 10 4 10 H16 Q20 10 20 14 V60 Z$/);
  assert.equal(barPath({ x: 0, y: 0, width: 10, height: 0 }), '');
});

test('barChart renders one bar per value with an index for tooltips', () => {
  const svg = barChart({ labels: ['Jan', 'Feb'], values: [4, 8], title: 'Orders' });
  assert.equal((svg.match(/class="chart-bar series-1"/g) || []).length, 2);
  assert.match(svg, /data-index="1"/);
  assert.match(svg, /<title id="bar-title">Orders<\/title>/);
});

test('donutChart draws slices, skips zero values and shows the centre text', () => {
  const svg = donutChart({ values: [60, 0, 40], centerValue: '$1.2K', centerLabel: 'Total & more' });
  assert.equal((svg.match(/class="chart-slice/g) || []).length, 2);
  assert.match(svg, /series-3/);
  assert.match(svg, /Total &amp; more/);
});

test('donutChart handles a single 100% slice and empty data', () => {
  assert.match(donutChart({ values: [5] }), /<circle class="chart-slice series-1"/);
  assert.match(donutChart({ values: [0, 0] }), /class="chart-empty"/);
});

test('sparkline returns an empty string without data and an SVG otherwise', () => {
  assert.equal(sparkline([]), '');
  const svg = sparkline([1, 3, 2], { label: 'Revenue trend' });
  assert.match(svg, /aria-label="Revenue trend"/);
  assert.match(sparkline([4, 4, 4]), /chart-line/);
});
