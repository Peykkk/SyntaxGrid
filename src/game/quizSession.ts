import { BATTLE_CHALLENGES, type BattleChallenge } from '../data/battleChallenges';
import {
  CATEGORIZE_QUESTIONS,
  ENUMERATION_QUESTIONS,
  FILL_BLANK_QUESTIONS,
  TRUE_FALSE_QUESTIONS,
} from '../data/expandedQuizBank';
import type {
  CategorizeQuestion,
  Difficulty,
  EnumerationQuestion,
  FillBlankQuestion,
  QuizQuestion,
  TopicId,
  TrueFalseQuestion,
} from '../data/types';

export const DIFFICULTY_LEVELS: { id: Difficulty; label: string; shortLabel: string; description: string }[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    shortLabel: 'Beginner',
    description: 'Core fundamentals and guided fixes to start from scratch.',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    shortLabel: 'Intermediate',
    description: 'Real-world debugging, SQL aggregation, and security patching.',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    shortLabel: 'Advanced',
    description: 'Production hardening, joins, SSRF defense, and edge cases.',
  },
];

export type QuizSessionItem =
  | { id: string; kind: 'mcq'; topic: TopicId; difficulty: Difficulty; question: QuizQuestion }
  | { id: string; kind: 'true-false'; topic: TopicId; difficulty: Difficulty; question: TrueFalseQuestion }
  | { id: string; kind: 'fill-blank'; topic: TopicId; difficulty: Difficulty; question: FillBlankQuestion }
  | { id: string; kind: 'enumeration'; topic: TopicId; difficulty: Difficulty; question: EnumerationQuestion }
  | { id: string; kind: 'categorize'; topic: TopicId; difficulty: Difficulty; question: CategorizeQuestion }
  | { id: string; kind: 'interactive'; topic: TopicId; difficulty: Difficulty; challenge: BattleChallenge };

export function getChallengeKindLabel(kind: BattleChallenge['kind']): string {
  switch (kind) {
    case 'code-fix':
      return 'Code Fix';
    case 'cyber-patch':
      return 'Security Patch';
    case 'cyber-triage':
      return 'Firewall Triage';
    case 'sql-race':
      return 'SQL Challenge';
  }
}

export function getQuizItemTypeLabel(item: QuizSessionItem): string {
  switch (item.kind) {
    case 'mcq':
      return 'Multiple Choice';
    case 'true-false':
      return 'True or False';
    case 'fill-blank':
      return 'Fill in the Blank';
    case 'enumeration':
      return 'Enumeration';
    case 'categorize':
      return 'Categorize';
    case 'interactive':
      return getChallengeKindLabel(item.challenge.kind);
  }
}

export function getQuestionDurationSec(item: QuizSessionItem): number {
  if (item.kind === 'interactive') {
    return Math.max(40, Math.round(item.challenge.durationMs / 1000));
  }
  return 25;
}

