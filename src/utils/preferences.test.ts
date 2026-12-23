import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_PREFERENCES, sanitizePreferences } from './preferences.ts';

test('sanitizePreferences returns defaults on invalid input', () => {
  assert.deepEqual(sanitizePreferences(null), DEFAULT_PREFERENCES);
  assert.deepEqual(sanitizePreferences('bad'), DEFAULT_PREFERENCES);
  assert.deepEqual(sanitizePreferences([]), DEFAULT_PREFERENCES);
});

test('sanitizePreferences validates level and booleans strictly', () => {
  const result = sanitizePreferences({
    defaultLevel: 'advanced',
    showHintsByDefault: true,
    reduceMotion: true,
    compactLayout: 'yes',
  });
  assert.deepEqual(result, {
    defaultLevel: 'advanced',
    showHintsByDefault: true,
    reduceMotion: true,
    compactLayout: false,
  });

  const invalidLevel = sanitizePreferences({ defaultLevel: 'expert' });
  assert.equal(invalidLevel.defaultLevel, 'beginner');
});
