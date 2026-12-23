import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeWeakSpots,
  createEmptyLevelStats,
  evaluateAdaptiveDifficulty,
  evaluateCategorizeAnswer,
  evaluateEnumerationAnswer,
  evaluateFillBlankAnswer,
  formatRemainingCooldown,
  getAltTabPenaltyMs,
  getLevelUnlockInfo,
  isLevelUnlocked,
  recordBadgeTimestamps,
} from './adaptiveLearning';
import { createEmptyTopicStats } from './engine';

test('level unlock requires 80% in beginner for intermediate and 85% in intermediate for advanced', () => {
  const stats = createEmptyLevelStats();
  assert.equal(isLevelUnlocked('beginner', stats), true);
  assert.equal(isLevelUnlocked('intermediate', stats), false);
  assert.equal(isLevelUnlocked('advanced', stats), false);

  // 4/4 (100%) is still below minimum 5 answered
  stats.beginner = { answered: 4, correct: 4, xp: 200 };
  assert.equal(isLevelUnlocked('intermediate', stats), false);

  // 3/5 (60%) is below 80%
  stats.beginner = { answered: 5, correct: 3, xp: 200 };
  assert.equal(isLevelUnlocked('intermediate', stats), false);

  // 4/5 (80%) unlocks intermediate
  stats.beginner = { answered: 5, correct: 4, xp: 300 };
  assert.equal(isLevelUnlocked('intermediate', stats), true);
  assert.equal(isLevelUnlocked('advanced', stats), false);

  // 16/20 (80%) is below 85% so advanced stays locked
  stats.intermediate = { answered: 20, correct: 16, xp: 1200 };
  assert.equal(getLevelUnlockInfo('advanced', stats).unlocked, false);

  // 17/20 (85%) unlocks advanced
  stats.intermediate = { answered: 20, correct: 17, xp: 1300 };
  assert.equal(isLevelUnlocked('advanced', stats), true);
});

test('evaluateAdaptiveDifficulty steps down after 3 mistakes and recovers after 2 correct', () => {
  const down = evaluateAdaptiveDifficulty({
    currentDifficulty: 'advanced',
    baseDifficulty: 'advanced',
    consecutiveMistakes: 3,
    consecutiveCorrect: 0,
  });
  assert.deepEqual(down, { nextDifficulty: 'intermediate', reason: 'step-down' });

  const stayFloor = evaluateAdaptiveDifficulty({
    currentDifficulty: 'beginner',
    baseDifficulty: 'intermediate',
    consecutiveMistakes: 4,
    consecutiveCorrect: 0,
  });
  assert.deepEqual(stayFloor, { nextDifficulty: 'beginner', reason: 'stay' });

  const up = evaluateAdaptiveDifficulty({
    currentDifficulty: 'beginner',
    baseDifficulty: 'intermediate',
    consecutiveMistakes: 0,
    consecutiveCorrect: 2,
  });
  assert.deepEqual(up, { nextDifficulty: 'intermediate', reason: 'step-up' });
});

test('analyzeWeakSpots orders lowest accuracy topics with >= 2 attempts first', () => {
  const stats = createEmptyTopicStats();
  stats.programming = { answered: 6, correct: 5, xp: 300 };
  stats.database = { answered: 5, correct: 2, xp: 120 };
  stats.cybersecurity = { answered: 1, correct: 0, xp: 10 }; // ignored (<2 attempts)
  const report = analyzeWeakSpots(stats, 2);
  assert.equal(report.length, 2);
  assert.equal(report[0].topic, 'database');
  assert.equal(report[0].severity, 'critical');
  assert.equal(report[1].topic, 'programming');
});

test('getAltTabPenaltyMs warns on strikes 1-2 and escalates 3-5 minutes from strike 3+', () => {
  assert.equal(getAltTabPenaltyMs(1), 0);
  assert.equal(getAltTabPenaltyMs(2), 0);
  assert.equal(getAltTabPenaltyMs(3), 3 * 60 * 1000);
  assert.equal(getAltTabPenaltyMs(4), 4 * 60 * 1000);
  assert.equal(getAltTabPenaltyMs(7), 5 * 60 * 1000);
  assert.equal(formatRemainingCooldown(10000 + 65000, 10000), '1:05');
});

test('fill-blank, enumeration, and categorize evaluators grade accurately', () => {
  assert.equal(
    evaluateFillBlankAnswer({ acceptedAnswers: ['SELECT', 'select'] }, '  select; '),
    true
  );
  assert.equal(
    evaluateFillBlankAnswer({ acceptedAnswers: ['SELECT'] }, 'DELETE'),
    false
  );

  const enumRes = evaluateEnumerationAnswer(
    { requiredItems: ['Confidentiality', 'Integrity', 'Availability'] },
    ['availability', 'Confidentiality', 'Integrity']
  );
  assert.equal(enumRes.passed, true);
  assert.equal(enumRes.matchedCount, 3);

  const enumPartial = evaluateEnumerationAnswer(
    { requiredItems: ['GET', 'POST', 'PUT'] },
    ['GET', 'DELETE', 'PUT']
  );
  assert.equal(enumPartial.passed, false);
  assert.equal(enumPartial.matchedCount, 2);
  assert.deepEqual(enumPartial.missingItems, ['POST']);

  const catRes = evaluateCategorizeAnswer(
    {
      items: [
        { id: '1', label: 'TCP', category: 'Transport' },
        { id: '2', label: 'HTTP', category: 'Application' },
      ],
    },
    { '1': 'Transport', '2': 'Application' }
  );
  assert.equal(catRes.passed, true);
  assert.equal(catRes.correctCount, 2);
});

test('recordBadgeTimestamps preserves original earned dates', () => {
  const first = recordBadgeTimestamps({ 'first-commit': '2026-01-01T00:00:00.000Z' }, ['first-commit', 'bug-hunter'], '2026-02-01T00:00:00.000Z');
  assert.equal(first['first-commit'], '2026-01-01T00:00:00.000Z');
  assert.equal(first['bug-hunter'], '2026-02-01T00:00:00.000Z');
});