export function calculateInteractiveQuizXp(params: {
  ratio: number;
  passed: boolean;
  difficulty: Difficulty;
  comboCount: number;
  remainingTimeRatio: number;
}): number {
  const safeRatio = Math.max(0, Math.min(1, params.ratio));
  const baseByDiff: Record<Difficulty, number> = {
    beginner: 75,
    intermediate: 105,
    advanced: 140,
  };
  const base = baseByDiff[params.difficulty];
  if (!params.passed) {
    return Math.max(15, Math.round(base * safeRatio * 0.55));
  }
  const speedBonus = Math.round(Math.max(0, Math.min(1, params.remainingTimeRatio)) * 35);
  const comboMultiplier = Math.min(1 + Math.max(0, params.comboCount - 1) * 0.25, 2.0);
  return Math.round((base + speedBonus) * comboMultiplier);
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function difficultyOrder(target: Difficulty): Difficulty[] {
  if (target === 'beginner') return ['beginner', 'intermediate', 'advanced'];
  if (target === 'intermediate') return ['intermediate', 'beginner', 'advanced'];
  return ['advanced', 'intermediate', 'beginner'];
}

function pickPrioritizedByDifficulty<T extends { difficulty: Difficulty }>(
  items: T[],
  difficulty: Difficulty,
  needed: number,
  rng: () => number
): T[] {
  const order = difficultyOrder(difficulty);
  const picked: T[] = [];
  for (const level of order) {
    if (picked.length >= needed) break;
    const tier = shuffle(items.filter((item) => item.difficulty === level), rng);
    picked.push(...tier.slice(0, needed - picked.length));
  }
  return picked;
}

export function getLabPoolByLevel(
  level: Difficulty,
  challengePool: BattleChallenge[] = BATTLE_CHALLENGES
): BattleChallenge[] {
  return challengePool.filter((c) => c.difficulty === level);
}

export function pickRandomLabChallenge(
  level: Difficulty,
  excludeId?: string,
  rng: () => number = Math.random,
  challengePool: BattleChallenge[] = BATTLE_CHALLENGES
): BattleChallenge {
  const pool = getLabPoolByLevel(level, challengePool);
  const fallbackPool = pool.length > 0 ? pool : challengePool;
  const filtered = excludeId && fallbackPool.length > 1
    ? fallbackPool.filter((c) => c.id !== excludeId)
    : fallbackPool;
  const idx = Math.floor(rng() * filtered.length);
  return filtered[Math.max(0, Math.min(filtered.length - 1, idx))];
}

/**
 * Picks a single adaptive fallback question (used when adaptive learning steps down difficulty).
 */
export function pickAdaptiveQuestion(
  pool: QuizQuestion[],
  topic: TopicId | 'mixed',
  difficulty: Difficulty,
  excludeIds: Set<string>,
  rng: () => number = Math.random
): QuizSessionItem | null {
  const byTopic = <T extends { topic: TopicId; id: string; difficulty: Difficulty }>(list: T[]) =>
    list.filter((q) => (topic === 'mixed' || q.topic === topic) && !excludeIds.has(q.id));

  const candidates: QuizSessionItem[] = [
    ...byTopic(TRUE_FALSE_QUESTIONS).map((q) => ({
      id: `tf-${q.id}`,
      kind: 'true-false' as const,
      topic: q.topic,
      difficulty: q.difficulty,
      question: q,
    })),
    ...byTopic(FILL_BLANK_QUESTIONS).map((q) => ({
      id: `fb-${q.id}`,
      kind: 'fill-blank' as const,
      topic: q.topic,
      difficulty: q.difficulty,
      question: q,
    })),
    ...byTopic(pool).map((q) => ({
      id: `mcq-${q.id}`,
      kind: 'mcq' as const,
      topic: q.topic,
      difficulty: q.difficulty,
      question: q,
    })),
  ];

  const exact = candidates.filter((c) => c.difficulty === difficulty);
  const source = exact.length > 0 ? exact : candidates;
  if (source.length === 0) return null;
  const idx = Math.floor(rng() * source.length);
  return source[Math.max(0, Math.min(source.length - 1, idx))];
}

/**
 * Builds an engaging quiz session that mixes MCQ, True/False, Fill in the Blank,
 * Enumeration, Categorize, and hands-on coding/cyber/SQL challenges.
 */
export function buildQuizSession(
  pool: QuizQuestion[],
  topic: TopicId | 'mixed',
  count = 8,
  difficulty: Difficulty = 'beginner',
  rng: () => number = Math.random,
  challengePool: BattleChallenge[] = BATTLE_CHALLENGES
): QuizSessionItem[] {
  const matchTopic = <T extends { topic: TopicId }>(arr: T[]) =>
    topic === 'mixed' ? arr : arr.filter((item) => item.topic === topic);

  const topicMcqs = matchTopic(pool);
  const topicTf = matchTopic(TRUE_FALSE_QUESTIONS);
  const topicFb = matchTopic(FILL_BLANK_QUESTIONS);
  const topicEn = matchTopic(ENUMERATION_QUESTIONS);
  const topicCat = matchTopic(CATEGORIZE_QUESTIONS);

  // Pick 1–2 interactive challenges
  let interactiveSelected: BattleChallenge[] = [];
  if (topic === 'mixed') {
    const pickOne = (t: TopicId) => {
      const tp = challengePool.filter((c) => c.topic === t);
      return pickPrioritizedByDifficulty(tp, difficulty, 1, rng)[0];
    };
    const ordered = [pickOne('programming'), pickOne('cybersecurity'), pickOne('database')].filter(
      (c): c is BattleChallenge => Boolean(c)
    );
    const maxInteractive = Math.min(2, Math.max(1, Math.floor(count / 4)));
    interactiveSelected = ordered.slice(0, maxInteractive);
  } else {
    const topicChallenges = challengePool.filter((c) => c.topic === topic);
    const desired = Math.min(topicChallenges.length, count >= 7 ? 2 : 1);
    interactiveSelected = pickPrioritizedByDifficulty(topicChallenges, difficulty, desired, rng);
  }

  const interactiveItems: QuizSessionItem[] = interactiveSelected.map((c) => ({
    id: `int-${c.id}`,
    kind: 'interactive',
    topic: c.topic,
    difficulty: c.difficulty,
    challenge: c,
  }));

  // Pick one of each new quiz type whenever available
  const tfItems: QuizSessionItem[] = pickPrioritizedByDifficulty(topicTf, difficulty, 1, rng).map((q) => ({
    id: `tf-${q.id}`,
    kind: 'true-false',
    topic: q.topic,
    difficulty: q.difficulty,
    question: q,
  }));
  const fbItems: QuizSessionItem[] = pickPrioritizedByDifficulty(topicFb, difficulty, 1, rng).map((q) => ({
    id: `fb-${q.id}`,
    kind: 'fill-blank',
    topic: q.topic,
    difficulty: q.difficulty,
    question: q,
  }));
  const enItems: QuizSessionItem[] = pickPrioritizedByDifficulty(topicEn, difficulty, 1, rng).map((q) => ({
    id: `en-${q.id}`,
    kind: 'enumeration',
    topic: q.topic,
    difficulty: q.difficulty,
    question: q,
  }));
  const catItems: QuizSessionItem[] = pickPrioritizedByDifficulty(topicCat, difficulty, 1, rng).map((q) => ({
    id: `cat-${q.id}`,
    kind: 'categorize',
    topic: q.topic,
    difficulty: q.difficulty,
    question: q,
  }));

  const nonMcqSelected = [...tfItems, ...fbItems, ...enItems, ...catItems, ...interactiveItems];
  const mcqCountNeeded = Math.max(1, count - nonMcqSelected.length);
  const mcqItems: QuizSessionItem[] = pickPrioritizedByDifficulty(topicMcqs, difficulty, mcqCountNeeded, rng).map(
    (q) => ({
      id: `mcq-${q.id}`,
      kind: 'mcq',
      topic: q.topic,
      difficulty: q.difficulty,
      question: q,
    })
  );

  // Cleanly interleave: start with MCQ, then mix new types + interactive, end strong
  const combined: QuizSessionItem[] = [];
  const head = mcqItems.shift();
  if (head) combined.push(head);
  const middle = shuffle([...mcqItems, ...tfItems, ...fbItems, ...enItems, ...catItems], rng);
  if (interactiveItems[0]) {
    const insertAt = Math.min(2, middle.length);
    middle.splice(insertAt, 0, interactiveItems[0]);
  }
  if (interactiveItems[1]) {
    middle.push(interactiveItems[1]);
  }
  combined.push(...middle);

  return combined.slice(0, count);
}
