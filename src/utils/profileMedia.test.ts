import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSafeImageUrl,
  MAX_BIO_LENGTH,
  normalizeImageUrl,
  sanitizeBio,
  validateCountry,
  validateEmailAddress,
  validatePassword,
  validatePhoneNumber,
  validateSchool,
} from './profileMedia';

test('isSafeImageUrl accepts https, local asset presets, and compact base64 images', () => {
  assert.equal(isSafeImageUrl('https://example.com/avatar.png'), true);
  assert.equal(isSafeImageUrl('/src/assets/images/hero_cyber_arena_1797742901162.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeImageUrl(''), true);
});

test('isSafeImageUrl blocks javascript, html data URIs, and traversal paths', () => {
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageUrl('/src/assets/images/../../etc/passwd'), false);
  assert.equal(normalizeImageUrl('javascript:alert(1)'), '');
});

test('sanitizeBio trims and enforces max length', () => {
  assert.equal(sanitizeBio('  Hello world  '), 'Hello world');
  const long = 'a'.repeat(MAX_BIO_LENGTH + 40);
  assert.equal(sanitizeBio(long).length, MAX_BIO_LENGTH);
});

test('validateEmailAddress, phone, school, country, and password enforce rules without email regex', () => {
  assert.equal(validateEmailAddress('student@icte.edu'), null);
  assert.equal(validateEmailAddress('custom-format-input'), null);
  assert.notEqual(validateEmailAddress('   '), null);
  assert.notEqual(validateEmailAddress(`${'a'.repeat(161)}@example.com`), null);
  assert.equal(validatePhoneNumber('+63 917 555 0192', true), null);
  assert.notEqual(validatePhoneNumber('12345', true), null);
  assert.equal(validateSchool('State University', true), null);
  assert.notEqual(validateSchool('', true), null);
  assert.equal(validateCountry('Philippines', true), null);
  assert.notEqual(validateCountry('A', true), null);
  assert.equal(validatePassword('secret123'), null);
  assert.notEqual(validatePassword('123'), null);
});
