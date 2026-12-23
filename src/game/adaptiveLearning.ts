import type {
  CategorizeQuestion,
  Difficulty,
  EnumerationQuestion,
  FillBlankQuestion,
  LevelStatsMap,
  TopicId,
  TopicStatsMap,
} from '../data/types';
import { calculateAccuracy } from './engine';

export const MIN_ATTEMPTS_TO_UNLOCK = 5;
export const INTERMEDIATE_UNLOCK_PERCENT = 80;
export const ADVANCED_UNLOCK_PERCENT = 85;
export const HINT_MISTAKE_THRESHOLD = 3;
export const ADAPTIVE_STEP_DOWN_MISTAKES = 3;
export const ADAPTIVE_STEP_UP_CORRECT = 2;

export function createEmptyLevelStats(): LevelStatsMap {
  return {
    beginner: { answered: 0, correct: 0, xp: 0 },
    intermediate: { answered: 0, correct: 0, xp: 0 },
    advanced: { answered: 0, correct: 0, xp: 0 },
  };
}

export function normalizeLevelStats(raw?: Partial<LevelStatsMap>): LevelStatsMap {
  const empty = createEmptyLevelStats();
  if (!raw) return empty;
  return {
    beginner: raw.beginner ? { ...empty.beginner, ...raw.beginner } : empty.beginner,
    intermediate: raw.intermediate ? { ...empty.intermediate, ...raw.intermediate } : empty.intermediate,
    advanced: raw.advanced ? { ...empty.advanced, ...raw.advanced } : empty.advanced,
  };
}

export interface LevelUnlockInfo {
  level: Difficulty;
  unlocked: boolean;
  prerequisite: Difficulty | null;
  requiredPercent: number;
  currentPercent: number;
  currentAnswered: number;
  minAttempts: number;
  reason: string | null;
}

export function getLevelUnlockInfo(level: Difficulty, levelStats?: LevelStatsMap): LevelUnlockInfo {
  const stats = normalizeLevelStats(levelStats);
  if (level === 'beginner') {
    return {
      level,
      unlocked: true,
      prerequisite: null,
      requiredPercent: 0,
      currentPercent: calculateAccuracy(stats.beginner.correct, stats.beginner.answered),
      currentAnswered: stats.beginner.answered,
      minAttempts: 0,
      reason: null,
    };
  }

  if (level === 'intermediate') {
    const prereq = stats.beginner;
    const acc = calculateAccuracy(prereq.correct, prereq.answered);
    const unlocked = prereq.answered >= MIN_ATTEMPTS_TO_UNLOCK && acc >= INTERMEDIATE_UNLOCK_PERCENT;
    return {
      level,
      unlocked,
      prerequisite: 'beginner',
      requiredPercent: INTERMEDIATE_UNLOCK_PERCENT,
      currentPercent: acc,
      currentAnswered: prereq.answered,
      minAttempts: MIN_ATTEMPTS_TO_UNLOCK,
      reason: unlocked
        ? null
        : prereq.answered < MIN_ATTEMPTS_TO_UNLOCK
          ? `Answer at least ${MIN_ATTEMPTS_TO_UNLOCK} Beginner questions with ${INTERMEDIATE_UNLOCK_PERCENT}%+ accuracy (${prereq.answered}/${MIN_ATTEMPTS_TO_UNLOCK} done, ${acc}%).`
          : `Reach ${INTERMEDIATE_UNLOCK_PERCENT}% accuracy in Beginner to unlock (${acc}% currently).`,
    };
  }

  const prereq = stats.intermediate;
  const acc = calculateAccuracy(prereq.correct, prereq.answered);
  const unlocked = prereq.answered >= MIN_ATTEMPTS_TO_UNLOCK && acc >= ADVANCED_UNLOCK_PERCENT;
  return {
    level,
    unlocked,
    prerequisite: 'intermediate',
    requiredPercent: ADVANCED_UNLOCK_PERCENT,
    currentPercent: acc,
    currentAnswered: prereq.answered,
    minAttempts: MIN_ATTEMPTS_TO_UNLOCK,
    reason: unlocked
      ? null
      : prereq.answered < MIN_ATTEMPTS_TO_UNLOCK
        ? `Answer at least ${MIN_ATTEMPTS_TO_UNLOCK} Intermediate questions with ${ADVANCED_UNLOCK_PERCENT}%+ accuracy (${prereq.answered}/${MIN_ATTEMPTS_TO_UNLOCK} done, ${acc}%).`
        : `Reach ${ADVANCED_UNLOCK_PERCENT}% accuracy in Intermediate to unlock (${acc}% currently).`,
  };
}

export function isLevelUnlocked(level: Difficulty, levelStats?: LevelStatsMap): boolean {
  return getLevelUnlockInfo(level, levelStats).unlocked;
}

export function getHighestUnlockedLevel(levelStats?: LevelStatsMap): Difficulty {
  if (isLevelUnlocked('advanced', levelStats)) return 'advanced';
  if (isLevelUnlocked('intermediate', levelStats)) return 'intermediate';
  return 'beginner';
}

export function stepDownDifficulty(diff: Difficulty): Difficulty {
  if (diff === 'advanced') return 'intermediate';
  return 'beginner';
}

export function stepUpDifficulty(diff: Difficulty, maxDiff: Difficulty): Difficulty {
  const rank: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  const order: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
  const nextRank = Math.min(rank[diff] + 1, rank[maxDiff]);
  return order[nextRank];
}

