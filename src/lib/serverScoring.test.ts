import assert from 'node:assert/strict';
import test from 'node:test';
import { createScoringStore, verifyScoringReceipt } from './serverScoring';

const TEST_SECRET = 'unit-test-ephemeral-signing-secret-do-not-use-in-prod';

test('server scoring grades all 6 quiz types accurately and issues valid HMAC receipt', () => {
  const store = createScoringStore(TEST_SECRET);
  const start = store.startSession({
    uid: 'user-alice',
    itemIds: ['prog-1', 'tf-prog-b1', 'fb-prog-b1', 'en-cyber-b1', 'cat-db-b1', 'bc-prog-1', 'unknown-custom-id'],
  });
  assert.equal(start.ok, true);
  if (!start.ok) return;
  assert.equal(start.acceptedItemIds.length, 6);
  assert.deepEqual(start.ignoredItemIds, ['unknown-custom-id']);

  const mcq = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'prog-1',
    response: { optionIndex: 1 },
  });
  assert.equal(mcq.ok, true);
  if (mcq.ok) assert.equal(mcq.isCorrect, true);

  const tf = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'tf-prog-b1',
    response: { choice: true },
  });
  assert.equal(tf.ok, true);
  if (tf.ok) {
    assert.equal(tf.isCorrect, true);
    assert.equal(tf.combo, 2);
  }

  const fb = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'fb-prog-b1',
    response: { text: 'let' },
  });
  assert.equal(fb.ok, true);
  if (fb.ok) assert.equal(fb.isCorrect, true);

  const en = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'en-cyber-b1',
    response: { entries: ['availability', 'confidentiality', 'integrity'] },
  });
  assert.equal(en.ok, true);
  if (en.ok) assert.equal(en.isCorrect, true);

  const cat = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'cat-db-b1',
    response: { assignments: { d1: 'DDL', d2: 'DML', d3: 'DDL', d4: 'DML' } },
  });
  assert.equal(cat.ok, true);
  if (cat.ok) assert.equal(cat.isCorrect, true);

  const lab = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'bc-prog-1',
    response: {
      submission: {
        code: 'function sumScores(arr) { let total = 0; for (let i = 0; i < arr.length; i++) { total += arr[i]; } return total; }',
      },
    },
  });
  assert.equal(lab.ok, true);
  if (lab.ok) assert.equal(lab.isCorrect, true);

  const done = store.completeSession({ sessionId: start.sessionId, uid: 'user-alice' });
  assert.equal(done.ok, true);
  if (!done.ok) return;
  assert.equal(done.receipt.payload.correctCount, 6);
  assert.equal(done.receipt.payload.answeredCount, 6);
  assert.ok(done.receipt.payload.totalXp > 0);
  assert.equal(verifyScoringReceipt(done.receipt, TEST_SECRET), true);

  // Tampering with XP invalidates signature
  const tampered = {
    ...done.receipt,
    payload: { ...done.receipt.payload, totalXp: done.receipt.payload.totalXp + 9999 },
  };
  assert.equal(verifyScoringReceipt(tampered, TEST_SECRET), false);
});

test('server scoring blocks cross-user access, replay grading, and post-complete answers', () => {
  const store = createScoringStore(TEST_SECRET);
  const start = store.startSession({ uid: 'user-alice', itemIds: ['prog-1', 'tf-prog-b1'] });
  assert.equal(start.ok, true);
  if (!start.ok) return;

  const wrongUser = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-mallory',
    itemId: 'prog-1',
    response: { optionIndex: 1 },
  });
  assert.equal(wrongUser.ok, false);
  if (!wrongUser.ok) assert.equal(wrongUser.status, 403);

  const first = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'prog-1',
    response: { optionIndex: 0 },
  });
  assert.equal(first.ok, true);
  if (first.ok) assert.equal(first.isCorrect, false);

  const replay = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'prog-1',
    response: { optionIndex: 1 },
  });
  assert.equal(replay.ok, false);
  if (!replay.ok) assert.equal(replay.status, 409);

  const completed = store.completeSession({ sessionId: start.sessionId, uid: 'user-alice' });
  assert.equal(completed.ok, true);

  const afterClose = store.submitAnswer({
    sessionId: start.sessionId,
    uid: 'user-alice',
    itemId: 'tf-prog-b1',
    response: { choice: true },
  });
  assert.equal(afterClose.ok, false);
  if (!afterClose.ok) assert.equal(afterClose.status, 409);
});
