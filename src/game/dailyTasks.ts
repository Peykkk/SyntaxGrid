import type { TopicId } from '../data/types';
import { getUtcDateKey, TOPIC_META } from './engine';

export type DailyTaskKind = 'answer' | 'correct' | 'topic' | 'lab' | 'session';

export interface DailyTaskDefinition {
  id: string;
  kind: DailyTaskKind;
  title: string;
  description: string;
  target: number;
  xpReward: number;
  focusTopic?: TopicId;
}

export interface DailyTaskProgressSnapshot {
  dateKey: string;
  answered: number;
  correct: number;
  labs: number;
  sessions: number;
  topicAnswered: Record<TopicId, number>;
  claimedIds: string[];
}

export interface EvaluatedDailyTask extends DailyTaskDefinition {
  current: number;
  progressPercent: number;
  completed: boolean;
  claimed: boolean;
}

const DAILY_TASKS_KEY_PREFIX = 'syntaxgrid_daily_tasks_v1:';
const FOCUS_TOPICS: TopicId[] = ['programming', 'cybersecurity', 'database', 'it'];
export const MAX_DAILY_TASK_XP = 150;

export function createEmptyDailySnapshot(dateKey: string = getUtcDateKey()): DailyTaskProgressSnapshot {
  return {
    dateKey,
    answered: 0,
    correct: 0,
    labs: 0,
    sessions: 0,
    topicAnswered: {
      programming: 0,
      cybersecurity: 0,
      database: 0,
      it: 0,
    },
    claimedIds: [],
  };
}

function getDayIndex(dateKey: string): number {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return 0;
  const ms = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(0, Math.floor(ms / 86_400_000));
}

/**
 * Generates 4 deterministic ICTE Daily Tasks for a given UTC date key.
 * Focus topic and bonus challenge rotate smoothly each day.
 */
export function buildDailyTasksForDate(dateKey: string = getUtcDateKey()): DailyTaskDefinition[] {
  const dayIdx = getDayIndex(dateKey);
  const focusTopic = FOCUS_TOPICS[dayIdx % FOCUS_TOPICS.length];
  const focusMeta = TOPIC_META[focusTopic];
  const preferLab = dayIdx % 2 === 0;

  return [
    {
      id: `${dateKey}:warmup`,
      kind: 'answer',
      title: 'Daily Warm-Up',
      description: 'Answer 5 quiz questions across any ICTE topic.',
      target: 5,
      xpReward: 60,
    },
    {
      id: `${dateKey}:accuracy`,
      kind: 'correct',
      title: 'Precision Run',
      description: 'Land 3 correct answers in quizzes today.',
      target: 3,
      xpReward: 75,
    },
    {
      id: `${dateKey}:focus-${focusTopic}`,
      kind: 'topic',
      title: `${focusMeta.shortTitle} Sprint`,
      description: `Answer 3 ${focusMeta.shortTitle} questions today.`,
      target: 3,
      xpReward: 90,
      focusTopic,
    },
    preferLab
      ? {
          id: `${dateKey}:lab`,
          kind: 'lab',
          title: 'Lab Operator',
          description: 'Complete 1 hands-on coding, SQL, or security lab.',
          target: 1,
          xpReward: 120,
        }
      : {
          id: `${dateKey}:session`,
          kind: 'session',
          title: 'Level Clear',
          description: 'Finish 1 full quiz or Learning Map run.',
          target: 1,
          xpReward: 110,
        },
  ];
}

export function normalizeDailySnapshot(
  raw: unknown,
  dateKey: string = getUtcDateKey()
): DailyTaskProgressSnapshot {
  if (!raw || typeof raw !== 'object') {
    return createEmptyDailySnapshot(dateKey);
  }
  const obj = raw as Partial<DailyTaskProgressSnapshot>;
  if (obj.dateKey !== dateKey) {
    return createEmptyDailySnapshot(dateKey);
  }
  const safeCount = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(500, Math.floor(v)) : 0;
  const rawTopics = (obj.topicAnswered && typeof obj.topicAnswered === 'object'
    ? obj.topicAnswered
    : {}) as Partial<Record<TopicId, unknown>>;
  const claimedSet = new Set<string>();
  if (Array.isArray(obj.claimedIds)) {
    for (const id of obj.claimedIds) {
      if (typeof id === 'string' && id.startsWith(`${dateKey}:`) && id.length <= 64) {
        claimedSet.add(id);
      }
    }
  }
  return {
    dateKey,
    answered: safeCount(obj.answered),
    correct: safeCount(obj.correct),
    labs: safeCount(obj.labs),
    sessions: safeCount(obj.sessions),
    topicAnswered: {
      programming: safeCount(rawTopics.programming),
      cybersecurity: safeCount(rawTopics.cybersecurity),
      database: safeCount(rawTopics.database),
      it: safeCount(rawTopics.it),
    },
    claimedIds: Array.from(claimedSet),
  };
}

