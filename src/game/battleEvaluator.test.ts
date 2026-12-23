import assert from 'node:assert/strict';
import test from 'node:test';
import { BATTLE_CHALLENGES } from '../data/battleChallenges';
import { evaluateBattleSubmission } from './battleEvaluator';

test('code-fix off-by-one loop rejects starter bug and passes fixed loop', () => {
  const ch = BATTLE_CHALLENGES.find((c) => c.id === 'bc-prog-1')!;
  const starterRes = evaluateBattleSubmission(ch, { code: ch.starterCode });
  assert.equal(starterRes.passed, false);

  const fixedCode = ch.starterCode!.replace('i <= arr.length', 'i < arr.length');
  const fixedRes = evaluateBattleSubmission(ch, { code: fixedCode });
  assert.equal(fixedRes.passed, true);
  assert.equal(fixedRes.ratio, 1);
});

test('cyber-patch SQLi rejects concatenated string and passes parameterized query', () => {
  const ch = BATTLE_CHALLENGES.find((c) => c.id === 'bc-sec-2')!;
  const starterRes = evaluateBattleSubmission(ch, { code: ch.starterCode });
  assert.equal(starterRes.passed, false);

  const fixed = `async function findUser(db, email: string) {
    const sql = "SELECT * FROM users WHERE email = ?";
    return db.query(sql, [email]);
  }`;
  const passRes = evaluateBattleSubmission(ch, { code: fixed });
  assert.equal(passRes.passed, true);
});

test('cyber-triage verifies all 3 packets accurately', () => {
  const ch = BATTLE_CHALLENGES.find((c) => c.id === 'bc-sec-1')!;
  const decisions = Object.fromEntries(ch.packets!.map((p) => [p.id, p.correctAction]));
  const res = evaluateBattleSubmission(ch, { decisions });
  assert.equal(res.passed, true);
  assert.equal(res.passedCount, 3);

  const wrong = evaluateBattleSubmission(ch, { decisions: { ...decisions, 'w1-p1': 'allow' } });
  assert.equal(wrong.passed, false);
  assert.equal(wrong.passedCount, 2);
});

test('sql-race grades real SQL queries against expected table output', () => {
  const ch = BATTLE_CHALLENGES.find((c) => c.id === 'bc-db-1')!;
  const fail = evaluateBattleSubmission(ch, { sql: 'SELECT name FROM students;' });
  assert.equal(fail.passed, false);

  const pass = evaluateBattleSubmission(ch, { sql: ch.expectedSql });
  assert.equal(pass.passed, true);
  assert.equal(pass.sqlPreview?.rows.length, 4);
});

test('IT Dockerfile challenge enforces pinned node tag and non-root USER', () => {
  const ch = BATTLE_CHALLENGES.find((c) => c.id === 'bc-it-1')!;
  const starterRes = evaluateBattleSubmission(ch, { code: ch.starterCode });
  assert.equal(starterRes.passed, false);

  const rootRes = evaluateBattleSubmission(ch, {
    code: `FROM node:20-alpine\nUSER root\nCMD ["node", "server.js"]`,
  });
  assert.equal(rootRes.passed, false);

  const passRes = evaluateBattleSubmission(ch, {
    code: `FROM node:20-alpine\nWORKDIR /app\nUSER node\nCMD ["node", "server.js"]`,
  });
  assert.equal(passRes.passed, true);
});

test('IT CI/CD secret challenge rejects hardcoded token and accepts secret reference', () => {
  const ch = BATTLE_CHALLENGES.find((c) => c.id === 'bc-it-2')!;
  assert.equal(evaluateBattleSubmission(ch, { code: ch.starterCode }).passed, false);

  const fixed = ch.starterCode!.replace('"sk-live-98412-prod"', '${{ secrets.DEPLOY_TOKEN }}');
  assert.equal(evaluateBattleSubmission(ch, { code: fixed }).passed, true);
});

test('balanced beginner and advanced challenges validate correctly', () => {
  const nullGuard = BATTLE_CHALLENGES.find((c) => c.id === 'bc-prog-5')!;
  assert.equal(evaluateBattleSubmission(nullGuard, { code: nullGuard.starterCode }).passed, false);
  assert.equal(
    evaluateBattleSubmission(nullGuard, { code: 'function formatHandle(raw){ return (raw ?? "").trim().toLowerCase(); }' }).passed,
    true
  );

  const xpb = BATTLE_CHALLENGES.find((c) => c.id === 'bc-sec-5')!;
  assert.equal(evaluateBattleSubmission(xpb, { code: xpb.starterCode }).passed, false);
  assert.equal(
    evaluateBattleSubmission(xpb, { code: `${xpb.starterCode}\napp.disable('x-powered-by');` }).passed,
    true
  );

  const sortBug = BATTLE_CHALLENGES.find((c) => c.id === 'bc-prog-6')!;
  assert.equal(evaluateBattleSubmission(sortBug, { code: sortBug.starterCode }).passed, false);
  assert.equal(
    evaluateBattleSubmission(sortBug, { code: 'function sortScores(scores){ return [...scores].sort((a, b) => a - b); }' }).passed,
    true
  );

  const hmac = BATTLE_CHALLENGES.find((c) => c.id === 'bc-sec-6')!;
  assert.equal(evaluateBattleSubmission(hmac, { code: hmac.starterCode }).passed, false);
  assert.equal(
    evaluateBattleSubmission(hmac, {
      code: 'function verifyWebhook(expectedHex, receivedHex){ return crypto.timingSafeEqual(Buffer.from(expectedHex), Buffer.from(receivedHex)); }',
    }).passed,
    true
  );

  const hsts = BATTLE_CHALLENGES.find((c) => c.id === 'bc-it-3')!;
  assert.equal(evaluateBattleSubmission(hsts, { code: hsts.starterCode }).passed, false);
  assert.equal(
    evaluateBattleSubmission(hsts, {
      code: `${hsts.starterCode}\nadd_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`,
    }).passed,
    true
  );
});
