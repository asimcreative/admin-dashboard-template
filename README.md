# Orbit Admin: free admin dashboard template in HTML, CSS and JavaScript

Orbit Admin is a free, open-source admin dashboard template in plain HTML, modern CSS and vanilla JavaScript for developers who want a ready-made admin panel without a framework. It has a collapsible sidebar, KPI cards, its own small SVG chart module (line, bar, donut, sparkline), a sortable and filterable orders table, products, customer details, invoices, settings, sign in, register and a 404 page, with light and dark themes. There are no frameworks, no CDN, no build step and no trackers. Built by [Muhammad Asim Saleem](https://www.asimsaleem.dev).

[![License: MIT](https://img.shields.io/badge/license-MIT-4f46e5.svg)](LICENSE)
![No dependencies](https://img.shields.io/badge/runtime%20dependencies-0-157f3b.svg)
![HTML CSS JS](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20JS-0b6aa2.svg)
[![CI](https://github.com/asimcreative/admin-dashboard-template/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/admin-dashboard-template/actions/workflows/ci.yml)

**Live demo:** <https://asimcreative.github.io/admin-dashboard-template/>

The sign-in and register pages and the change password form are not published as live pages, so they can't be mistaken for a real sign-in page; download the repository or open the files locally to try them. Screenshots: [sign in](docs/login.webp), [register](docs/register.webp).

**Get the code:** `git clone https://github.com/asimcreative/admin-dashboard-template.git` then `npm start` (see [Quick start](#quick-start)).

![Orbit Admin dashboard in dark mode with KPI cards, a revenue line chart and an orders by channel donut chart](assets/img/og-image.png)

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Dashboard | `index.html` | KPI cards with trends and sparklines, revenue line chart (this period vs previous), orders bar chart, channel donut, recent orders, top products, monthly goals, 7 day / 30 day / 12 month range switch, CSV download |
| Orders | `orders.html` | Search, status and channel filters, sortable columns, pagination, rows per page, order detail dialog, CSV export of the filtered rows. The table state is kept in the URL (`?q=mateo&status=shipped&sort=total&dir=asc`) |
| Products | `products.html` | Inventory summary, search, category and stock filters, sorting, grid or list view, product images drawn in CSS |
| Customer detail | `customer.html?id=c-1001` | Profile, tags, lifetime spend, monthly spend chart, order history, customer directory, notes saved in the browser |
| Invoices | `invoices.html` | Outstanding, overdue and paid totals, status filters, printable invoice preview with exact totals, overdue detection |
| Settings | `settings.html` | Tabs for profile, notifications, security and appearance. Validated forms, password strength meter, show password buttons, delete account dialog, theme choice |
| Sign in | [`login.html`](login.html) ([screenshot](docs/login.webp)) | Split layout with CSS art, validation, show password, demo account button. Not on the live demo |
| Register | [`register.html`](register.html) ([screenshot](docs/register.webp)) | Validation, password strength meter, terms checkbox. Not on the live demo |
| 404 | `404.html` | Self-contained error page. GitHub Pages serves it for any missing URL |

## Features

- **App shell:** sidebar that collapses to an icon rail on desktop (remembered) and becomes a drawer with a backdrop and focus trap below 1024px. The topbar has a search form (press <kbd>/</kbd> to focus it), a notifications panel with "mark all as read", a profile menu and a theme switch.
- **SVG chart module** (`assets/js/lib/charts.js`): pure functions that return SVG markup, with "nice" axis ticks, label thinning, rounded bar ends, donut arcs and sparklines. The browser layer (`assets/js/chart-ui.js`) renders at the real container width, re-renders on resize, and adds a crosshair tooltip, hover states and arrow-key reading. Each chart has a "show as a table" alternative.
- **Table logic** (`assets/js/lib/table.js`): stable sorting with empty values last, accent and case insensitive search, exact-match filters and pagination with page gaps.
- **Forms** (`assets/js/lib/validate.js`, `assets/js/form-ui.js`): reusable rules, inline errors linked with `aria-describedby`, `aria-invalid`, an error summary that links to each field, and focus management. Nothing is sent anywhere: each form shows a demo message instead.
- **Accessible:** landmarks, skip link, one `h1` per page, labelled controls, visible focus styles, `aria-sort` on sortable headers, `aria-current` in navigation and pagination, live regions for results, and color contrast that meets WCAG AA in both themes. Status badges always pair color with text.
- **Themes:** light and dark, following the system setting until the user picks one. The choice is saved in `localStorage`, and a tiny script in `<head>` applies it before the page paints. Printing always uses the light palette.
- **Responsive** down to 360px wide. Wide tables scroll inside their card instead of breaking the page.
- **Reduced motion** is respected everywhere.
- **Data from local JSON** in `data/`. Swap the `fetch` calls in `assets/js/data.js` for your API.

## Quick start

```bash
git clone https://github.com/asimcreative/admin-dashboard-template.git
cd admin-dashboard-template
npm start
```

Then open <http://127.0.0.1:8080/>. `npm start` runs a tiny static server (`scripts/serve.mjs`, no dependencies) that also serves `404.html` for unknown paths, like GitHub Pages does.

Any static server works: `python -m http.server 8080`, the VS Code Live Server extension, nginx and so on. Opening the HTML files straight from disk (`file://`) will not load the data, because browsers block ES modules and `fetch()` there. The page shows a message explaining this.

To publish on GitHub Pages, push the repository and enable Pages for the `main` branch, root folder. All paths are relative, so it also works from a subfolder on any host.

The live demo of this repository is published differently: `.github/workflows/pages.yml` runs `node scripts/build-pages.mjs _site`, which copies the site without `login.html` and `register.html`, points the links to them at the screenshots in `docs/`, and swaps the change password form in `settings.html` for a short note. The workflow fails if any published file has a password field.

## Customise

### Colors, radius and sizes

Everything visual comes from CSS custom properties at the top of `assets/css/app.css`. Change them there, or override them in your own stylesheet loaded after it:

```css
:root {
  --primary: #0f766e;          /* buttons, links, focus ring */
  --primary-hover: #115e59;
  --primary-soft: #e6f4f2;     /* icon tiles, selected rows */
  --primary-text: #0f766e;     /* links and text on light surfaces */
  --sidebar-bg: #0f1f1d;
  --sidebar-accent: #5eead4;
  --radius: 8px;
  --radius-lg: 12px;
  --sidebar-width: 240px;
  --font-sans: "Inter", system-ui, sans-serif;
}

:root[data-theme="dark"] {
  --primary: #2dd4bf;
  --on-primary: #04201d;
}
```

Keep text colors at 4.5:1 contrast or more against their backgrounds.

### Chart colors

Charts use `--series-1` to `--series-5` and `--series-muted`. The default order was checked for color-blind safety, with separate steps for the dark theme. If you rebrand, keep a similar contrast between neighbouring colors and never rely on color alone: legends, tooltips and the table view carry the same information.

```js
import { lineChart, barChart, donutChart, sparkline, niceTicks } from './assets/js/lib/charts.js';

const svg = lineChart({
  id: 'sales',
  title: 'Sales',
  desc: 'Daily sales for the last week',
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  series: [
    { name: 'This week', values: [12, 18, 15, 22, 19] },
    { name: 'Last week', values: [10, 14, 16, 17, 15], className: 'series-muted', dashed: true },
  ],
  width: 640,
  height: 260,
  format: (v) => `$${v}K`,
});
```

In the browser, use `mountLineChart`, `mountBarChart` or `mountDonutChart` from `assets/js/chart-ui.js` to get resizing, tooltips and keyboard support. Each returns an object with `update(newConfig)`.

### Navigation and pages

The sidebar and topbar markup is repeated in each app page so every file works on its own without a build step. If you change a menu item, change it in all six app pages (`index`, `orders`, `products`, `customer`, `invoices`, `settings`). `npm test` fails if the sidebars differ.

To add a page, copy `orders.html`, change the `<main>` content and the `aria-current="page"` link, and add a module in `assets/js/pages/`.

### Data

| File | Used by |
| --- | --- |
| `data/app.json` | Store name, locale and currency for all number formatting |
| `data/stats.json` | Dashboard ranges, KPIs, channels and goals |
| `data/orders.json` | Orders table, recent orders, customer history |
| `data/products.json` | Products page and top products |
| `data/customers.json` | Customer detail and directory |
| `data/invoices.json` | Invoices page |
| `data/notifications.json` | Topbar notifications |

Change `locale` and `currency` in `data/app.json` (for example `"en-PK"` and `"PKR"`) and every amount and date follows. All names, emails and figures in the demo data are fictional.

### Remove the demo notices

`login.html`, `register.html` and `settings.html` start with a `<p class="demo-banner">` notice saying the forms do not send any data, and the sign-in and register pages carry `<meta name="robots" content="noindex">`, so nobody mistakes the live demo for a real sign-in page. Remove both when you connect the forms to your backend. The demo forms never post anywhere: the scripts cancel the submit, and the password forms use `method="post"` so a password never ends up in a URL.

### Remove the credit

The footer says "Built by Muhammad Asim Saleem" with a link. You are free to remove it or replace it with your own. The MIT license only asks you to keep the license notice in the source.

## Project structure

```
index.html  orders.html  products.html  customer.html
invoices.html  settings.html  login.html  register.html  404.html
assets/
  css/
    app.css            design tokens, shell, components, print styles
    charts.css         chart marks, tooltip, legends
    auth.css           sign in and register layout
  img/
    icons.svg          icon sprite (use with <svg><use href="assets/img/icons.svg#i-name">)
    favicon.svg
    og-image.png       social preview image
  js/
    theme-init.js      applies the saved theme before first paint
    app.js             shell: sidebar, menus, notifications, theme, toasts
    data.js            loads data/*.json
    chart-ui.js        responsive charts, tooltips, keyboard reading
    form-ui.js         connects validation rules to forms
    lib/               pure modules, unit tested in Node
      charts.js  table.js  format.js  validate.js  invoice.js
    pages/             one module per page
data/                  demo data (JSON)
scripts/serve.mjs      local preview server
scripts/build-pages.mjs  copy of the site for the live demo (see Quick start)
docs/                  screenshots of the sign-in and register pages
test/                  node:test suites
```

## Tests

```bash
npm install
npm test
```

`npm test` runs two things, both offline:

1. **html-validate** on every HTML file.
2. **Node's test runner** (`node --test`) with:
   - unit tests for the chart module (ticks, scales, paths, arcs, bars, escaping), table logic (sorting, filtering, pagination), formatting, validation rules and password strength, and invoice totals in integer cents;
   - site checks: every local `href` and `src` resolves (including icon ids and `page.html#id` targets), scripts only use icons and data files that exist, nothing is loaded from another origin, every page has a title, description, one `h1`, one `main` and the credit link, every form control has a label, the sidebar is identical on all app pages, and the demo data is consistent.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari (2023 and later). The template uses ES modules, CSS custom properties, `color-mix()`, `:has()`, `<dialog>`, the `inert` attribute and `ResizeObserver`.

## FAQ

### Is Orbit Admin free to use?

Yes. It is MIT licensed, so you can use it in personal and commercial projects, including client work.

### Does it need React, Bootstrap, a CDN or a build step?

No. It is plain HTML, modern CSS and vanilla JavaScript with no runtime dependencies, no CDN and no build step. The charts are drawn by its own small SVG module instead of a chart library.

### Can I connect it to my own backend or API?

Yes. The demo reads local JSON files from `data/`; swap the `fetch` calls in `assets/js/data.js` for your API (see [Data](#data)).

### Does it support dark mode?

Yes. It has light and dark themes that follow the system setting until the user picks one, and the choice is saved in `localStorage`.

### Why does nothing load when I open the HTML file directly?

Browsers block ES modules and `fetch()` on `file://` URLs. Run `npm start` or any static server, such as `python -m http.server 8080`, and open the page over http.

### Is it responsive?

Yes. The layout works down to 360px wide: the sidebar becomes a drawer below 1024px and wide tables scroll inside their card.

## Contributing

Issues and pull requests are welcome. Please:

1. Keep it framework-free with no runtime dependencies and no external requests.
2. Run `npm test` before opening a pull request.
3. Check new UI with the keyboard only, in both themes, and at 360px wide.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem. Built by [Muhammad Asim Saleem](https://www.asimsaleem.dev).
