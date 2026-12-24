import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractLinkedProviderAccounts,
  extractLinkedProviderIds,
  formatProviderLabel,
  isGmailAddress,
} from './authProviders.ts';

test('isGmailAddress matches gmail.com and googlemail.com case-insensitively', () => {
  assert.equal(isGmailAddress('student@gmail.com'), true);
  assert.equal(isGmailAddress('  Alex.Rivera@GMAIL.COM  '), true);
  assert.equal(isGmailAddress('user@googlemail.com'), true);
  assert.equal(isGmailAddress('student@university.edu'), false);
  assert.equal(isGmailAddress('student@gmail.com.evil.com'), false);
  assert.equal(isGmailAddress('@gmail.com'), false);
  assert.equal(isGmailAddress('bad email@gmail.com'), false);
  assert.equal(isGmailAddress(''), false);
});

test('extractLinkedProviderIds deduplicates, normalizes, and includes fallback providerId', () => {
  const ids = extractLinkedProviderIds(
    [
      { providerId: 'Google.com', email: 'a@gmail.com' },
      { providerId: 'password', email: 'a@gmail.com' },
      { providerId: 'google.com', email: 'a@gmail.com' },
    ],
    'github.com'
  );
  assert.deepEqual(ids, ['google.com', 'password', 'github.com']);
});

test('extractLinkedProviderAccounts maps each provider to its normalized email', () => {
  const map = extractLinkedProviderAccounts([
    { providerId: 'google.com', email: ' Student@Gmail.com ' },
    { providerId: 'github.com', email: 'dev@example.com' },
    { providerId: 'facebook.com', email: null },
  ]);
  assert.deepEqual(map, {
    'google.com': 'student@gmail.com',
    'github.com': 'dev@example.com',
  });
});

test('formatProviderLabel returns friendly provider names', () => {
  assert.equal(formatProviderLabel('google.com'), 'Google');
  assert.equal(formatProviderLabel('microsoft.com'), 'Microsoft');
  assert.equal(formatProviderLabel('github.com'), 'GitHub');
  assert.equal(formatProviderLabel('facebook.com'), 'Facebook');
  assert.equal(formatProviderLabel('password'), 'Email & Password');
});
