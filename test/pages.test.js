// Checks the copy of the site that GitHub Pages publishes
// (scripts/build-pages.mjs): no sign-in or register page, no password field,
// and every local link still resolves.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildPages, removed, linkTargets, passwordInput } from '../scripts/build-pages.mjs';

const out = mkdtempSync(join(tmpdir(), 'orbit-pages-'));
after(() => rmSync(out, { recursive: true, force: true }));
const files = buildPages(out);
const read = (file) => readFileSync(join(out, file), 'utf8');
const htmlFiles = files.filter((f) => f.endsWith('.html'));

test('the published copy leaves out the sign-in and register pages', () => {
  for (const file of removed) assert.ok(!files.includes(file), `${file} is not published`);
  for (const page of ['index.html', 'orders.html', 'products.html', 'customer.html', 'invoices.html', 'settings.html', '404.html']) {
    assert.ok(files.includes(page), `${page} is published`);
  }
  assert.ok(!files.some((f) => /^(test|scripts|node_modules)\//.test(f) || f === 'package.json'), 'only site files are published');
});

test('no published file has a password field', () => {
  const hits = files.filter((f) => /\.(html|js|css|json|svg)$/.test(f) && passwordInput.test(read(f)));
  assert.deepEqual(hits, []);
});

test('links to the sign-in and register pages open their screenshots', () => {
  for (const file of htmlFiles) {
    const html = read(file);
    for (const page of Object.keys(linkTargets)) assert.ok(!html.includes(`href="${page}"`), `${file}: still links to ${page}`);
  }
  const index = read('index.html');
  for (const target of Object.values(linkTargets)) {
    assert.ok(files.includes(target), `${target} is published`);
    assert.ok(index.includes(`href="${target}"`), `index.html links to ${target}`);
  }
});

test('settings keeps its other sections and explains where the password form is', () => {
  const html = read('settings.html');
  assert.doesNotMatch(html, /id="password-form"/);
  assert.match(html, /id="password-note"/);
  assert.match(html, /href="https:\/\/github\.com\/asimcreative\/admin-dashboard-template\/blob\/main\/settings\.html"/);
  for (const id of ['profile-form', 'notifications-form', 'security', 'open-delete', 'delete-form', 'appearance']) {
    assert.match(html, new RegExp(`id="${id}"`), `settings.html keeps #${id}`);
  }
  assert.match(read('assets/js/pages/settings.js'), /if \(passwordForm\) \{/, 'settings.js runs without the password form');
});

test('every local href and src in the published copy resolves', () => {
  const problems = [];
  for (const file of htmlFiles) {
    for (const [, url] of read(file).matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      if (/^(https?:|mailto:|data:|#)/.test(url) || !url) continue;
      const path = url.split('#')[0].split('?')[0];
      if (path && !existsSync(join(out, dirname(file), path))) problems.push(`${file}: ${url}`);
    }
  }
  assert.deepEqual(problems, []);
});
