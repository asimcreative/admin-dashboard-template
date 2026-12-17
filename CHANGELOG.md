# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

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
