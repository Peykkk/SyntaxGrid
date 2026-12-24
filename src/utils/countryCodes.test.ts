import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatPhoneWithCountry,
  getCountryDialCode,
  normalizePhoneKey,
  splitPhoneByCountry,
  validatePhoneForCountry,
} from './countryCodes';

test('getCountryDialCode maps Philippines to +63 and other countries accurately', () => {
  assert.equal(getCountryDialCode('Philippines'), '+63');
  assert.equal(getCountryDialCode('philippines'), '+63');
  assert.equal(getCountryDialCode('United States'), '+1');
  assert.equal(getCountryDialCode('Japan'), '+81');
  assert.equal(getCountryDialCode('Singapore'), '+65');
  assert.equal(getCountryDialCode('United Kingdom'), '+44');
  assert.equal(getCountryDialCode('Unknownland'), null);
});

test('formatPhoneWithCountry attaches selected country dial code and replaces old prefix', () => {
  assert.equal(formatPhoneWithCountry('917 555 0192', 'Philippines'), '+63 917 555 0192');
  assert.equal(formatPhoneWithCountry('+63 917 555 0192', 'Philippines'), '+63 917 555 0192');
  assert.equal(formatPhoneWithCountry('+1 917 555 0192', 'Philippines'), '+63 917 555 0192');
  assert.equal(formatPhoneWithCountry('+63 917 555 0192', 'United States'), '+1 917 555 0192');
  assert.equal(formatPhoneWithCountry('', 'Philippines'), '');
});

test('splitPhoneByCountry extracts dial code and local digits cleanly', () => {
  assert.deepEqual(splitPhoneByCountry('+63 917 555 0192', 'Philippines'), {
    dialCode: '+63',
    localNumber: '917 555 0192',
  });
  assert.deepEqual(splitPhoneByCountry('9175550192', 'Philippines'), {
    dialCode: '+63',
    localNumber: '9175550192',
  });
});

test('validatePhoneForCountry checks presence, digit length, and country dial code', () => {
  assert.equal(validatePhoneForCountry('+63 917 555 0192', 'Philippines', true), null);
  assert.equal(validatePhoneForCountry('917 555 0192', 'Philippines', true), null);
  assert.notEqual(validatePhoneForCountry('', 'Philippines', true), null);
  assert.equal(validatePhoneForCountry('', 'Philippines', false), null);
  assert.notEqual(validatePhoneForCountry('123', 'Philippines', true), null);
});

test('normalizePhoneKey canonicalizes phone formatting variants for uniqueness checks', () => {
  assert.equal(normalizePhoneKey('+63 917 555 0192', 'Philippines'), '639175550192');
  assert.equal(normalizePhoneKey('917-555-0192', 'Philippines'), '639175550192');
  assert.equal(normalizePhoneKey('+63 (917) 555-0192'), '639175550192');
  assert.equal(normalizePhoneKey('123'), '');
});
