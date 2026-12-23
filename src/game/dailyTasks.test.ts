import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDailyTasksForDate,
  claimDailyTaskReward,
  createEmptyDailySnapshot,
  evaluateDailyTasks,
  getTimeUntilUtcMidnight,
  normalizeDailySnapshot,
  recordDailyAnswer,
  recordDailyLab,
  recordDailySession,
} from './dailyTasks.ts';

test('buildDailyTasksForDate returns 4 deterministic tasks and rotates focus topic daily', () => {
  const day1 = buildDailyTasksForDate('2026-12-22');
  const day2 = buildDailyTasksForDate('2026-12-23');
  const day1Repeat = buildDailyTasksForDate('2026-12-22');

  assert.equal(day1.length, 4);
  assert.deepEqual(day1, day1Repeat);
  assert.notEqual(day1[2].focusTopic, day2[2].focusTopic);
  assert.notEqual(day1[3].kind, day2[3].kind);
  for (const t of [...day1, ...day2]) {
    assert.ok(t.xpReward > 0 && t.xpReward <= 150);
    assert.ok(t.target >= 1);
  }
});

test('daily task progress increments, evaluates completion, and resets on UTC rollover', () => {
  const dateA = '2026-12-22';
  const dateB = '2026-12-23';
  const focusTopic = buildDailyTasksForDate(dateA)[2].focusTopic!;

  let snap = createEmptyDailySnapshot(dateA);
  for (let i = 0; i < 5; i++) {
    snap = recordDailyAnswer(snap, { topic: focusTopic, isCorrect: i < 3 }, dateA);
  }
  snap = recordDailyLab(snap, dateA);
  snap = recordDailySession(snap, dateA);

  const tasksA = evaluateDailyTasks(snap, dateA);
  assert.equal(tasksA.filter((t) => t.completed).length, 4);
  assert.equal(tasksA[0].progressPercent, 100);

  // Rolling over to next UTC day resets progress cleanly
  const rolled = normalizeDailySnapshot(snap, dateB);
  assert.equal(rolled.answered, 0);
  assert.equal(rolled.claimedIds.length, 0);
  const tasksB = evaluateDailyTasks(rolled, dateB);
  assert.equal(tasksB.filter((t) => t.completed).length, 0);
});

test('claimDailyTaskReward prevents double claiming and blocks incomplete claims', () => {
  const dateKey = '2026-12-22';
  const tasks = buildDailyTasksForDate(dateKey);
  const warmupId = tasks[0].id;

  let snap = createEmptyDailySnapshot(dateKey);
  const premature = claimDailyTaskReward(snap, warmupId, dateKey);
  assert.equal(premature.xpAwarded, 0);
  assert.equal(premature.snapshot.claimedIds.length, 0);

  for (let i = 0; i < 5; i++) {
    snap = recordDailyAnswer(snap, { topic: 'programming', isCorrect: true }, dateKey);
  }

  const firstClaim = claimDailyTaskReward(snap, warmupId, dateKey);
  assert.equal(firstClaim.xpAwarded, tasks[0].xpReward);
  assert.equal(firstClaim.task?.claimed, true);
  assert.ok(firstClaim.snapshot.claimedIds.includes(warmupId));

  const replayClaim = claimDailyTaskReward(firstClaim.snapshot, warmupId, dateKey);
  assert.equal(replayClaim.xpAwarded, 0);
  assert.equal(replayClaim.snapshot.claimedIds.length, 1);
});

test('getTimeUntilUtcMidnight formats remaining hours and minutes cleanly', () => {
  const sample = new Date(Date.UTC(2026, 11, 22, 18, 30, 0));
  assert.equal(getTimeUntilUtcMidnight(sample), '5h 30m');
});
