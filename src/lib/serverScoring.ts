import crypto from 'node:crypto';
import { BATTLE_CHALLENGES, type BattleChallenge } from '../data/battleChallenges';
import {
  CATEGORIZE_QUESTIONS,
  ENUMERATION_QUESTIONS,
  FILL_BLANK_QUESTIONS,
  TRUE_FALSE_QUESTIONS,
} from '../data/expandedQuizBank';
import { CORE_QUESTIONS } from '../data/multiplayerBank';
import type {
  CategorizeQuestion,
  Difficulty,
  EnumerationQuestion,
  FillBlankQuestion,
  QuizQuestion,
  TopicId,
  TrueFalseQuestion,
} from '../data/types';
import {
  evaluateCategorizeAnswer,
  evaluateEnumerationAnswer,
  evaluateFillBlankAnswer,
} from '../game/adaptiveLearning';
import { evaluateBattleSubmission, type BattleEvaluationResult, type BattleSubmissionPayload } from '../game/battleEvaluator';
import { calculateAnswerXp } from '../game/engine';
import { calculateInteractiveQuizXp } from '../game/quizSession';

export const MAX_SCORING_SESSIONS = 1000;
export const SCORING_SESSION_TTL_MS = 60 * 60 * 1000;
export const MAX_SESSION_ITEMS = 30;
const MAX_DECISION_KEYS = 20;

type CatalogEntry =
  | { id: string; kind: 'mcq'; topic: TopicId; difficulty: Difficulty; data: QuizQuestion }
  | { id: string; kind: 'true-false'; topic: TopicId; difficulty: Difficulty; data: TrueFalseQuestion }
  | { id: string; kind: 'fill-blank'; topic: TopicId; difficulty: Difficulty; data: FillBlankQuestion }
  | { id: string; kind: 'enumeration'; topic: TopicId; difficulty: Difficulty; data: EnumerationQuestion }
  | { id: string; kind: 'categorize'; topic: TopicId; difficulty: Difficulty; data: CategorizeQuestion }
  | { id: string; kind: 'interactive'; topic: TopicId; difficulty: Difficulty; data: BattleChallenge };

function buildServerCatalog(): Map<string, CatalogEntry> {
  const catalog = new Map<string, CatalogEntry>();
  for (const q of CORE_QUESTIONS) {
    catalog.set(q.id, { id: q.id, kind: 'mcq', topic: q.topic, difficulty: q.difficulty, data: q });
  }
  for (const q of TRUE_FALSE_QUESTIONS) {
    catalog.set(q.id, { id: q.id, kind: 'true-false', topic: q.topic, difficulty: q.difficulty, data: q });
  }
  for (const q of FILL_BLANK_QUESTIONS) {
    catalog.set(q.id, { id: q.id, kind: 'fill-blank', topic: q.topic, difficulty: q.difficulty, data: q });
  }
  for (const q of ENUMERATION_QUESTIONS) {
    catalog.set(q.id, { id: q.id, kind: 'enumeration', topic: q.topic, difficulty: q.difficulty, data: q });
  }
  for (const q of CATEGORIZE_QUESTIONS) {
    catalog.set(q.id, { id: q.id, kind: 'categorize', topic: q.topic, difficulty: q.difficulty, data: q });
  }
  for (const c of BATTLE_CHALLENGES) {
    catalog.set(c.id, { id: c.id, kind: 'interactive', topic: c.topic, difficulty: c.difficulty, data: c });
  }
  return catalog;
}

const SERVER_CATALOG = buildServerCatalog();

export interface ScoringSessionAnswerRecord {
  itemId: string;
  topic: TopicId;
  difficulty: Difficulty;
  isCorrect: boolean;
  partialRatio: number;
  xpAwarded: number;
  answeredAt: number;
}

export interface ScoringReceiptPayload {
  sessionId: string;
  uid: string;
  totalXp: number;
  correctCount: number;
  answeredCount: number;
  totalItems: number;
  masteredIds: string[];
  completedAt: number;
}

export interface SignedScoringReceipt {
  payload: ScoringReceiptPayload;
  signature: string;
}

