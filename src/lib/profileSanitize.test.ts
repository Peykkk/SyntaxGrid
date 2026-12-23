import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialProfile } from '../game/engine';
import {
  buildLeaderboardPayload,
  buildUserProgressPayload,
  formatFirestoreSaveError,
  isDuplicateAccountFirestoreError,
  sanitizeLevelStats,
  sanitizeStringArray,
  sanitizeTopicStats,
} from './profileSanitize';

test('sanitizeTopicStats strips unexpected keys and clamps floats/correct > answered', () => {
  const raw = {
    programming: { answered: 5.9, correct: 12, xp: 340.7, extra: 'nope' } as unknown as {
      answered: number;
      correct: number;
      xp: number;
    },
    cybersecurity: { answered: -2, correct: 1, xp: Number.NaN },
  };
  const clean = sanitizeTopicStats(raw);
  assert.deepEqual(Object.keys(clean.programming).sort(), ['answered', 'correct', 'xp']);
  assert.deepEqual(clean.programming, { answered: 5, correct: 5, xp: 340 });
  assert.deepEqual(clean.cybersecurity, { answered: 0, correct: 0, xp: 0 });
  assert.deepEqual(clean.database, { answered: 0, correct: 0, xp: 0 });
  assert.deepEqual(clean.it, { answered: 0, correct: 0, xp: 0 });
});

test('sanitizeLevelStats strips unexpected keys and keeps all three tiers', () => {
  const clean = sanitizeLevelStats({
    beginner: { answered: 3, correct: 4, xp: 90, legacy: true } as unknown as {
      answered: number;
      correct: number;
      xp: number;
    },
  });
  assert.deepEqual(clean.beginner, { answered: 3, correct: 3, xp: 90 });
  assert.deepEqual(clean.intermediate, { answered: 0, correct: 0, xp: 0 });
  assert.deepEqual(clean.advanced, { answered: 0, correct: 0, xp: 0 });
});

test('sanitizeStringArray handles non-arrays, trims, and caps length', () => {
  assert.deepEqual(sanitizeStringArray(undefined, 10), []);
  assert.deepEqual(sanitizeStringArray(['  a  ', '', 123, 'b'.repeat(70), 'c'], 2), ['a', 'c']);
});

test('buildUserProgressPayload handles undefined optional fields safely', () => {
  const base = createInitialProfile({
    uid: 'user_123',
    email: 'student@example.edu',
    displayName: 'A',
  });
  const broken = {
    ...base,
    lastActiveDate: undefined as unknown as string,
    activityDates: undefined as unknown as string[],
    unlockedBadges: undefined as unknown as string[],
    questionsAnswered: 3,
    correctAnswers: 9,
    photoUrl: 'javascript:alert(1)',
  };
  const payload = buildUserProgressPayload(broken);
  assert.equal(payload.displayName, 'Student');
  assert.equal(payload.lastActiveDate, '');
  assert.deepEqual(payload.activityDates, []);
  assert.deepEqual(payload.unlockedBadges, []);
  assert.equal(payload.correctAnswers, 3);
  assert.equal(payload.photoUrl, '');
});

test('buildLeaderboardPayload keeps exact keys and clamps accuracy', () => {
  const base = createInitialProfile({
    uid: 'user_123',
    email: 'student@example.edu',
    displayName: 'Ralph',
  });
  const entry = buildLeaderboardPayload({
    ...base,
    questionsAnswered: 4,
    correctAnswers: 3,
    totalXp: 1200,
    level: 2,
    unlockedBadges: ['first-commit', 'bug-hunter'],
  });
  assert.equal(entry.accuracy, 75);
  assert.equal(entry.unlockedBadgeCount, 2);
  assert.equal(entry.displayName, 'Ralph');
});

test('formatFirestoreSaveError parses wrapped JSON error payloads', () => {
  const wrapped = new Error(JSON.stringify({ error: 'Missing or insufficient permissions.' }));
  assert.match(formatFirestoreSaveError(wrapped), /permissions/i);
  assert.equal(isDuplicateAccountFirestoreError(wrapped), true);

  const offline = new Error('Failed to get document because the client is offline.');
  assert.match(formatFirestoreSaveError(offline), /offline/i);
  assert.equal(isDuplicateAccountFirestoreError(offline), false);
});
