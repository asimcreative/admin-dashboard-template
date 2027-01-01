// Invoice maths in integer cents, so totals never drift by a cent
// (0.1 + 0.2 style floating point errors).

import { localIsoDate } from './format.js';

const toCents = (amount) => Math.round((Number(amount) || 0) * 100);

// Rounds half away from zero, the way accountants expect.
function roundHalfUp(value) {
  return Math.sign(value) * Math.round(Math.abs(value));
}

export function lineTotalCents(item) {
  const qty = Number(item.qty) || 0;
  return roundHalfUp(qty * toCents(item.unitPrice));
}

// discount: a fixed amount taken off the subtotal (never more than the subtotal).
// taxRate: a percentage applied after the discount.
export function invoiceTotals({ items = [], taxRate = 0, discount = 0 } = {}) {
  const lines = items.map(lineTotalCents);
  const subtotal = lines.reduce((sum, cents) => sum + cents, 0);
  const discountCents = Math.min(Math.max(0, toCents(discount)), subtotal);
  const taxable = subtotal - discountCents;
  const tax = roundHalfUp((taxable * (Number(taxRate) || 0)) / 100);
  const total = taxable + tax;
  const cents = { lines, subtotal, discount: discountCents, tax, total };
  return {
    cents,
    lines: lines.map((c) => c / 100),
    subtotal: subtotal / 100,
    discount: discountCents / 100,
    tax: tax / 100,
    total: total / 100,
  };
}

// What an order total adds on top of its lines ({ qty, price }).
export function orderShipping({ lines = [], total = 0 } = {}) {
  const subtotal = lines.reduce((sum, line) => sum + lineTotalCents({ qty: line.qty, unitPrice: line.price }), 0);
  return Math.max(0, toCents(total) - subtotal) / 100;
}

// A sent invoice past its due date is overdue, whatever the stored status says.
export function effectiveStatus(invoice, today = localIsoDate()) {
  if (invoice.status === 'sent' && invoice.due && invoice.due < today) return 'overdue';
  return invoice.status;
}

export function daysBetween(fromIso, toIso) {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((to - from) / 86400000);
}
