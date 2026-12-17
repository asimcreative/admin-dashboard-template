// Checks across the whole site: links and assets resolve, nothing is loaded
// from another origin, every page has the basics, forms are labelled, and the
// demo data is consistent. Runs offline with Node's test runner.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');

function walk(dir, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    if (['node_modules', '.git', '_site'].includes(name)) continue;
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) walk(path, out);
    else out.push(path.replace(/\\/g, '/'));
  }
  return out;
}

const files = walk('.').map((f) => f.replace(/^\.\//, ''));
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const cssFiles = files.filter((f) => f.endsWith('.css'));
const jsFiles = files.filter((f) => f.startsWith('assets/js/') && f.endsWith('.js'));
const shellPages = ['index.html', 'orders.html', 'products.html', 'customer.html', 'invoices.html', 'settings.html'];
const iconIds = new Set([...read('assets/img/icons.svg').matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
const idsIn = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const attrValues = (html, attr) => [...html.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, 'g'))].map((m) => m[1]);

test('the site has the expected pages', () => {
  for (const page of [...shellPages, 'login.html', 'register.html', '404.html']) {
    assert.ok(htmlFiles.includes(page), `${page} exists`);
  }
});

test('every local href and src resolves to a file, id or icon', () => {
  const problems = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const ids = idsIn(html);
    for (const url of [...attrValues(html, 'href'), ...attrValues(html, 'src')]) {
      if (/^(https?:|mailto:|data:)/.test(url)) continue;
      const [pathPart, hash] = url.split('#');
      const path = pathPart.split('?')[0];
      if (!path) {
        if (hash && !ids.has(hash)) problems.push(`${file}: #${hash} has no matching id`);
        continue;
      }
      const target = join(dirname(file), path).replace(/\\/g, '/');
      if (!existsSync(join(root, target))) {
        problems.push(`${file}: ${url} does not exist`);
        continue;
      }
      if (hash && target.endsWith('.svg') && !iconIds.has(hash)) problems.push(`${file}: icon ${hash} is missing`);
      if (hash && target.endsWith('.html') && !idsIn(read(target)).has(hash)) problems.push(`${file}: ${url} has no matching id`);
    }
  }
  assert.deepEqual(problems, []);
});

test('scripts only use icons and data files that exist', () => {
  const problems = [];
  for (const file of jsFiles) {
    const js = read(file);
    for (const [, name] of js.matchAll(/icon\('([a-z-]+)'/g)) {
      if (!iconIds.has(`i-${name}`)) problems.push(`${file}: icon "${name}" is missing`);
    }
    for (const [, list] of js.matchAll(/load(?:JSON|All)\(\[?([^)\]]*)\]?\)/g)) {
      for (const [, name] of list.matchAll(/'([a-z-]+)'/g)) {
        if (!existsSync(join(root, 'data', `${name}.json`))) problems.push(`${file}: data/${name}.json is missing`);
      }
    }
    for (const [, spec] of js.matchAll(/from '(\.[^']+)'/g)) {
      if (!existsSync(join(root, dirname(file), spec))) problems.push(`${file}: import ${spec} does not exist`);
    }
  }
  assert.deepEqual(problems, []);
});

