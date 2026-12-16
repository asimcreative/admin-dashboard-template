import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isEmail, isUrl, rules, validateField, validateForm, passwordStrength } from '../assets/js/lib/validate.js';

test('isEmail accepts normal addresses and rejects broken ones', () => {
  for (const ok of ['hello@example.com', 'first.last+tag@sub.example.co.uk', ' a@b.io ']) assert.ok(isEmail(ok), ok);
  for (const bad of ['', 'hello', 'hello@', '@example.com', 'a@b', 'a b@c.com', 'a@b..com', 'a@.com', 'a@b.com.']) assert.ok(!isEmail(bad), bad);
});

test('isUrl only accepts http and https with a real host', () => {
  assert.ok(isUrl('https://www.example.com/path'));
  assert.ok(isUrl('http://example.org'));
  assert.ok(!isUrl('javascript:alert(1)'));
  assert.ok(!isUrl('ftp://example.com'));
  assert.ok(!isUrl('https://localhost'));
  assert.ok(!isUrl('example.com'));
});

test('required handles strings, whitespace and checkboxes', () => {
  const required = rules.required('Required');
  assert.equal(required(''), 'Required');
  assert.equal(required('   '), 'Required');
  assert.equal(required(undefined), 'Required');
  assert.equal(required('x'), '');
  assert.equal(required(false), 'Required');
  assert.equal(required(true), '');
});

test('optional rules pass on empty values', () => {
  assert.equal(rules.email('Bad')(''), '');
  assert.equal(rules.url('Bad')(''), '');
  assert.equal(rules.minLength(3, 'Short')(''), '');
  assert.equal(rules.pattern(/^\d+$/, 'Digits')(''), '');
});

test('length, pattern and matches rules', () => {
  assert.equal(rules.minLength(3, 'Short')('ab'), 'Short');
  assert.equal(rules.minLength(3, 'Short')(' ab '), 'Short', 'trims before counting');
  assert.equal(rules.maxLength(5, 'Long')('abcdef'), 'Long');
  assert.equal(rules.pattern(/^[a-z0-9_]+$/, 'Bad')('Hira!'), 'Bad');
  assert.equal(rules.matches('password', 'Mismatch')('abc', { password: 'abd' }), 'Mismatch');
  assert.equal(rules.matches('password', 'Mismatch')('abc', { password: 'abc' }), '');
});

test('validateField returns the first failing message', () => {
  const fieldRules = [rules.required('Enter an email'), rules.email('Enter a valid email')];
  assert.equal(validateField('', fieldRules), 'Enter an email');
  assert.equal(validateField('nope', fieldRules), 'Enter a valid email');
  assert.equal(validateField('a@example.com', fieldRules), '');
});

test('validateForm collects errors in schema order', () => {
  const schema = {
    name: [rules.required('Enter your name')],
    email: [rules.required('Enter an email'), rules.email('Enter a valid email')],
    confirm: [rules.matches('password', 'Passwords do not match')],
    terms: [rules.required('Accept the terms')],
  };
  const result = validateForm({ name: '', email: 'x', password: 'a', confirm: 'b', terms: false }, schema);
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.errors), ['name', 'email', 'confirm', 'terms']);
  assert.equal(result.errors.email, 'Enter a valid email');
  const ok = validateForm({ name: 'Hira', email: 'h@example.com', password: 'a', confirm: 'a', terms: true }, schema);
  assert.deepEqual(ok, { valid: true, errors: {} });
});

test('passwordStrength scores length, variety and common patterns', () => {
  assert.equal(passwordStrength('').score, 0);
  assert.equal(passwordStrength('abc').score, 0);
  assert.equal(passwordStrength('Ab1!').score, 1, 'short passwords are capped');
  assert.equal(passwordStrength('abcdefgh').score, 1);
  assert.equal(passwordStrength('abcdefgh12').score, 1);
  assert.equal(passwordStrength('Kestrel2026').score, 2);
  assert.equal(passwordStrength('Kestrel20266').score, 3);
  assert.equal(passwordStrength('Tr1cky-Lantern-42').score, 4);
  assert.equal(passwordStrength('Password123!').score, 1, 'common words are capped');
  assert.equal(passwordStrength('aaaaBBBB1111!!!!').score, 1, 'repeated characters are capped');
  assert.equal(passwordStrength('Tr1cky-Lantern-42').label, 'Strong');
});

test('strongPassword rule needs a score of 3 or more', () => {
  const strong = rules.strongPassword('Too weak');
  assert.equal(strong('abcdefgh'), 'Too weak');
  assert.equal(strong('Kestrel20266'), '');
  assert.equal(strong('abcd1234ABCD!'), 'Too weak', 'sequences are capped');
});
