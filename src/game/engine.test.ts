import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendActivityDate,
  calculateAccuracy,
  calculateAnswerXp,
  calculateLevelFromXp,
  calculateStreakUpdate,
  createEmptyTopicStats,
  evaluateUnlockedBadges,
} from './engine';

test('calculateAnswerXp scales by difficulty, speed, and combo cap', () => {
  const wrong = calculateAnswerXp({ isCorrect: false, difficulty: 'advanced', comboCount: 5, remainingTimeRatio: 1 });
  assert.equal(wrong, 10);

  const base = calculateAnswerXp({ isCorrect: true, difficulty: 'beginner', comboCount: 1, remainingTimeRatio: 0 });
  assert.equal(base, 45);

  const comboHigh = calculateAnswerXp({ isCorrect: true, difficulty: 'advanced', comboCount: 10, remainingTimeRatio: 1 });
  assert.equal(comboHigh, Math.round((90 + 25) * 2.0));
});

test('calculateStreakUpdate handles same day, consecutive day, and reset', () => {
  const sameDay = calculateStreakUpdate('2026-12-19', 4, 5, '2026-12-19');
  assert.equal(sameDay.streakDays, 4);
  assert.equal(sameDay.longestStreak, 5);

  const nextDay = calculateStreakUpdate('2026-12-18', 4, 4, '2026-12-19');
  assert.equal(nextDay.streakDays, 5);
  assert.equal(nextDay.longestStreak, 5);

  const broken = calculateStreakUpdate('2026-12-10', 7, 7, '2026-12-19');
  assert.equal(broken.streakDays, 1);
  assert.equal(broken.longestStreak, 7);
});

test('calculateLevelFromXp and accuracy compute cleanly with progressive XP caps', () => {
  const lvl1 = calculateLevelFromXp(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.currentLevelXp, 0);
  assert.equal(lvl1.nextLevelXp, 1000);
  assert.equal(lvl1.progressPercent, 0);

  const lvl2 = calculateLevelFromXp(1500);
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.currentLevelXp, 500);
  assert.equal(lvl2.nextLevelXp, 2000);
  assert.equal(lvl2.progressPercent, 25);

  const lvl3 = calculateLevelFromXp(3000);
  assert.equal(lvl3.level, 3);
  assert.equal(lvl3.currentLevelXp, 0);
  assert.equal(lvl3.nextLevelXp, 3000);

  assert.equal(calculateAccuracy(0, 0), 0);
  assert.equal(calculateAccuracy(3, 4), 75);
});

test('evaluateUnlockedBadges awards earned badges deterministically', () => {
  const stats = createEmptyTopicStats();
  stats.cybersecurity = { answered: 6, correct: 5, xp: 320 };
  const unlocked = evaluateUnlockedBadges({
    questionsAnswered: 6,
    streakDays: 3,
    longestStreak: 3,
    topicStats: stats,
    labsCompleted: 2,
    multiplayerWins: 1,
    totalXp: 3000,
    unlockedBadges: [],
  });
  assert.ok(unlocked.includes('first-commit'));
  assert.ok(unlocked.includes('streak-ignition'));
  assert.ok(unlocked.includes('firewall-guardian'));
  assert.ok(unlocked.includes('lab-operator'));
  assert.ok(unlocked.includes('arena-duelist'));
  assert.ok(unlocked.includes('fullstack-scholar'));
});

test('appendActivityDate deduplicates and preserves sorted order', () => {
  const res = appendActivityDate(['2026-12-18', '2026-12-17'], '2026-12-18');
  assert.deepEqual(res, ['2026-12-17', '2026-12-18']);
});
