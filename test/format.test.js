import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrency, formatNumber, percentChange, formatDelta, formatDate, timeAgo, initials, humanize,
} from '../assets/js/lib/format.js';

test('formatCurrency formats standard and compact amounts', () => {
  assert.equal(formatCurrency(1234.5), '$1,234.50');
  assert.equal(formatCurrency(0), '$0.00');
  assert.equal(formatCurrency('oops'), '$0.00');
  assert.equal(formatCurrency(128400, { compact: true }), '$128.4K');
  assert.equal(formatCurrency(99, { currency: 'EUR', locale: 'de-DE' }).replace(/\s/g, ' '), '99,00 €');
});

test('formatNumber groups thousands', () => {
  assert.equal(formatNumber(1234567), '1,234,567');
  assert.equal(formatNumber(15300, { compact: true }), '15.3K');
});

test('percentChange handles normal values and a zero base', () => {
  assert.equal(percentChange(120, 100), 20);
  assert.equal(percentChange(80, 100), -20);
  assert.equal(percentChange(5, 0), null);
  assert.equal(percentChange(5, undefined), null);
  assert.equal(percentChange(-50, -100), 50);
});

test('formatDelta adds a sign and uses a real minus character', () => {
  assert.equal(formatDelta(12.345), '+12.3%');
  assert.equal(formatDelta(-3), '−3.0%');
  assert.equal(formatDelta(0), '0.0%');
  assert.equal(formatDelta(-0.01), '0.0%');
  assert.equal(formatDelta(null), 'n/a');
});

test('formatDate never shifts plain dates across time zones', () => {
  assert.equal(formatDate('2026-12-01'), 'Dec 1, 2026');
  assert.equal(formatDate('2026-01-31', { style: 'short' }), 'Jan 31');
  assert.equal(formatDate('2026-03-05', { style: 'long' }), 'March 5, 2026');
  assert.equal(formatDate(''), '');
  assert.equal(formatDate('not a date'), '');
});

test('timeAgo gives short relative labels', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  assert.equal(timeAgo('2026-12-16T11:59:30Z', now), 'just now');
  assert.equal(timeAgo('2026-12-16T11:45:00Z', now), '15 min ago');
  assert.equal(timeAgo('2026-12-16T07:00:00Z', now), '5 h ago');
  assert.equal(timeAgo('2026-12-13T12:00:00Z', now), '3 d ago');
});

test('initials takes first and last name', () => {
  assert.equal(initials('Amina Rauf'), 'AR');
  assert.equal(initials('  sara  van der berg '), 'SB');
  assert.equal(initials('Zed'), 'Z');
  assert.equal(initials(''), '?');
});

test('humanize turns slugs into labels', () => {
  assert.equal(humanize('in-stock'), 'In stock');
  assert.equal(humanize('cash_on_delivery'), 'Cash on delivery');
  assert.equal(humanize('PAID'), 'Paid');
  assert.equal(humanize(''), '');
});
