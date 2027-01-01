# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## Unreleased

### Security

- The local preview server (`npm start`, `scripts/serve.mjs`) served hidden files such as `/.git/config` and `/.git/HEAD`, also when the dot was hidden behind an encoded backslash (`/%5C.git%5Cconfig`). Any path with a segment that starts with a dot now gets 404. The server already listened on 127.0.0.1 only, so this was reachable from the same machine, not the network.

### Fixed

- The order detail dialog could show "$0.00" shipping instead of "Free" when the order total equalled the sum of its lines, because of floating point rounding (0.7 + 0.1 is not exactly 0.8). Shipping is now worked out in cents.

## 1.0.2 - 2026-12-21

### Security

- The live demo no longer publishes the sign-in and register pages or the change password form, so the demo can't be mistaken for a real sign-in page. GitHub Pages now deploys from `.github/workflows/pages.yml`, which runs `scripts/build-pages.mjs` to copy the site without `login.html` and `register.html`, point the "Sign in", "Register" and "Sign out" links at screenshots in `docs/`, and replace the change password form in `settings.html` with a note that links to the source. The workflow fails if any published file has a password field. All files stay in the repository.

### Changed

- `settings.js` skips the password form code when the form is not on the page.
- New `test/pages.test.js` checks the published copy: no sign-in or register page, no password field, and every local link resolves.

### Fixed

- Orders and dashboard CSV downloads: cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading apostrophe, so a customer named `=HYPERLINK(...)` is not run as a formula when the file is opened in Excel, LibreOffice or Google Sheets. Phone numbers and plain negative numbers are left as they are. A carriage return inside a cell is now quoted too. Both pages share `toCsv()` in `assets/js/lib/table.js`, with unit tests.
- Orders: a link with a status, channel, page size or sort column that does not exist (for example `?status=paid`) showed "No matching orders" while the filter still said "All statuses", or left the page size box empty. Unknown values now fall back to the default.
- Invoices used the UTC date as "today", so between midnight and the UTC offset (until 05:00 in Pakistan) an invoice due the day before was not shown as overdue yet and "Due in" counts were a day off; new customer notes were dated the day before too. A new `localIsoDate()` helper in `format.js` now gives the date on the user's own calendar.

## 1.0.1 - 2026-12-16

### Security

- Realistic sign-in pages on a shared `github.io` host can be mistaken for phishing (a browser safety filter flagged the host). `login.html`, `register.html` and `settings.html`, the pages with a password field, now start with a visible "Demo page. This form does not send any data." banner ("These forms" on settings), styled by `.demo-banner` in `app.css`. The sign-in and register pages also get `<meta name="robots" content="noindex">`.
- The three password forms now use `method="post"`, so if the scripts ever fail to load, a password is never put in the page URL. With the scripts loaded, the submit is cancelled as before.

### Changed

- New tests check the banner, the `noindex` tags, and that each password form has no `action`, uses POST and is handled by a page script. The README explains how to remove the demo notices.

## 1.0.0 - 2026-12-16

### Added

- App shell: collapsible sidebar (icon rail on desktop, drawer with focus trap on small screens), topbar search with a <kbd>/</kbd> shortcut, notifications panel, profile menu, light and dark themes with no flash on load.
- Dashboard (`index.html`): KPI cards with trends and sparklines, revenue line chart against the previous period, orders bar chart, orders by channel donut, recent orders, top products, monthly goals, 7 day / 30 day / 12 month switch and CSV download.
- Orders (`orders.html`): search, status and channel filters, sortable columns with `aria-sort`, pagination, order detail dialog, CSV export, state kept in the URL.
- Products (`products.html`): inventory summary, filters, sorting, grid and list views, CSS-drawn product images.
- Customer detail (`customer.html`): profile, spend chart, order history, directory and notes saved in the browser.
- Invoices (`invoices.html`): billing summary, status filters, printable invoice preview, overdue detection.
- Settings (`settings.html`): tabbed profile, notifications, security and appearance sections with validated forms, password strength meter and a delete account dialog.
- Sign in, register and a self-contained 404 page.
- `assets/js/lib/charts.js`: dependency-free SVG line, bar, donut and sparkline charts with tooltips, keyboard reading and table alternatives.
- `assets/js/lib/table.js`, `format.js`, `validate.js` and `invoice.js`: pure modules with `node:test` unit tests.
- `npm test`: html-validate on every page plus site checks for links, external requests, labels, meta tags and demo data.
- `npm start`: zero-dependency local preview server.
