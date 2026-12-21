import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareValues, sortRows, filterRows, paginate, pageList, csvCell, toCsv, readTableState } from '../assets/js/lib/table.js';

const rows = [
  { id: 'A-3', customer: 'Bilal Khan', total: 120.5, date: '2026-12-02', status: 'paid' },
  { id: 'A-10', customer: 'amina Rauf', total: 75, date: '2026-11-28', status: 'pending' },
  { id: 'A-1', customer: 'Zoë Martin', total: 980, date: '2026-12-10', status: 'paid' },
  { id: 'A-2', customer: 'Chen Wei', total: null, date: '2026-12-01', status: 'refunded' },
];

test('compareValues detects numbers, dates and text', () => {
  assert.ok(compareValues(2, 10) < 0);
  assert.ok(compareValues('2026-01-02', '2025-12-31') > 0);
  assert.ok(compareValues('apple', 'Banana') < 0, 'case insensitive');
  assert.ok(compareValues('item 2', 'item 10') < 0, 'numeric aware');
  assert.equal(compareValues(null, null), 0);
});

test('sortRows sorts ascending and descending without mutating input', () => {
  const copy = structuredClone(rows);
  assert.deepEqual(sortRows(rows, 'total').map((r) => r.id), ['A-10', 'A-3', 'A-1', 'A-2']);
  assert.deepEqual(sortRows(rows, 'total', 'desc').map((r) => r.id), ['A-1', 'A-3', 'A-10', 'A-2']);
  assert.deepEqual(rows, copy);
});

test('sortRows keeps empty values last in both directions', () => {
  assert.equal(sortRows(rows, 'total', 'asc').at(-1).id, 'A-2');
  assert.equal(sortRows(rows, 'total', 'desc').at(-1).id, 'A-2');
});

test('sortRows handles dates, natural text order and stability', () => {
  assert.deepEqual(sortRows(rows, 'date').map((r) => r.id), ['A-10', 'A-2', 'A-3', 'A-1']);
  assert.deepEqual(sortRows(rows, 'id').map((r) => r.id), ['A-1', 'A-2', 'A-3', 'A-10']);
  const ties = [{ k: 1, n: 'a' }, { k: 0, n: 'b' }, { k: 1, n: 'c' }, { k: 0, n: 'd' }];
  assert.deepEqual(sortRows(ties, 'k').map((r) => r.n), ['b', 'd', 'a', 'c']);
  assert.deepEqual(sortRows(ties, 'k', 'desc').map((r) => r.n), ['a', 'c', 'b', 'd']);
});

test('filterRows searches case and accent insensitively', () => {
  assert.deepEqual(filterRows(rows, { query: 'zoe', fields: ['customer'] }).map((r) => r.id), ['A-1']);
  assert.deepEqual(filterRows(rows, { query: 'AMINA' }).map((r) => r.id), ['A-10']);
  assert.equal(filterRows(rows, { query: '   ' }).length, 4);
});

test('filterRows applies exact filters and ignores "all"', () => {
  assert.deepEqual(filterRows(rows, { where: { status: 'paid' } }).map((r) => r.id), ['A-3', 'A-1']);
  assert.equal(filterRows(rows, { where: { status: 'all' } }).length, 4);
  assert.deepEqual(filterRows(rows, { query: 'bilal', where: { status: 'pending' } }), []);
});

test('paginate slices and clamps the page number', () => {
  const list = Array.from({ length: 23 }, (_, i) => i + 1);
  assert.deepEqual(paginate(list, 1, 10), { items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], page: 1, pages: 3, total: 23, from: 1, to: 10 });
  const last = paginate(list, 3, 10);
  assert.deepEqual(last.items, [21, 22, 23]);
  assert.equal(last.from, 21);
  assert.equal(paginate(list, 99, 10).page, 3);
  assert.equal(paginate(list, -4, 10).page, 1);
  assert.deepEqual(paginate([], 1, 10), { items: [], page: 1, pages: 1, total: 0, from: 0, to: 0 });
});

test('pageList shows neighbours and gaps', () => {
  assert.deepEqual(pageList(1, 1), [1]);
  assert.deepEqual(pageList(1, 5), [1, 2, 'gap', 5]);
  assert.deepEqual(pageList(6, 12), [1, 'gap', 5, 6, 7, 'gap', 12]);
  assert.deepEqual(pageList(3, 12), [1, 2, 3, 4, 'gap', 12]);
  assert.deepEqual(pageList(12, 12), [1, 'gap', 11, 12]);
});

test('csvCell quotes only when needed and defuses spreadsheet formulas', () => {
  assert.equal(csvCell('Amina Rauf'), 'Amina Rauf');
  assert.equal(csvCell('Rauf, "AR"'), '"Rauf, ""AR"""');
  assert.equal(csvCell('two\rlines'), '"two\rlines"');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell('=HYPERLINK("http://x","y")'), `"'=HYPERLINK(""http://x"",""y"")"`);
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell('-2+3+cmd'), "'-2+3+cmd");
  assert.equal(csvCell(-120.5), '-120.5');
  assert.equal(csvCell('+92 300 0000000'), '+92 300 0000000');
});

test('toCsv joins cells and rows', () => {
  assert.equal(toCsv([['Order', 'Total'], ['A-1', 980]]), 'Order,Total\r\nA-1,980');
});

test('readTableState keeps valid URL values and drops unknown ones', () => {
  const defaults = { q: '', status: 'all', size: 10, page: 1, sort: 'date', dir: 'desc' };
  const allowed = { status: ['all', 'shipped'], size: [10, 25], sort: ['date', 'total'], dir: ['asc', 'desc'] };
  const read = (query) => readTableState(new URLSearchParams(query), defaults, allowed);
  assert.deepEqual(read(''), defaults);
  assert.deepEqual(read('q=mateo&status=shipped&size=25&page=3&sort=total&dir=asc'), {
    q: 'mateo', status: 'shipped', size: 25, page: 3, sort: 'total', dir: 'asc',
  });
  assert.deepEqual(read('status=paid&size=7&page=-2&sort=nope&dir=up'), defaults);
  assert.deepEqual(read('page=1.5&size=abc&status='), defaults);
});
