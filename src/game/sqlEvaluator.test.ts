import assert from 'node:assert/strict';
import test from 'node:test';
import { compareSqlResults, executeLabSql, SQL_CHALLENGES } from './sqlEvaluator';

test('SQL evaluator filters and orders high-GPA students accurately', () => {
  const ch = SQL_CHALLENGES[0];
  const res = executeLabSql(ch.expectedSql);
  assert.equal(res.ok, true);
  assert.equal(res.rows.length, 4);
  assert.equal(res.rows[0].name, 'Priya Nair');
  assert.equal(res.rows[0].gpa, 3.95);
});

test('SQL evaluator computes GROUP BY and COUNT(*) AS total', () => {
  const ch = SQL_CHALLENGES[1];
  const res = executeLabSql(ch.expectedSql);
  assert.equal(res.ok, true);
  assert.equal(res.columns.includes('total'), true);
  assert.equal(res.rows[0].total, 2);
});

test('SQL evaluator supports INNER JOIN challenge matching', () => {
  const ch = SQL_CHALLENGES[2];
  const actual = executeLabSql(
    "SELECT name, grade FROM students INNER JOIN enrollments ON students.id = enrollments.student_id WHERE course_code = 'DB210' ORDER BY grade DESC;"
  );
  const expected = executeLabSql(ch.expectedSql);
  assert.equal(compareSqlResults(actual, expected), true);
  assert.equal(actual.rows.length, 3);
  assert.equal(actual.rows[0].name, 'Priya Nair');
});

test('SQL evaluator rejects non-SELECT and multi-statement queries', () => {
  const drop = executeLabSql('DROP TABLE students;');
  assert.equal(drop.ok, false);

  const multi = executeLabSql('SELECT * FROM students; SELECT * FROM enrollments;');
  assert.equal(multi.ok, false);
});
