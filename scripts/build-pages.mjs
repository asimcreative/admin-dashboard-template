#!/usr/bin/env node
// Builds the copy of the site that GitHub Pages publishes (see
// .github/workflows/pages.yml). Usage: node scripts/build-pages.mjs [outDir]
//
// The sign-in and register pages and the change password form stay in the
// repository for people who download the template, but they are not published
// as live pages, so the demo can't be mistaken for a real sign-in page. In the
// published copy, links to those pages open a screenshot instead.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const repo = 'https://github.com/asimcreative/admin-dashboard-template';

// Folders and files that make up the site. Everything else (tests, scripts,
// package files, README) is left out.
const include = ['assets', 'data', 'docs'];
export const removed = ['login.html', 'register.html', 'assets/css/auth.css', 'assets/js/pages/login.js', 'assets/js/pages/register.js'];
export const linkTargets = { 'login.html': 'docs/login.webp', 'register.html': 'docs/register.webp' };

const passwordNote = `<div class="card-body form-stack" id="password-note">
            <p class="hint">The change password form is not part of the live demo, so this page can't be mistaken for a real sign-in page. It is included in the template: see <a href="${repo}/blob/main/settings.html">settings.html on GitHub</a>.</p>
          </div>`;

// Matches type="password", type='password' and type=password, any case.
export const passwordInput = /type\s*=\s*["']?password\b/i;

function filesIn(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) filesIn(path, base, out);
    else out.push(path.slice(base.length + 1).replace(/\\/g, '/'));
  }
  return out;
}

export function buildPages(outDir) {
  const out = resolve(outDir);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  for (const name of readdirSync(root)) {
    if (name.endsWith('.html')) cpSync(join(root, name), join(out, name));
  }
  for (const dir of include) {
    if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true });
  }
  for (const file of removed) rmSync(join(out, file), { force: true });

  for (const file of filesIn(out).filter((f) => f.endsWith('.html'))) {
    const path = join(out, file);
    let html = readFileSync(path, 'utf8');
    for (const [page, target] of Object.entries(linkTargets)) {
      html = html.replaceAll(`href="${page}"`, `href="${target}"`);
    }
    if (file === 'settings.html') {
      const form = /<form class="card-body form-stack" id="password-form"[\s\S]*?<\/form>/;
      if (!form.test(html)) throw new Error('settings.html: the change password form was not found');
      html = html.replace(form, passwordNote);
      html = html.replace('<p class="card-subtitle">Change your password and protect your account.</p>', '<p class="card-subtitle">Protect your account.</p>');
    }
    writeFileSync(path, html);
  }

  const problems = [];
  for (const file of filesIn(out)) {
    if (!/\.(html|js|css|json|svg)$/.test(file)) continue;
    const text = readFileSync(join(out, file), 'utf8');
    if (passwordInput.test(text)) problems.push(`${file}: password input`);
    for (const page of Object.keys(linkTargets)) {
      if (text.includes(`"${page}`)) problems.push(`${file}: link to ${page}`);
    }
  }
  for (const target of Object.values(linkTargets)) {
    if (!existsSync(join(out, target))) problems.push(`${target} is missing`);
  }
  if (problems.length) throw new Error(`The published copy is not clean:\n${problems.join('\n')}`);
  return filesIn(out);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] || join(root, '_site');
  const files = buildPages(outDir);
  console.log(`Wrote ${files.length} files to ${outDir}`);
}
