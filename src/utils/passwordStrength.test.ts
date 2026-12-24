import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePasswordStrength,
  validateSignupPasswordFormat,
} from './passwordStrength.ts';

test('evaluatePasswordStrength classifies weak, fair, good, and strong passwords', () => {
  assert.equal(evaluatePasswordStrength('').label, 'Weak');
  assert.equal(evaluatePasswordStrength('abc').label, 'Weak');
  assert.equal(evaluatePasswordStrength('password123').label, 'Weak');
  assert.equal(evaluatePasswordStrength('Hello123').label, 'Fair');
  assert.equal(evaluatePasswordStrength('Hello123!').label, 'Good');
  assert.equal(evaluatePasswordStrength('Cybr#Grid2026!').label, 'Strong');
  assert.equal(evaluatePasswordStrength('Cybr#Grid2026!').percent, 100);
});

test('validateSignupPasswordFormat requires length, case mix, number, symbol, and rejects common words', () => {
  assert.equal(validateSignupPasswordFormat('short'), 'Password must include at least 8 characters, an uppercase letter, a number, a special symbol (!@#$%...).');
  assert.ok(validateSignupPasswordFormat('Password123!') !== null);
  assert.ok(validateSignupPasswordFormat('aaaaAAA1!') !== null);
  assert.equal(validateSignupPasswordFormat('Grid!9482x'), null);
});
