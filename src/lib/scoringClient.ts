import type { BattleEvaluationResult, BattleSubmissionPayload } from '../game/battleEvaluator';
import { auth } from './firebase';

export interface ServerScoringSessionStart {
  sessionId: string;
  acceptedItemIds: string[];
  ignoredItemIds: string[];
}

export interface ServerScoringAnswerResult {
  itemId: string;
  isCorrect: boolean;
  partialRatio: number;
  xpAwarded: number;
  combo: number;
  explanation: string;
  acceptedAnswer?: string;
  missingItems?: string[];
  categorizeResults?: Record<string, boolean>;
  interactiveResult?: BattleEvaluationResult;
}

export interface ServerScoringCompleteResult {
  totalXp: number;
  correctCount: number;
  answeredCount: number;
  totalItems: number;
  verifiedSignature: string;
}

export type ScoringSubmissionPayload =
  | { optionIndex: number }
  | { choice: boolean }
  | { text: string }
  | { entries: string[] }
  | { assignments: Record<string, string> }
  | { submission: BattleSubmissionPayload };

async function getBearerHeader(): Promise<Record<string, string> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  } catch {
    return null;
  }
}

export async function startServerScoringSession(
  itemIds: string[]
): Promise<ServerScoringSessionStart | null> {
  const headers = await getBearerHeader();
  if (!headers) return null;
  try {
    const res = await fetch('/api/scoring/start', {
      method: 'POST',
      headers,
      body: JSON.stringify({ itemIds }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as ServerScoringSessionStart | null;
    if (!data || typeof data.sessionId !== 'string') return null;
    return data;
  } catch {
    return null;
  }
}

export async function submitServerScoringAnswer(params: {
  sessionId: string;
  itemId: string;
  response: ScoringSubmissionPayload;
}): Promise<ServerScoringAnswerResult | null> {
  const headers = await getBearerHeader();
  if (!headers) return null;
  try {
    const res = await fetch('/api/scoring/answer', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as (ServerScoringAnswerResult & { ok?: boolean }) | null;
    if (!data || data.ok !== true) return null;
    return data;
  } catch {
    return null;
  }
}

export async function completeServerScoringSession(
  sessionId: string
): Promise<ServerScoringCompleteResult | null> {
  const headers = await getBearerHeader();
  if (!headers) return null;
  try {
    const res = await fetch('/api/scoring/complete', {
      method: 'POST',
      headers,
      body: JSON.stringify({ sessionId }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      receipt?: {
        payload?: {
          totalXp?: number;
          correctCount?: number;
          answeredCount?: number;
          totalItems?: number;
        };
        signature?: string;
      };
    } | null;
    const p = data?.receipt?.payload;
    const sig = data?.receipt?.signature;
    if (!data?.ok || !p || typeof sig !== 'string') return null;
    return {
      totalXp: p.totalXp ?? 0,
      correctCount: p.correctCount ?? 0,
      answeredCount: p.answeredCount ?? 0,
      totalItems: p.totalItems ?? 0,
      verifiedSignature: sig,
    };
  } catch {
    return null;
  }
}