export interface ServerAnswerResponse {
  ok: true;
  itemId: string;
  kind: CatalogEntry['kind'];
  isCorrect: boolean;
  partialRatio: number;
  xpAwarded: number;
  combo: number;
  explanation: string;
  acceptedAnswer?: string;
  missingItems?: string[];
  categorizeResults?: Record<string, boolean>;
  interactiveResult?: BattleEvaluationResult;
  sessionTotals: {
    answeredCount: number;
    correctCount: number;
    totalXp: number;
    combo: number;
    bestCombo: number;
  };
}

interface InternalScoringSession {
  sessionId: string;
  uid: string;
  itemIds: Set<string>;
  answers: Map<string, ScoringSessionAnswerRecord>;
  combo: number;
  bestCombo: number;
  totalXp: number;
  correctCount: number;
  masteredIds: string[];
  startedAt: number;
  completed: boolean;
}

function sanitizeInteractivePayload(raw: unknown): BattleSubmissionPayload {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const out: BattleSubmissionPayload = {};
  if (typeof obj.code === 'string') out.code = obj.code.slice(0, 4000);
  if (typeof obj.sql === 'string') out.sql = obj.sql.slice(0, 1500);
  if (obj.decisions && typeof obj.decisions === 'object' && !Array.isArray(obj.decisions)) {
    const cleanDecisions: Record<string, 'allow' | 'block'> = Object.create(null) as Record<string, 'allow' | 'block'>;
    let count = 0;
    for (const [k, v] of Object.entries(obj.decisions as Record<string, unknown>)) {
      if (count >= MAX_DECISION_KEYS) break;
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (k.length <= 32 && (v === 'allow' || v === 'block')) {
        cleanDecisions[k] = v;
        count += 1;
      }
    }
    out.decisions = cleanDecisions;
  }
  return out;
}

