// Number, money and date formatting helpers.
// Pure functions with no DOM access, so they run in the browser and in Node tests.

const DEFAULTS = { locale: 'en-US', currency: 'USD' };

export function formatCurrency(value, options = {}) {
  const { locale, currency, compact = false } = { ...DEFAULTS, ...options };
  const amount = Number(value) || 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: compact ? 0 : 2,
  }).format(amount);
}

export function formatNumber(value, options = {}) {
  const { locale, compact = false } = { ...DEFAULTS, ...options };
  return new Intl.NumberFormat(locale, {
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 0,
  }).format(Number(value) || 0);
}

// Percentage change from `previous` to `current`. Returns null when there is no
// meaningful base (previous is 0 or missing) instead of Infinity or NaN.
export function percentChange(current, previous) {
  const a = Number(current);
  const b = Number(previous);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  return ((a - b) / Math.abs(b)) * 100;
}

// "+12.4%", "-3.0%", "0.0%". Uses a real minus sign so screen readers say "minus".
export function formatDelta(change, digits = 1) {
  if (change === null || change === undefined || !Number.isFinite(change)) return 'n/a';
  const rounded = Number(change.toFixed(digits));
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toFixed(digits)}%`;
}

export function formatPercent(value, digits = 1) {
  return `${(Number(value) || 0).toFixed(digits)}%`;
}

// Dates in the data are ISO strings ("2026-12-14" or full timestamps).
// Plain dates are formatted in UTC so they never shift a day across time zones.
export function formatDate(iso, options = {}) {
  const { locale = DEFAULTS.locale, style = 'medium' } = options;
  if (!iso) return '';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const date = new Date(dateOnly ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(date.getTime())) return '';
  const formats = {
    short: { month: 'short', day: 'numeric' },
    medium: { year: 'numeric', month: 'short', day: 'numeric' },
    long: { year: 'numeric', month: 'long', day: 'numeric' },
  };
  return new Intl.DateTimeFormat(locale, {
    ...(formats[style] || formats.medium),
    ...(dateOnly ? { timeZone: 'UTC' } : {}),
  }).format(date);
}

// Today's date as "YYYY-MM-DD" on the user's own calendar. Unlike
// toISOString().slice(0, 10), which is the UTC date, this does not report
// yesterday between midnight and the UTC offset (until 05:00 in Pakistan).
export function localIsoDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// "5 min ago", "3 h ago", "2 d ago" relative to `now`.
export function timeAgo(iso, now = new Date()) {
  const then = new Date(iso).getTime();
  const seconds = Math.max(0, Math.round((now.getTime() - then) / 1000));
  if (!Number.isFinite(seconds)) return '';
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} d ago`;
}

// "in-stock" -> "In stock", "cash_on_delivery" -> "Cash on delivery".
export function humanize(slug = '') {
  const text = String(slug).replace(/[-_]+/g, ' ').trim();
  return text ? text[0].toUpperCase() + text.slice(1).toLowerCase() : '';
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}
