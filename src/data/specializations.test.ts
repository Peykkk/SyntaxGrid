import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSpecializationSession,
  DATABASE_TRACKS,
  getTracksByTopic,
  PROGRAMMING_TRACKS,
} from './specializations.ts';

test('programming and database catalogs cover requested languages and engines', () => {
  const progIds = PROGRAMMING_TRACKS.map((t) => t.id);
  for (const id of ['python', 'java', 'csharp', 'javascript', 'typescript', 'cpp', 'go', 'rust', 'php']) {
    assert.ok(progIds.includes(id), `Expected programming track ${id}`);
  }
  const dbIds = DATABASE_TRACKS.map((t) => t.id);
  for (const id of ['mysql', 'postgresql', 'mongodb', 'nosql', 'sqlite', 'redis', 'sqlserver', 'oracle']) {
    assert.ok(dbIds.includes(id), `Expected database track ${id}`);
  }
  assert.equal(getTracksByTopic('programming').length, PROGRAMMING_TRACKS.length);
  assert.equal(getTracksByTopic('database').length, DATABASE_TRACKS.length);
});

test('buildSpecializationSession returns prioritized items tagged with chosen language or DB', () => {
  const pySession = buildSpecializationSession('python', 'beginner', 6);
  assert.equal(pySession.length, 6);
  assert.equal(pySession[0].topic, 'programming');
  assert.notEqual(pySession[0].kind, 'interactive');
  if (pySession[0].kind !== 'interactive') {
    assert.ok(pySession[0].question.prompt.includes('[Python]'));
  }
  assert.equal(pySession[0].difficulty, 'beginner');

  const pgSession = buildSpecializationSession('postgresql', 'advanced', 5);
  assert.equal(pgSession.length, 5);
  assert.equal(pgSession[0].topic, 'database');
  assert.notEqual(pgSession[0].kind, 'interactive');
  if (pgSession[0].kind !== 'interactive') {
    assert.ok(pgSession[0].question.prompt.includes('[PostgreSQL]'));
  }
  assert.equal(pgSession[0].difficulty, 'advanced');
});