test('nothing is loaded from another origin', () => {
  const problems = [];
  const allowedMeta = /<(?:link rel="canonical"|meta property="og:(?:url|image)")[^>]*>/g;
  for (const file of htmlFiles) {
    const html = read(file).replace(allowedMeta, '');
    for (const tag of html.match(/<(script|link|img|iframe|source|video|audio|embed|object)\b[^>]*>/g) || []) {
      if (/\s(?:src|href|data)="(?:https?:)?\/\//.test(tag)) problems.push(`${file}: ${tag}`);
    }
    for (const [, url] of html.matchAll(/url\(\s*['"]?((?:https?:)?\/\/[^'")]+)/g)) problems.push(`${file}: css url ${url}`);
  }
  for (const file of cssFiles) {
    const css = read(file);
    if (/@import/.test(css)) problems.push(`${file}: @import`);
    for (const [, url] of css.matchAll(/url\(\s*['"]?([^'")]+)/g)) {
      if (!url.startsWith('data:')) problems.push(`${file}: url(${url})`);
    }
  }
  for (const file of jsFiles) {
    const js = read(file);
    if (/(fetch|import)\(\s*['"`](?:https?:)?\/\//.test(js) || /from\s+['"](?:https?:)?\/\//.test(js)) problems.push(`${file}: remote request`);
  }
  assert.deepEqual(problems, []);
});

test('absolute links only point to the author site and the source repository', () => {
  const allowed = [/^https:\/\/www\.asimsaleem\.dev\/?$/, /^https:\/\/github\.com\/asimcreative\/admin-dashboard-template\/?$/, /^https:\/\/asimcreative\.github\.io\/admin-dashboard-template\//, /^http:\/\/www\.w3\.org\/2000\/svg/, /^https:\/\/www\.example\.com$/, /^https:\/\/schema\.org\/?$/, /^https:\/\/github\.com\/asimcreative\/?$/, /^https:\/\/www\.linkedin\.com\/in\/asimcreative\/?$/, /^https:\/\/opensource\.org\/licenses\/MIT$/];
  for (const file of htmlFiles) {
    for (const url of read(file).match(/https?:\/\/[^\s"'<>)]+/g) || []) {
      assert.ok(allowed.some((re) => re.test(url)), `${file}: unexpected absolute URL ${url}`);
    }
  }
});

test('every page has the basics and the credit link', () => {
  for (const file of htmlFiles) {
    const html = read(file);
    assert.match(html, /<html lang="en">/, `${file}: lang`);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/, `${file}: viewport`);
    assert.match(html, /<title>[^<]{5,70}<\/title>/, `${file}: title`);
    assert.match(html, /<meta name="description" content="[^"]{20,}">/, `${file}: description`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${file}: exactly one h1`);
    assert.equal((html.match(/<main[\s>]/g) || []).length, 1, `${file}: one main`);
    assert.match(html, /Built by <a href="https:\/\/www\.asimsaleem\.dev">Muhammad Asim Saleem<\/a>/, `${file}: credit`);
  }
});

test('the demo index has SEO and social meta tags', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/asimcreative\.github\.io\/admin-dashboard-template\/">/);
  for (const property of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+">`), property);
  }
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  const image = html.match(/<meta property="og:image" content="https:\/\/asimcreative\.github\.io\/admin-dashboard-template\/([^"]+)">/);
  assert.ok(image && existsSync(join(root, image[1])), 'og:image file exists in the repo');
});

test('every form control has a label', () => {
  const problems = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const labelled = new Set(attrValues(html, 'for'));
    // Controls wrapped in a <label> element.
    for (const [, inner] of html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)) {
      for (const [, id] of inner.matchAll(/<(?:input|select|textarea)\b[^>]*\sid="([^"]+)"/g)) labelled.add(id);
      for (const control of inner.match(/<(?:input|select|textarea)\b[^>]*>/g) || []) labelled.add(control);
    }
    for (const control of html.match(/<(?:input|select|textarea)\b[^>]*>/g) || []) {
      if (/type="(?:hidden|submit|button|reset)"/.test(control)) continue;
      if (/aria-label(?:ledby)?="/.test(control) || labelled.has(control)) continue;
      const id = control.match(/\sid="([^"]+)"/)?.[1];
      if (!id || !labelled.has(id)) problems.push(`${file}: ${control}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('the sidebar is the same on every app page and marks the current page', () => {
  const navOf = (file) => read(file).match(/<nav class="sidebar-nav"[\s\S]*?<\/nav>/)[0];
  const reference = navOf('index.html').replace(/ aria-current="page"/g, '');
  for (const file of shellPages) {
    const nav = navOf(file);
    assert.equal((nav.match(/aria-current="page"/g) || []).length, 1, `${file}: one current link`);
    assert.equal(nav.replace(/ aria-current="page"/g, ''), reference, `${file}: same links as index.html`);
  }
});

test('demo data is consistent', () => {
  const customers = JSON.parse(read('data/customers.json'));
  const products = JSON.parse(read('data/products.json'));
  const orders = JSON.parse(read('data/orders.json'));
  const invoices = JSON.parse(read('data/invoices.json'));
  const customerIds = new Set(customers.map((c) => c.id));
  const productIds = new Set(products.map((p) => p.id));
  assert.equal(customerIds.size, customers.length, 'unique customer ids');
  assert.equal(new Set(orders.map((o) => o.id)).size, orders.length, 'unique order ids');
  for (const order of orders) {
    assert.ok(customerIds.has(order.customerId), `${order.id} customer`);
    assert.equal(order.items, order.lines.reduce((sum, l) => sum + l.qty, 0), `${order.id} item count`);
    for (const line of order.lines) assert.ok(productIds.has(line.productId), `${order.id} product ${line.productId}`);
  }
  for (const invoice of invoices) assert.ok(customerIds.has(invoice.customerId), `${invoice.id} customer`);
  for (const person of [...customers, ...orders, ...invoices]) {
    if (person.email) assert.match(person.email, /@example\.com$/, 'sample emails use example.com');
  }
  const stats = JSON.parse(read('data/stats.json'));
  for (const [range, data] of Object.entries(stats.ranges)) {
    assert.equal(data.revenue.length, data.labels.length, `${range} revenue length`);
    assert.equal(data.previous.length, data.labels.length, `${range} previous length`);
    assert.equal(data.orders.length, data.labels.length, `${range} orders length`);
  }
});

test('no tool or vendor names that do not belong in the template', () => {
  // Built from pieces so this file does not match itself.
  const words = [['Cla', 'ude'], ['Anthr', 'opic'], ['Chat', 'GPT'], ['Ope', 'nAI'], ['Co', 'dex'], ['Copi', 'lot'], ['Gem', 'ini'], ['gener', 'ated']]
    .map((parts) => parts.join(''));
  const pattern = new RegExp(`\\b(${words.join('|')})\\b|\\bA${'I'}\\b`, 'i');
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    tracked = files;
  }
  const textual = tracked.filter((f) => !['.png', '.jpg', '.webp', '.ico', '.woff2'].includes(extname(f)) && existsSync(join(root, f)));
  const hits = textual.filter((f) => pattern.test(read(f))).map((f) => relative(root, join(root, f)));
  assert.deepEqual(hits, []);
});

// Realistic sign-in pages on a shared host can be mistaken for phishing, so
// every page with a password field says plainly that it is a demo, the sign-in
// and register pages stay out of search results, and no form posts anywhere.
test('pages with a password field show the demo banner; login and register are noindex', () => {
  const withPassword = htmlFiles.filter((f) => /type="password"/.test(read(f)));
  assert.deepEqual([...withPassword].sort(), ['login.html', 'register.html', 'settings.html']);
  for (const file of htmlFiles) {
    const html = read(file);
    if (withPassword.includes(file)) {
      const banner = html.match(/<body>\s*<p class="demo-banner" role="note">([^<]+)<\/p>/);
      assert.ok(banner, `${file}: demo banner must be the first element in <body>`);
      assert.match(banner[1], /^Demo page\. (This form does|These forms do) not send any data\.$/, `${file}: banner text`);
    }
    if (file === '404.html') continue; // error page, noindex on purpose
    const noindex = /<meta name="robots" content="noindex">/.test(html);
    assert.equal(noindex, ['login.html', 'register.html'].includes(file), `${file}: noindex only on login and register`);
  }
  assert.match(read('assets/css/app.css'), /\.demo-banner\s*\{/);
});

test('password forms post nowhere: no action, POST method, submit cancelled by attachValidation', () => {
  assert.match(read('assets/js/form-ui.js'), /form\.addEventListener\('submit', \(event\) => \{\s*event\.preventDefault\(\);/);
  const scripts = jsFiles.map((f) => read(f)).join('\n');
  for (const file of ['login.html', 'register.html', 'settings.html']) {
    for (const form of read(file).match(/<form\b[^>]*>[\s\S]*?<\/form>/g)) {
      if (!/type="password"/.test(form)) continue;
      const tag = form.match(/<form\b[^>]*>/)[0];
      const id = tag.match(/\bid="([^"]+)"/)[1];
      assert.doesNotMatch(tag, /\baction=/, `${file}#${id}: password form must not have an action`);
      assert.match(tag, /\bmethod="post"/, `${file}#${id}: POST keeps passwords out of the URL even without JavaScript`);
      assert.match(scripts, new RegExp(`getElementById\\('${id}'\\)`), `${file}#${id}: no script picks up this form`);
    }
  }
});
