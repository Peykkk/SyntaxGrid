import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreThreatSimulation, THREAT_PACKETS } from './cyberSim';

test('scoreThreatSimulation scores perfect defense accurately', () => {
  const decisions = Object.fromEntries(THREAT_PACKETS.map((p) => [p.id, p.correctAction]));
  const result = scoreThreatSimulation(THREAT_PACKETS, decisions);
  assert.equal(result.complete, true);
  assert.equal(result.correct, THREAT_PACKETS.length);
  assert.equal(result.integrityPercent, 100);
});

test('scoreThreatSimulation handles partial and wrong classifications', () => {
  const result = scoreThreatSimulation(THREAT_PACKETS, {
    'pkt-1': 'allow',
    'pkt-2': 'allow',
  });
  assert.equal(result.complete, false);
  assert.equal(result.correct, 1);
  assert.equal(result.total, THREAT_PACKETS.length);
});
