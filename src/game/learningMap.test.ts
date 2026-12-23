import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMasteredItemId,
  buildAllLearningMapNodes,
  buildMapPracticeSession,
  buildMixedLevelDeck,
  buildTopicUnitPath,
  getCategoryProgress,
  getCategoryProgressLabel,
  getChestItemId,
  getMapLevelUnlockInfo,
  getOverallLearningProgress,
  getTopicRoadmapByLevel,
  MAP_ADVANCED_UNLOCK_PERCENT,
  MAP_INTERMEDIATE_UNLOCK_PERCENT,
} from './learningMap';

test('buildAllLearningMapNodes maps every unique question and challenge with zero duplicates', () => {
  const nodes = buildAllLearningMapNodes();
  assert.ok(nodes.length >= 100, `Expected 100+ mapped items, got ${nodes.length}`);
  const ids = new Set(nodes.map((n) => n.id));
  assert.equal(ids.size, nodes.length);
  for (const topic of ['programming', 'cybersecurity', 'database', 'it'] as const) {
    const count = nodes.filter((n) => n.topic === topic).length;
    assert.ok(count >= 20, `Expected 20+ items in ${topic}, got ${count}`);
  }
});

test('category progress is computed from mastered map items rather than accuracy', () => {
  const nodes = buildAllLearningMapNodes();
  const progBeginner = nodes.filter((n) => n.topic === 'programming' && n.difficulty === 'beginner');
  const progTotal = nodes.filter((n) => n.topic === 'programming').length;

  const empty = getCategoryProgress('programming', []);
  assert.equal(empty.completed, 0);
  assert.equal(empty.percent, 0);
  assert.equal(empty.label, 'Not started');

  const partialIds = progBeginner.slice(0, 3).map((n) => n.id);
  const partial = getCategoryProgress('programming', partialIds);
  assert.equal(partial.completed, 3);
  assert.equal(partial.total, progTotal);
  assert.equal(partial.percent, Math.round((3 / progTotal) * 100));
  assert.equal(partial.byLevel.beginner.completed, 3);
});

test('level unlocks use 80% Beginner map progress and 85% Intermediate map progress', () => {
  const nodes = buildAllLearningMapNodes();
  const beginnerIds = nodes.filter((n) => n.difficulty === 'beginner').map((n) => n.id);
  const intermediateIds = nodes.filter((n) => n.difficulty === 'intermediate').map((n) => n.id);

  assert.equal(getMapLevelUnlockInfo('beginner', []).unlocked, true);
  assert.equal(getMapLevelUnlockInfo('intermediate', []).unlocked, false);

  const neededForInt = Math.ceil((beginnerIds.length * MAP_INTERMEDIATE_UNLOCK_PERCENT) / 100);
  const justShortInt = getMapLevelUnlockInfo('intermediate', beginnerIds.slice(0, neededForInt - 1));
  assert.equal(justShortInt.unlocked, false);

  const unlockedInt = getMapLevelUnlockInfo('intermediate', beginnerIds.slice(0, neededForInt));
  assert.equal(unlockedInt.unlocked, true);

  const neededForAdv = Math.ceil((intermediateIds.length * MAP_ADVANCED_UNLOCK_PERCENT) / 100);
  const justShortAdv = getMapLevelUnlockInfo('advanced', [
    ...beginnerIds,
    ...intermediateIds.slice(0, neededForAdv - 1),
  ]);
  assert.equal(justShortAdv.unlocked, false);

  const unlockedAdv = getMapLevelUnlockInfo('advanced', [
    ...beginnerIds,
    ...intermediateIds.slice(0, neededForAdv),
  ]);
  assert.equal(unlockedAdv.unlocked, true);
});

test('roadmap marks first unmastered unlocked node as next and locks gated tiers', () => {
  const roadmap = getTopicRoadmapByLevel('database', []);
  assert.equal(roadmap.beginner[0].status, 'next');
  assert.ok(roadmap.beginner.slice(1).every((n) => n.status === 'available'));
  assert.ok(roadmap.intermediate.every((n) => n.status === 'locked'));
  assert.ok(roadmap.advanced.every((n) => n.status === 'locked'));

  const firstId = roadmap.beginner[0].id;
  const afterOne = getTopicRoadmapByLevel('database', [firstId]);
  assert.equal(afterOne.beginner[0].status, 'mastered');
  assert.equal(afterOne.beginner[1].status, 'next');
});

test('buildMapPracticeSession prioritizes requested node and unmastered items', () => {
  const roadmap = getTopicRoadmapByLevel('cybersecurity', []);
  const mastered = [roadmap.beginner[0].id, roadmap.beginner[1].id];
  const target = roadmap.beginner[3].id;

  const session = buildMapPracticeSession({
    topic: 'cybersecurity',
    level: 'beginner',
    masteredItemIds: mastered,
    startNodeId: target,
    maxItems: 4,
  });

  assert.ok(session.length >= 1 && session.length <= 4);
  const firstCanonical =
    session[0].kind === 'interactive' ? session[0].challenge.id : session[0].question.id;
  assert.equal(firstCanonical, target);
});

test('addMasteredItemId deduplicates and overall progress aggregates all categories', () => {
  let ids = addMasteredItemId([], 'tf-prog-b1');
  ids = addMasteredItemId(ids, 'tf-prog-b1');
  ids = addMasteredItemId(ids, 'tf-cyber-b1');
  assert.deepEqual(ids, ['tf-prog-b1', 'tf-cyber-b1']);

  const overall = getOverallLearningProgress(ids);
  assert.equal(overall.completed, 2);
  assert.equal(overall.byCategory.programming.completed, 1);
  assert.equal(overall.byCategory.cybersecurity.completed, 1);
  assert.equal(overall.byCategory.database.completed, 0);
  assert.equal(overall.byCategory.it.completed, 0);
  assert.equal(getCategoryProgressLabel(0), 'Not started');
  assert.equal(getCategoryProgressLabel(100), 'Completed');
});

test('buildMixedLevelDeck combines all 6 quiz types with 15-20 unique items per level', () => {
  for (const topic of ['programming', 'cybersecurity', 'database', 'it'] as const) {
    const deck = buildMixedLevelDeck({
      topic,
      targetDifficulty: 'beginner',
      targetCount: 16,
    });
    assert.equal(deck.length, 16, `Expected 16 items for ${topic}`);
    const uniqueIds = new Set(deck.map((it) => (it.kind === 'interactive' ? it.challenge.id : it.question.id)));
    assert.equal(uniqueIds.size, 16, `Expected zero duplicate items in ${topic} deck`);
    const kinds = new Set(deck.map((it) => it.kind));
    for (const required of ['mcq', 'true-false', 'fill-blank', 'enumeration', 'categorize', 'interactive'] as const) {
      assert.ok(kinds.has(required), `Expected ${required} in ${topic} mixed deck`);
    }
  }
});

test('buildTopicUnitPath returns 6 winding nodes with chest milestone and trophy finale', () => {
  const path = buildTopicUnitPath('programming', []);
  assert.equal(path.length, 6);
  assert.equal(path[0].iconKind, 'star');
  assert.equal(path[0].status, 'next');
  assert.equal(path[0].questionCount, 16);
  assert.equal(path[3].nodeKind, 'chest');
  assert.equal(path[5].iconKind, 'trophy');
  assert.equal(path[5].questionCount, 20);

  const afterChest = buildTopicUnitPath('programming', [getChestItemId('programming')]);
  assert.equal(afterChest[3].chestClaimed, true);
  assert.equal(afterChest[3].status, 'mastered');
});
