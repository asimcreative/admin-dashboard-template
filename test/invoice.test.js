import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineTotalCents, invoiceTotals, orderShipping, effectiveStatus, daysBetween } from '../assets/js/lib/invoice.js';
import { localIsoDate } from '../assets/js/lib/format.js';

test('lineTotalCents multiplies in cents', () => {
  assert.equal(lineTotalCents({ qty: 3, unitPrice: 0.1 }), 30);
  assert.equal(lineTotalCents({ qty: 1.5, unitPrice: 19.99 }), 2999, '29.985 rounds half up to 29.99');
  assert.equal(lineTotalCents({ qty: 'x', unitPrice: 5 }), 0);
});

test('invoiceTotals avoids floating point drift', () => {
  const t = invoiceTotals({ items: [{ qty: 1, unitPrice: 0.1 }, { qty: 1, unitPrice: 0.2 }] });
  assert.equal(t.subtotal, 0.3);
  assert.equal(t.total, 0.3);
});

test('invoiceTotals applies discount before tax', () => {
  const t = invoiceTotals({ items: [{ qty: 2, unitPrice: 50 }, { qty: 1, unitPrice: 25.5 }], discount: 25, taxRate: 8 });
  assert.deepEqual(t.lines, [100, 25.5]);
  assert.equal(t.subtotal, 125.5);
  assert.equal(t.discount, 25);
  assert.equal(t.tax, 8.04);
  assert.equal(t.total, 108.54);
});

test('invoiceTotals rounds tax half up', () => {
  // 10.05 * 5% = 0.5025 -> 0.50; 10.10 * 5% = 0.505 -> 0.51
  assert.equal(invoiceTotals({ items: [{ qty: 1, unitPrice: 10.05 }], taxRate: 5 }).tax, 0.5);
  assert.equal(invoiceTotals({ items: [{ qty: 1, unitPrice: 10.1 }], taxRate: 5 }).tax, 0.51);
});

test('invoiceTotals caps the discount and handles empty invoices', () => {
  const t = invoiceTotals({ items: [{ qty: 1, unitPrice: 20 }], discount: 50, taxRate: 10 });
  assert.equal(t.discount, 20);
  assert.equal(t.total, 0);
  assert.deepEqual(invoiceTotals(), { cents: { lines: [], subtotal: 0, discount: 0, tax: 0, total: 0 }, lines: [], subtotal: 0, discount: 0, tax: 0, total: 0 });
  assert.equal(invoiceTotals({ items: [{ qty: 1, unitPrice: 10 }], discount: -5 }).discount, 0, 'negative discount ignored');
});

test('orderShipping is exactly zero when the total only covers the lines', () => {
  // 0.7 + 0.1 is 0.7999999999999999 in floating point, which is not "Free".
  assert.equal(orderShipping({ lines: [{ qty: 1, price: 0.7 }, { qty: 1, price: 0.1 }], total: 0.8 }), 0);
  assert.equal(orderShipping({ lines: [{ qty: 2, price: 10.05 }], total: 25.1 }), 5);
  assert.equal(orderShipping({ lines: [{ qty: 1, price: 30 }], total: 20 }), 0, 'a discounted order has no negative shipping');
});

test('effectiveStatus marks unpaid invoices past due as overdue', () => {
  assert.equal(effectiveStatus({ status: 'sent', due: '2026-12-01' }, '2026-12-16'), 'overdue');
  assert.equal(effectiveStatus({ status: 'sent', due: '2026-12-30' }, '2026-12-16'), 'sent');
  assert.equal(effectiveStatus({ status: 'paid', due: '2026-01-01' }, '2026-12-16'), 'paid');
  assert.equal(effectiveStatus({ status: 'draft', due: '2026-01-01' }, '2026-12-16'), 'draft');
});

test('daysBetween counts whole days', () => {
  assert.equal(daysBetween('2026-12-01', '2026-12-16'), 15);
  assert.equal(daysBetween('2026-12-16', '2026-12-01'), -15);
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2, 'ignores DST changes');
});

test('"today" is the local calendar date, not the UTC one', () => {
  const saved = process.env.TZ;
  process.env.TZ = 'Asia/Karachi';
  try {
    // 00:30 on 16 December in Karachi is still 15 December in UTC.
    const justAfterMidnight = new Date('2026-12-15T19:30:00Z');
    assert.equal(localIsoDate(justAfterMidnight), '2026-12-16');
    assert.equal(effectiveStatus({ status: 'sent', due: '2026-12-15' }, localIsoDate(justAfterMidnight)), 'overdue');
  } finally {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  }
});
