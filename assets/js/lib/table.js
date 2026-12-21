// Client-side table logic: sorting, filtering, pagination and CSV export.
// Pure functions that never mutate their input.

function detectType(value) {
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return 'date';
  return 'string';
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function compareValues(a, b, type = 'auto') {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  const kind = type === 'auto' ? detectType(a) : type;
  if (kind === 'number') return Number(a) - Number(b);
  if (kind === 'date') return new Date(a).getTime() - new Date(b).getTime();
  return collator.compare(String(a), String(b));
}

// Stable sort by `key`. Empty values always go last, whichever the direction.
export function sortRows(rows, key, direction = 'asc', type = 'auto') {
  if (!key) return rows.slice();
  const factor = direction === 'desc' ? -1 : 1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((x, y) => {
      const a = x.row[key];
      const b = y.row[key];
      const aEmpty = a === null || a === undefined || a === '';
      const bEmpty = b === null || b === undefined || b === '';
      if (aEmpty || bEmpty) {
        if (aEmpty && bEmpty) return x.index - y.index;
        return aEmpty ? 1 : -1;
      }
      return compareValues(a, b, type) * factor || x.index - y.index;
    })
    .map((entry) => entry.row);
}

// Case and accent insensitive text search across `fields`, plus exact-match
// `where` filters. An empty value in `where` (or the string "all") is ignored.
export function filterRows(rows, { query = '', fields = [], where = {} } = {}) {
  const needle = normalise(query);
  const conditions = Object.entries(where).filter(([, v]) => v !== '' && v !== 'all' && v != null);
  return rows.filter((row) => {
    for (const [key, value] of conditions) {
      if (String(row[key]) !== String(value)) return false;
    }
    if (!needle) return true;
    const keys = fields.length ? fields : Object.keys(row);
    return keys.some((key) => normalise(row[key]).includes(needle));
  });
}

function normalise(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Returns one page of rows plus everything a pagination UI needs.
// `page` is 1-based and clamped into range.
export function paginate(rows, page = 1, perPage = 10) {
  const size = Math.max(1, Math.floor(perPage) || 10);
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (current - 1) * size;
  const items = rows.slice(start, start + size);
  return {
    items,
    page: current,
    pages,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + items.length,
  };
}

// Compact list of page numbers with gaps, e.g. [1, 'gap', 4, 5, 6, 'gap', 12].
export function pageList(current, pages, siblings = 1) {
  const visible = new Set([1, pages]);
  for (let p = current - siblings; p <= current + siblings; p++) {
    if (p >= 1 && p <= pages) visible.add(p);
  }
  const sorted = [...visible].sort((a, b) => a - b);
  const result = [];
  sorted.forEach((p, i) => {
    if (i > 0) {
      const gap = p - sorted[i - 1];
      if (gap === 2) result.push(p - 1);
      else if (gap > 2) result.push('gap');
    }
    result.push(p);
  });
  return result;
}

// One CSV cell. Spreadsheet apps run a cell that starts with =, +, -, @, tab or
// carriage return as a formula, so a customer named "=HYPERLINK(...)" would run
// when the export is opened. Such cells get a leading apostrophe, except signed
// values that are clearly just numbers ("-500", "+92 300 0000000").
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !/^[+-][\d\s().,-]*$/.test(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// CSV text with CRLF line endings (RFC 4180) for an array of rows.
export function toCsv(rows) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

// Table state from the page URL. The query string can be edited, cut short or
// out of date, so every value is checked against `allowed` ({ status: [...] })
// and replaced by its default when the page has no such option.
export function readTableState(params, defaults, allowed = {}) {
  const state = { ...defaults };
  for (const [key, fallback] of Object.entries(defaults)) {
    const raw = params.get(key);
    if (raw === null || raw === '') continue;
    const value = typeof fallback === 'number' ? Number(raw) : raw;
    const ok = allowed[key]
      ? allowed[key].includes(value)
      : typeof value === 'string' || (Number.isInteger(value) && value > 0);
    if (ok) state[key] = value;
  }
  return state;
}