export function recordDailyAnswer(
  snapshot: DailyTaskProgressSnapshot,
  params: { topic: TopicId; isCorrect: boolean },
  todayKey: string = getUtcDateKey()
): DailyTaskProgressSnapshot {
  const base = snapshot.dateKey === todayKey ? snapshot : createEmptyDailySnapshot(todayKey);
  return {
    ...base,
    answered: base.answered + 1,
    correct: base.correct + (params.isCorrect ? 1 : 0),
    topicAnswered: {
      ...base.topicAnswered,
      [params.topic]: (base.topicAnswered[params.topic] ?? 0) + 1,
    },
  };
}

export function recordDailyLab(
  snapshot: DailyTaskProgressSnapshot,
  todayKey: string = getUtcDateKey()
): DailyTaskProgressSnapshot {
  const base = snapshot.dateKey === todayKey ? snapshot : createEmptyDailySnapshot(todayKey);
  return {
    ...base,
    labs: base.labs + 1,
  };
}

export function recordDailySession(
  snapshot: DailyTaskProgressSnapshot,
  todayKey: string = getUtcDateKey()
): DailyTaskProgressSnapshot {
  const base = snapshot.dateKey === todayKey ? snapshot : createEmptyDailySnapshot(todayKey);
  return {
    ...base,
    sessions: base.sessions + 1,
  };
}

export function evaluateDailyTasks(
  snapshot: DailyTaskProgressSnapshot,
  dateKey: string = getUtcDateKey()
): EvaluatedDailyTask[] {
  const normalized = normalizeDailySnapshot(snapshot, dateKey);
  const claimedSet = new Set(normalized.claimedIds);

  return buildDailyTasksForDate(dateKey).map((task) => {
    let rawCurrent = 0;
    switch (task.kind) {
      case 'answer':
        rawCurrent = normalized.answered;
        break;
      case 'correct':
        rawCurrent = normalized.correct;
        break;
      case 'topic':
        rawCurrent = task.focusTopic ? normalized.topicAnswered[task.focusTopic] ?? 0 : 0;
        break;
      case 'lab':
        rawCurrent = normalized.labs;
        break;
      case 'session':
        rawCurrent = normalized.sessions;
        break;
    }
    const current = Math.min(task.target, rawCurrent);
    const completed = rawCurrent >= task.target;
    const claimed = claimedSet.has(task.id);
    return {
      ...task,
      current,
      progressPercent: task.target > 0 ? Math.round((current / task.target) * 100) : 0,
      completed,
      claimed,
    };
  });
}

export function claimDailyTaskReward(
  snapshot: DailyTaskProgressSnapshot,
  taskId: string,
  dateKey: string = getUtcDateKey()
): { snapshot: DailyTaskProgressSnapshot; xpAwarded: number; task: EvaluatedDailyTask | null } {
  const normalized = normalizeDailySnapshot(snapshot, dateKey);
  const evaluated = evaluateDailyTasks(normalized, dateKey);
  const targetTask = evaluated.find((t) => t.id === taskId) ?? null;

  if (!targetTask || !targetTask.completed || targetTask.claimed) {
    return { snapshot: normalized, xpAwarded: 0, task: targetTask };
  }

  const safeXp = Math.max(0, Math.min(MAX_DAILY_TASK_XP, Math.floor(targetTask.xpReward)));
  return {
    snapshot: {
      ...normalized,
      claimedIds: [...normalized.claimedIds, targetTask.id],
    },
    xpAwarded: safeXp,
    task: { ...targetTask, claimed: true },
  };
}

export function getTimeUntilUtcMidnight(now: Date = new Date()): string {
  const nextUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const diffMs = Math.max(0, nextUtc - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

export function loadDailyTaskSnapshot(uid: string, dateKey: string = getUtcDateKey()): DailyTaskProgressSnapshot {
  if (typeof window === 'undefined') return createEmptyDailySnapshot(dateKey);
  const safeUid = uid && uid.trim().length > 0 ? uid.trim() : 'guest';
  try {
    const raw = window.localStorage.getItem(`${DAILY_TASKS_KEY_PREFIX}${safeUid}`);
    if (!raw) return createEmptyDailySnapshot(dateKey);
    return normalizeDailySnapshot(JSON.parse(raw), dateKey);
  } catch {
    return createEmptyDailySnapshot(dateKey);
  }
}

export function saveDailyTaskSnapshot(uid: string, snapshot: DailyTaskProgressSnapshot): void {
  if (typeof window === 'undefined') return;
  const safeUid = uid && uid.trim().length > 0 ? uid.trim() : 'guest';
  try {
    window.localStorage.setItem(`${DAILY_TASKS_KEY_PREFIX}${safeUid}`, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}
