import assert from 'node:assert/strict';
import test from 'node:test';
import { BATTLE_CHALLENGES } from '../data/battleChallenges';
import { CORE_QUESTIONS } from '../data/multiplayerBank';
import {
  buildQuizSession,
  calculateInteractiveQuizXp,
  getLabPoolByLevel,
  getQuestionDurationSec,
  pickRandomLabChallenge,
} from './quizSession';

test('mixed beginner quiz session contains diverse question types and interactive challenges', () => {
  const session = buildQuizSession(CORE_QUESTIONS, 'mixed', 8, 'beginner', () => 0.42);
  assert.equal(session.length, 8);
  assert.equal(session.every((i) => i.difficulty === 'beginner'), true);

  const kinds = new Set(session.map((i) => i.kind));
  assert.equal(kinds.has('mcq'), true);
  assert.equal(kinds.has('true-false'), true);
  assert.equal(kinds.has('fill-blank'), true);
  assert.equal(kinds.has('enumeration'), true);
  assert.equal(kinds.has('categorize'), true);
  assert.equal(kinds.has('interactive'), true);
});

test('mixed intermediate and advanced quiz sessions prioritize chosen level', () => {
  const inter = buildQuizSession(CORE_QUESTIONS, 'mixed', 8, 'intermediate', () => 0.3);
  assert.equal(inter.every((i) => i.difficulty === 'intermediate'), true);

  const adv = buildQuizSession(CORE_QUESTIONS, 'mixed', 8, 'advanced', () => 0.3);
  assert.equal(adv.every((i) => i.difficulty === 'advanced'), true);
});

test('topic-specific quiz sessions keep matching topic and include interactive tasks', () => {
  for (const topic of ['programming', 'cybersecurity', 'database', 'it'] as const) {
    const session = buildQuizSession(CORE_QUESTIONS, topic, 6, 'beginner', () => 0.25);
    assert.equal(session.length, 6);
    assert.equal(session.every((item) => item.topic === topic), true);
    assert.equal(session.some((item) => item.kind === 'interactive'), true);
  }
});

test('random lab pools are balanced across beginner, intermediate, and advanced', () => {
  assert.equal(getLabPoolByLevel('beginner', BATTLE_CHALLENGES).length, 6);
  assert.equal(getLabPoolByLevel('intermediate', BATTLE_CHALLENGES).length, 6);
  assert.equal(getLabPoolByLevel('advanced', BATTLE_CHALLENGES).length, 6);
});

test('pickRandomLabChallenge stays within requested level and avoids immediate repeat', () => {
  const first = pickRandomLabChallenge('beginner', undefined, () => 0.1);
  assert.equal(first.difficulty, 'beginner');

  const second = pickRandomLabChallenge('beginner', first.id, () => 0.1);
  assert.equal(second.difficulty, 'beginner');
  assert.notEqual(second.id, first.id);

  const adv = pickRandomLabChallenge('advanced', undefined, () => 0.7);
  assert.equal(adv.difficulty, 'advanced');
});

test('interactive XP rewards full pass with combo/speed bonus and grants partial credit', () => {
  const fullPass = calculateInteractiveQuizXp({
    ratio: 1,
    passed: true,
    difficulty: 'intermediate',
    comboCount: 2,
    remainingTimeRatio: 0.5,
  });
  const partial = calculateInteractiveQuizXp({
    ratio: 0.5,
    passed: false,
    difficulty: 'intermediate',
    comboCount: 0,
    remainingTimeRatio: 0.5,
  });
  assert.equal(fullPass > partial, true);
  assert.equal(partial >= 15, true);
});

test('question duration allocates longer time for interactive challenges than MCQs', () => {
  const session = buildQuizSession(CORE_QUESTIONS, 'mixed', 8, 'beginner', () => 0.5);
  const mcq = session.find((i) => i.kind === 'mcq')!;
  const interactive = session.find((i) => i.kind === 'interactive')!;
  assert.equal(getQuestionDurationSec(mcq), 25);
  assert.equal(getQuestionDurationSec(interactive) >= 40, true);
});
