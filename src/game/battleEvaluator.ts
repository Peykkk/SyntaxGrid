import type { BattleChallenge } from '../data/battleChallenges';
import { compareSqlResults, executeLabSql } from '../game/sqlEvaluator';

export interface EvaluationTestResult {
  label: string;
  passed: boolean;
  detail: string;
}

export interface BattleEvaluationResult {
  passed: boolean;
  passedCount: number;
  totalCount: number;
  ratio: number;
  tests: EvaluationTestResult[];
  feedback: string;
  sqlPreview?: {
    ok: boolean;
    columns: string[];
    rows: Record<string, string | number>[];
    error?: string;
  };
}

export interface BattleSubmissionPayload {
  code?: string;
  sql?: string;
  decisions?: Record<string, 'allow' | 'block'>;
}

function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}

/**
 * Deterministic, zero-eval grader for Coding, SQL, Firewall Triage, and Security Patch battles.
 * Runs identically on server (authoritative) and client (instant feedback preview).
 */
export function evaluateBattleSubmission(
  challenge: BattleChallenge,
  payload: BattleSubmissionPayload
): BattleEvaluationResult {
  if (challenge.kind === 'sql-race' && challenge.expectedSql) {
    const rawSql = typeof payload.sql === 'string' ? payload.sql : '';
    const actual = executeLabSql(rawSql);
    const expected = executeLabSql(challenge.expectedSql);
    if (!actual.ok) {
      return {
        passed: false,
        passedCount: 0,
        totalCount: 2,
        ratio: 0,
        tests: [
          { label: 'Valid SELECT syntax', passed: false, detail: actual.error || 'Syntax error.' },
          { label: 'Matches target result table', passed: false, detail: 'Fix SQL syntax first.' },
        ],
        feedback: actual.error || 'Query failed to execute.',
        sqlPreview: { ok: false, columns: [], rows: [], error: actual.error },
      };
    }

    const matches = compareSqlResults(actual, expected);
    const rowCountMatch = actual.rows.length === expected.rows.length;
    const tests: EvaluationTestResult[] = [
      {
        label: 'Valid SELECT syntax',
        passed: true,
        detail: `Returned ${actual.rows.length} rows.`,
      },
      {
        label: 'Matches target result table',
        passed: matches,
        detail: matches
          ? 'Exact column, filter, and sort order match.'
          : rowCountMatch
            ? 'Row count matches; check columns or ORDER BY direction.'
            : `Expected ${expected.rows.length} rows, got ${actual.rows.length}.`,
      },
    ];
    const passedCount = tests.filter((t) => t.passed).length;
    return {
      passed: matches,
      passedCount,
      totalCount: tests.length,
      ratio: passedCount / tests.length,
      tests,
      feedback: matches
        ? 'All SQL assertions passed!'
        : 'Query ran cleanly, check the column list, WHERE filter, or ORDER BY clause.',
      sqlPreview: { ok: true, columns: actual.columns, rows: actual.rows },
    };
  }

  if (challenge.kind === 'cyber-triage' && challenge.packets) {
    const decisions = payload.decisions && typeof payload.decisions === 'object' ? payload.decisions : {};
    const tests: EvaluationTestResult[] = challenge.packets.map((pkt) => {
      const chosen = decisions[pkt.id];
      const ok = chosen === pkt.correctAction;
      return {
        label: `${pkt.method} ${pkt.endpoint}`,
        passed: ok,
        detail: ok
          ? `Correctly set ${pkt.correctAction.toUpperCase()} (${pkt.threatLabel}).`
          : chosen
            ? `Expected ${pkt.correctAction.toUpperCase()} for ${pkt.threatLabel}.`
            : `No rule set yet (expected Allow or Block).`,
      };
    });
    const passedCount = tests.filter((t) => t.passed).length;
    const totalCount = tests.length;
    const passed = passedCount === totalCount;
    return {
      passed,
      passedCount,
      totalCount,
      ratio: totalCount > 0 ? passedCount / totalCount : 0,
      tests,
      feedback: passed
        ? 'All firewall packet rules accurate!'
        : `${passedCount}/${totalCount} packets classified accurately.`,
    };
  }

  // code-fix or cyber-patch
  const rawCode = typeof payload.code === 'string' ? payload.code : '';
  const cleaned = stripComments(rawCode);
  const specs = challenge.testCases ?? [];

  if (!cleaned.trim()) {
    return {
      passed: false,
      passedCount: 0,
      totalCount: specs.length || 1,
      ratio: 0,
      tests: specs.map((s) => ({ label: s.label, passed: false, detail: 'Code editor is empty.' })),
      feedback: 'Write or patch the code before running tests.',
    };
  }

  const tests: EvaluationTestResult[] = specs.map((tc) => {
    const anyOk =
      !tc.regexAny || tc.regexAny.length === 0
        ? true
        : tc.regexAny.some((pat) => new RegExp(pat, 'im').test(cleaned));
    const forbidHit =
      !tc.forbidRegex || tc.forbidRegex.length === 0
        ? false
        : tc.forbidRegex.some((pat) => new RegExp(pat, 'im').test(cleaned));
    const ok = anyOk && !forbidHit;
    return {
      label: tc.label,
      passed: ok,
      detail: ok ? 'Passed.' : tc.detail,
    };
  });

  const passedCount = tests.filter((t) => t.passed).length;
  const totalCount = tests.length || 1;
  const passed = passedCount === totalCount;

  return {
    passed,
    passedCount,
    totalCount,
    ratio: passedCount / totalCount,
    tests,
    feedback: passed
      ? challenge.kind === 'cyber-patch'
        ? 'Vulnerability patched — all security checks passed!'
        : 'All coding tests passed!'
      : `${passedCount}/${totalCount} checks passed. Review the failing assertion below.`,
  };
}