export function evaluateAdaptiveDifficulty(params: {
  currentDifficulty: Difficulty;
  baseDifficulty: Difficulty;
  consecutiveMistakes: number;
  consecutiveCorrect: number;
}): { nextDifficulty: Difficulty; reason: 'step-down' | 'step-up' | 'stay' } {
  const { currentDifficulty, baseDifficulty, consecutiveMistakes, consecutiveCorrect } = params;
  if (consecutiveMistakes >= ADAPTIVE_STEP_DOWN_MISTAKES && currentDifficulty !== 'beginner') {
    return {
      nextDifficulty: stepDownDifficulty(currentDifficulty),
      reason: 'step-down',
    };
  }
  const rank: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  if (
    consecutiveCorrect >= ADAPTIVE_STEP_UP_CORRECT &&
    rank[currentDifficulty] < rank[baseDifficulty]
  ) {
    return {
      nextDifficulty: stepUpDifficulty(currentDifficulty, baseDifficulty),
      reason: 'step-up',
    };
  }
  return { nextDifficulty: currentDifficulty, reason: 'stay' };
}

export interface WeakSpotReport {
  topic: TopicId;
  accuracy: number;
  answered: number;
  correct: number;
  severity: 'critical' | 'needs-focus' | 'solid';
  recommendation: string;
}

export function analyzeWeakSpots(topicStats: TopicStatsMap, minAttempts = 2): WeakSpotReport[] {
  const topics: TopicId[] = ['programming', 'cybersecurity', 'database', 'it'];
  const reports: WeakSpotReport[] = [];

  for (const topic of topics) {
    const stat = topicStats[topic];
    if (stat.answered < minAttempts) continue;
    const accuracy = calculateAccuracy(stat.correct, stat.answered);
    const severity: WeakSpotReport['severity'] =
      accuracy < 55 ? 'critical' : accuracy < 75 ? 'needs-focus' : 'solid';
    const recommendation =
      severity === 'critical'
        ? 'Focus here first — start a guided Beginner session to rebuild fundamentals.'
        : severity === 'needs-focus'
          ? 'Review missed explanations and run targeted practice to cross 80%.'
          : 'Strong foundation — maintain consistency with mixed sprints.';
    reports.push({
      topic,
      accuracy,
      answered: stat.answered,
      correct: stat.correct,
      severity,
      recommendation,
    });
  }

  return reports.sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered);
}

/**
 * Alt-tab restriction schedule:
 * 1st & 2nd strikes: warning only (0 ms penalty)
 * 3rd strike: 3 minutes
 * 4th strike: 4 minutes
 * 5th+ strike: 5 minutes
 */
export function getAltTabPenaltyMs(violationCount: number): number {
  if (violationCount < 3) return 0;
  const minutes = Math.min(5, Math.max(3, violationCount));
  return minutes * 60 * 1000;
}

export function formatRemainingCooldown(restrictedUntil: number | undefined, nowMs = Date.now()): string {
  if (!restrictedUntil || restrictedUntil <= nowMs) return '0:00';
  const totalSec = Math.ceil((restrictedUntil - nowMs) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function normalizeAnswerText(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[`'".,;:!?()[\]{}]/g, '')
    .replace(/\s+/g, ' ');
}

export function evaluateFillBlankAnswer(
  question: Pick<FillBlankQuestion, 'acceptedAnswers'>,
  input: string
): boolean {
  const cleaned = normalizeAnswerText(input);
  if (!cleaned) return false;
  return question.acceptedAnswers.some((ans) => normalizeAnswerText(ans) === cleaned);
}

export function evaluateEnumerationAnswer(
  question: Pick<EnumerationQuestion, 'requiredItems'>,
  entries: string[]
): {
  passed: boolean;
  matchedCount: number;
  totalCount: number;
  ratio: number;
  missingItems: string[];
  matchedIndices: boolean[];
} {
  const normalizedInputs = entries.map(normalizeAnswerText).filter(Boolean);
  const usedInputIndexes = new Set<number>();
  const matchedIndices: boolean[] = [];
  const missingItems: string[] = [];

  for (const spec of question.requiredItems) {
    const synonyms = spec.split('|').map(normalizeAnswerText).filter(Boolean);
    let foundIdx = -1;
    for (let i = 0; i < normalizedInputs.length; i++) {
      if (usedInputIndexes.has(i)) continue;
      if (synonyms.includes(normalizedInputs[i])) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx !== -1) {
      usedInputIndexes.add(foundIdx);
      matchedIndices.push(true);
    } else {
      matchedIndices.push(false);
      missingItems.push(spec.split('|')[0]);
    }
  }

  const matchedCount = matchedIndices.filter(Boolean).length;
  const totalCount = question.requiredItems.length;
  const ratio = totalCount > 0 ? matchedCount / totalCount : 0;
  return {
    passed: matchedCount === totalCount,
    matchedCount,
    totalCount,
    ratio,
    missingItems,
    matchedIndices,
  };
}

export function evaluateCategorizeAnswer(
  question: Pick<CategorizeQuestion, 'items'>,
  assignments: Record<string, string>
): {
  passed: boolean;
  correctCount: number;
  totalCount: number;
  ratio: number;
  results: Record<string, boolean>;
} {
  const results: Record<string, boolean> = {};
  let correctCount = 0;
  for (const item of question.items) {
    const ok = assignments[item.id] === item.category;
    results[item.id] = ok;
    if (ok) correctCount++;
  }
  const totalCount = question.items.length;
  const ratio = totalCount > 0 ? correctCount / totalCount : 0;
  return {
    passed: correctCount === totalCount,
    correctCount,
    totalCount,
    ratio,
    results,
  };
}

export function recordBadgeTimestamps(
  existing: Record<string, string> | undefined,
  unlockedBadges: string[],
  nowIso: string = new Date().toISOString()
): Record<string, string> {
  const next: Record<string, string> = { ...(existing ?? {}) };
  for (const id of unlockedBadges) {
    if (!next[id]) {
      next[id] = nowIso;
    }
  }
  return next;
}