export function signReceiptPayload(payload: ScoringReceiptPayload, secret: string): string {
  const canonical = JSON.stringify({
    sessionId: payload.sessionId,
    uid: payload.uid,
    totalXp: payload.totalXp,
    correctCount: payload.correctCount,
    answeredCount: payload.answeredCount,
    totalItems: payload.totalItems,
    masteredIds: [...payload.masteredIds].sort(),
    completedAt: payload.completedAt,
  });
  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

export function verifyScoringReceipt(receipt: SignedScoringReceipt, secret: string): boolean {
  if (!receipt || !receipt.payload || typeof receipt.signature !== 'string') return false;
  if (!/^[a-f0-9]{64}$/.test(receipt.signature)) return false;
  const expected = signReceiptPayload(receipt.payload, secret);
  const actualBuf = Buffer.from(receipt.signature, 'hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function isKnownServerItemId(itemId: string): boolean {
  return SERVER_CATALOG.has(itemId);
}

export function createScoringStore(secret: string) {
  const sessions = new Map<string, InternalScoringSession>();

  function pruneExpired(now: number): void {
    const cutoff = now - SCORING_SESSION_TTL_MS;
    for (const [id, session] of sessions.entries()) {
      if (session.startedAt < cutoff) {
        sessions.delete(id);
      }
    }
    while (sessions.size >= MAX_SCORING_SESSIONS) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey === undefined) break;
      sessions.delete(oldestKey);
    }
  }

  function startSession(params: {
    uid: string;
    itemIds: unknown;
    nowMs?: number;
  }):
    | { ok: true; sessionId: string; acceptedItemIds: string[]; ignoredItemIds: string[] }
    | { ok: false; status: 400; message: string } {
    const now = params.nowMs ?? Date.now();
    pruneExpired(now);

    if (!Array.isArray(params.itemIds)) {
      return { ok: false, status: 400, message: 'Provide an array of question IDs to start scoring.' };
    }

    const accepted: string[] = [];
    const ignored: string[] = [];
    const seen = new Set<string>();

    for (const raw of params.itemIds) {
      if (accepted.length >= MAX_SESSION_ITEMS) break;
      if (typeof raw !== 'string') continue;
      const id = raw.trim();
      if (!id || id.length > 64 || seen.has(id)) continue;
      seen.add(id);
      if (SERVER_CATALOG.has(id)) {
        accepted.push(id);
      } else {
        ignored.push(id);
      }
    }

    if (accepted.length === 0) {
      return { ok: false, status: 400, message: 'No verifiable curriculum items found in session.' };
    }

    const sessionId = crypto.randomBytes(18).toString('base64url');
    sessions.set(sessionId, {
      sessionId,
      uid: params.uid,
      itemIds: new Set(accepted),
      answers: new Map(),
      combo: 0,
      bestCombo: 0,
      totalXp: 0,
      correctCount: 0,
      masteredIds: [],
      startedAt: now,
      completed: false,
    });

    return { ok: true, sessionId, acceptedItemIds: accepted, ignoredItemIds: ignored };
  }

  function submitAnswer(params: {
    sessionId: string;
    uid: string;
    itemId: string;
    response: unknown;
    nowMs?: number;
  }): ServerAnswerResponse | { ok: false; status: 400 | 403 | 404 | 409; message: string } {
    const now = params.nowMs ?? Date.now();
    const session = sessions.get(params.sessionId);
    if (!session || now - session.startedAt > SCORING_SESSION_TTL_MS) {
      return { ok: false, status: 404, message: 'Scoring session expired or not found.' };
    }
    if (session.uid !== params.uid) {
      return { ok: false, status: 403, message: 'You do not own this scoring session.' };
    }
    if (session.completed) {
      return { ok: false, status: 409, message: 'Scoring session is already completed.' };
    }
    const cleanId = params.itemId.trim();
    if (!session.itemIds.has(cleanId)) {
      return { ok: false, status: 400, message: 'Question is not part of this scoring session.' };
    }
    if (session.answers.has(cleanId)) {
      return { ok: false, status: 409, message: 'This question has already been graded.' };
    }

    const entry = SERVER_CATALOG.get(cleanId);
    if (!entry) {
      return { ok: false, status: 404, message: 'Curriculum item not found on server.' };
    }

    const payload = (params.response && typeof params.response === 'object' && !Array.isArray(params.response)
      ? params.response
      : {}) as Record<string, unknown>;

    let isCorrect = false;
    let partialRatio = 0;
    let xpAwarded = 0;
    let acceptedAnswer: string | undefined;
    let missingItems: string[] | undefined;
    let categorizeResults: Record<string, boolean> | undefined;
    let interactiveResult: BattleEvaluationResult | undefined;

    if (entry.kind === 'mcq') {
      const idx = typeof payload.optionIndex === 'number' && Number.isInteger(payload.optionIndex)
        ? payload.optionIndex
        : -1;
      isCorrect = idx === entry.data.correctIndex;
      partialRatio = isCorrect ? 1 : 0;
      xpAwarded = calculateAnswerXp({
        isCorrect,
        difficulty: entry.difficulty,
        comboCount: Math.max(1, isCorrect ? session.combo + 1 : 0),
        remainingTimeRatio: 0,
      });
    } else if (entry.kind === 'true-false') {
      if (typeof payload.choice !== 'boolean') {
        return { ok: false, status: 400, message: 'Invalid true/false selection.' };
      }
      isCorrect = payload.choice === entry.data.correctAnswer;
      partialRatio = isCorrect ? 1 : 0;
      xpAwarded = calculateAnswerXp({
        isCorrect,
        difficulty: entry.difficulty,
        comboCount: Math.max(1, isCorrect ? session.combo + 1 : 0),
        remainingTimeRatio: 0,
      });
    } else if (entry.kind === 'fill-blank') {
      const text = typeof payload.text === 'string' ? payload.text.slice(0, 200) : '';
      isCorrect = evaluateFillBlankAnswer(entry.data, text);
      partialRatio = isCorrect ? 1 : 0;
      acceptedAnswer = isCorrect ? undefined : entry.data.acceptedAnswers[0];
      xpAwarded = calculateAnswerXp({
        isCorrect,
        difficulty: entry.difficulty,
        comboCount: Math.max(1, isCorrect ? session.combo + 1 : 0),
        remainingTimeRatio: 0,
      });
    } else if (entry.kind === 'enumeration') {
      const rawEntries = Array.isArray(payload.entries)
        ? payload.entries.slice(0, 12).map((v) => (typeof v === 'string' ? v.slice(0, 120) : ''))
        : [];
      const evalRes = evaluateEnumerationAnswer(entry.data, rawEntries);
      isCorrect = evalRes.passed;
      partialRatio = evalRes.ratio;
      missingItems = evalRes.missingItems;
      xpAwarded = calculateInteractiveQuizXp({
        ratio: evalRes.ratio,
        passed: evalRes.passed,
        difficulty: entry.difficulty,
        comboCount: Math.max(1, evalRes.passed ? session.combo + 1 : 0),
        remainingTimeRatio: 0,
      });
    } else if (entry.kind === 'categorize') {
      const cleanAssignments: Record<string, string> = Object.create(null) as Record<string, string>;
      if (payload.assignments && typeof payload.assignments === 'object' && !Array.isArray(payload.assignments)) {
        let count = 0;
        for (const [k, v] of Object.entries(payload.assignments as Record<string, unknown>)) {
          if (count >= 20) break;
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
          if (typeof v === 'string' && k.length <= 32 && v.length <= 80) {
            cleanAssignments[k] = v;
            count += 1;
          }
        }
      }
      const evalRes = evaluateCategorizeAnswer(entry.data, cleanAssignments);
      isCorrect = evalRes.passed;
      partialRatio = evalRes.ratio;
      categorizeResults = evalRes.results;
      xpAwarded = calculateInteractiveQuizXp({
        ratio: evalRes.ratio,
        passed: evalRes.passed,
        difficulty: entry.difficulty,
        comboCount: Math.max(1, evalRes.passed ? session.combo + 1 : 0),
        remainingTimeRatio: 0,
      });
    } else {
      const submission = sanitizeInteractivePayload(payload.submission);
      interactiveResult = evaluateBattleSubmission(entry.data, submission);
      isCorrect = interactiveResult.passed;
      partialRatio = interactiveResult.ratio;
      xpAwarded = calculateInteractiveQuizXp({
        ratio: interactiveResult.ratio,
        passed: interactiveResult.passed,
        difficulty: entry.difficulty,
        comboCount: Math.max(1, interactiveResult.passed ? session.combo + 1 : 0),
        remainingTimeRatio: 0,
      });
    }

    session.combo = isCorrect ? session.combo + 1 : 0;
    session.bestCombo = Math.max(session.bestCombo, session.combo);
    session.totalXp += xpAwarded;
    if (isCorrect) {
      session.correctCount += 1;
      session.masteredIds.push(cleanId);
    }

    session.answers.set(cleanId, {
      itemId: cleanId,
      topic: entry.topic,
      difficulty: entry.difficulty,
      isCorrect,
      partialRatio,
      xpAwarded,
      answeredAt: now,
    });

    return {
      ok: true,
      itemId: cleanId,
      kind: entry.kind,
      isCorrect,
      partialRatio,
      xpAwarded,
      combo: session.combo,
      explanation: entry.data.explanation,
      acceptedAnswer,
      missingItems,
      categorizeResults,
      interactiveResult,
      sessionTotals: {
        answeredCount: session.answers.size,
        correctCount: session.correctCount,
        totalXp: session.totalXp,
        combo: session.combo,
        bestCombo: session.bestCombo,
      },
    };
  }

  function completeSession(params: {
    sessionId: string;
    uid: string;
    nowMs?: number;
  }):
    | { ok: true; receipt: SignedScoringReceipt }
    | { ok: false; status: 403 | 404; message: string } {
    const now = params.nowMs ?? Date.now();
    const session = sessions.get(params.sessionId);
    if (!session || now - session.startedAt > SCORING_SESSION_TTL_MS) {
      return { ok: false, status: 404, message: 'Scoring session expired or not found.' };
    }
    if (session.uid !== params.uid) {
      return { ok: false, status: 403, message: 'You do not own this scoring session.' };
    }
    session.completed = true;
    const receiptPayload: ScoringReceiptPayload = {
      sessionId: session.sessionId,
      uid: session.uid,
      totalXp: session.totalXp,
      correctCount: session.correctCount,
      answeredCount: session.answers.size,
      totalItems: session.itemIds.size,
      masteredIds: [...session.masteredIds],
      completedAt: now,
    };
    const signature = signReceiptPayload(receiptPayload, secret);
    return {
      ok: true,
      receipt: {
        payload: receiptPayload,
        signature,
      },
    };
  }

  return {
    startSession,
    submitAnswer,
    completeSession,
    getSessionCount: () => sessions.size,
  };
}
