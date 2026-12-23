import { BATTLE_CHALLENGES, type BattleChallenge } from '../data/battleChallenges';
import {
  CATEGORIZE_QUESTIONS,
  ENUMERATION_QUESTIONS,
  FILL_BLANK_QUESTIONS,
  TRUE_FALSE_QUESTIONS,
} from '../data/expandedQuizBank';
import { CORE_QUESTIONS } from '../data/multiplayerBank';
import type { Difficulty, QuizQuestion, TopicId } from '../data/types';
import type { QuizSessionItem } from './quizSession';

export type LearningNodeType =
  | 'mcq'
  | 'true-false'
  | 'fill-blank'
  | 'enumeration'
  | 'categorize'
  | 'interactive';

export type LearningNodeStatus = 'mastered' | 'next' | 'available' | 'locked';

export interface LearningMapNode {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  type: LearningNodeType;
  typeLabel: string;
  title: string;
  summary: string;
  orderIndex: number;
  sessionItem: QuizSessionItem;
}

export interface LearningTierProgress {
  level: Difficulty;
  completed: number;
  total: number;
  percent: number;
}

export interface CategoryLearningProgress {
  topic: TopicId;
  completed: number;
  total: number;
  percent: number;
  label: string;
  byLevel: Record<Difficulty, LearningTierProgress>;
}

export interface OverallLearningProgress {
  completed: number;
  total: number;
  percent: number;
  byCategory: Record<TopicId, CategoryLearningProgress>;
  byLevel: Record<Difficulty, LearningTierProgress>;
}

export interface MapLevelUnlockInfo {
  level: Difficulty;
  unlocked: boolean;
  prerequisite: Difficulty | null;
  requiredPercent: number;
  currentPercent: number;
  completed: number;
  total: number;
  reason: string | null;
}

export const MAP_INTERMEDIATE_UNLOCK_PERCENT = 80;
export const MAP_ADVANCED_UNLOCK_PERCENT = 85;
export const MAX_MASTERED_ITEM_IDS = 250;

export const TOPIC_IDS: TopicId[] = ['programming', 'cybersecurity', 'database', 'it'];
export const DIFFICULTY_ORDER: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

const TYPE_SORT_ORDER: Record<LearningNodeType, number> = {
  mcq: 0,
  'true-false': 1,
  'fill-blank': 2,
  enumeration: 3,
  categorize: 4,
  interactive: 5,
};

function shortenTitle(text: string, maxLen = 68): string {
  const cleaned = text.replace(/\s+/g, ' ').replace(/`/g, '').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function getInteractiveTypeLabel(kind: BattleChallenge['kind']): string {
  switch (kind) {
    case 'code-fix':
      return 'Code Fix Lab';
    case 'cyber-patch':
      return 'Security Patch Lab';
    case 'cyber-triage':
      return 'Firewall Triage Lab';
    case 'sql-race':
      return 'SQL Lab';
  }
}

export function getCanonicalItemId(item: QuizSessionItem): string {
  return item.kind === 'interactive' ? item.challenge.id : item.question.id;
}

export function normalizeMasteredItemIds(raw?: string[]): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const id of raw) {
    if (typeof id !== 'string') continue;
    const trimmed = id.trim();
    if (!trimmed || trimmed.length > 64 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
    if (clean.length >= MAX_MASTERED_ITEM_IDS) break;
  }
  return clean;
}

export function addMasteredItemId(existing: string[] | undefined, itemId: string): string[] {
  const normalized = normalizeMasteredItemIds(existing);
  const cleanId = itemId.trim();
  if (!cleanId || cleanId.length > 64 || normalized.includes(cleanId)) {
    return normalized;
  }
  return [...normalized, cleanId].slice(-MAX_MASTERED_ITEM_IDS);
}

/**
 * Builds the canonical Learning Map node list from all real questions and hands-on challenges.
 * Zero placeholders: every node directly launches its corresponding quiz item or lab challenge.
 */
export function buildAllLearningMapNodes(customQuestions: QuizQuestion[] = []): LearningMapNode[] {
  const nodes: LearningMapNode[] = [];
  const seenIds = new Set<string>();

  const pushNode = (node: Omit<LearningMapNode, 'orderIndex'>) => {
    if (seenIds.has(node.id)) return;
    seenIds.add(node.id);
    nodes.push({ ...node, orderIndex: 0 });
  };

  for (const q of [...CORE_QUESTIONS, ...customQuestions]) {
    pushNode({
      id: q.id,
      topic: q.topic,
      difficulty: q.difficulty,
      type: 'mcq',
      typeLabel: 'Multiple Choice',
      title: shortenTitle(q.prompt),
      summary: q.explanation,
      sessionItem: {
        id: `mcq-${q.id}`,
        kind: 'mcq',
        topic: q.topic,
        difficulty: q.difficulty,
        question: q,
      },
    });
  }

  for (const q of TRUE_FALSE_QUESTIONS) {
    pushNode({
      id: q.id,
      topic: q.topic,
      difficulty: q.difficulty,
      type: 'true-false',
      typeLabel: 'True or False',
      title: shortenTitle(q.prompt),
      summary: q.explanation,
      sessionItem: {
        id: `tf-${q.id}`,
        kind: 'true-false',
        topic: q.topic,
        difficulty: q.difficulty,
        question: q,
      },
    });
  }

  for (const q of FILL_BLANK_QUESTIONS) {
    pushNode({
      id: q.id,
      topic: q.topic,
      difficulty: q.difficulty,
      type: 'fill-blank',
      typeLabel: 'Fill in the Blank',
      title: shortenTitle(q.prompt),
      summary: q.explanation,
      sessionItem: {
        id: `fb-${q.id}`,
        kind: 'fill-blank',
        topic: q.topic,
        difficulty: q.difficulty,
        question: q,
      },
    });
  }

  for (const q of ENUMERATION_QUESTIONS) {
    pushNode({
      id: q.id,
      topic: q.topic,
      difficulty: q.difficulty,
      type: 'enumeration',
      typeLabel: 'Enumeration',
      title: shortenTitle(q.prompt),
      summary: q.explanation,
      sessionItem: {
        id: `en-${q.id}`,
        kind: 'enumeration',
        topic: q.topic,
        difficulty: q.difficulty,
        question: q,
      },
    });
  }

  for (const q of CATEGORIZE_QUESTIONS) {
    pushNode({
      id: q.id,
      topic: q.topic,
      difficulty: q.difficulty,
      type: 'categorize',
      typeLabel: 'Categorize',
      title: shortenTitle(q.prompt),
      summary: q.explanation,
      sessionItem: {
        id: `cat-${q.id}`,
        kind: 'categorize',
        topic: q.topic,
        difficulty: q.difficulty,
        question: q,
      },
    });
  }

  for (const ch of BATTLE_CHALLENGES) {
    pushNode({
      id: ch.id,
      topic: ch.topic,
      difficulty: ch.difficulty,
      type: 'interactive',
      typeLabel: getInteractiveTypeLabel(ch.kind),
      title: ch.title,
      summary: ch.prompt,
      sessionItem: {
        id: `int-${ch.id}`,
        kind: 'interactive',
        topic: ch.topic,
        difficulty: ch.difficulty,
        challenge: ch,
      },
    });
  }

  // Deterministic curriculum order within each topic + difficulty
  nodes.sort((a, b) => {
    const tDiff = TOPIC_IDS.indexOf(a.topic) - TOPIC_IDS.indexOf(b.topic);
    if (tDiff !== 0) return tDiff;
    const dDiff = DIFFICULTY_ORDER.indexOf(a.difficulty) - DIFFICULTY_ORDER.indexOf(b.difficulty);
    if (dDiff !== 0) return dDiff;
    const typeDiff = TYPE_SORT_ORDER[a.type] - TYPE_SORT_ORDER[b.type];
    if (typeDiff !== 0) return typeDiff;
    return a.id.localeCompare(b.id);
  });

  const counters = new Map<string, number>();
  return nodes.map((node) => {
    const key = `${node.topic}:${node.difficulty}`;
    const idx = counters.get(key) ?? 0;
    counters.set(key, idx + 1);
    return { ...node, orderIndex: idx };
  });
}

function calcPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.min(completed, total) / total) * 100);
}

export function getCategoryProgressLabel(percent: number): string {
  if (percent <= 0) return 'Not started';
  if (percent >= 100) return 'Completed';
  if (percent >= 80) return 'Almost done';
  if (percent >= 35) return 'In progress';
  return 'Getting started';
}

export function getOverallLearningProgress(
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): OverallLearningProgress {
  const nodes = buildAllLearningMapNodes(customQuestions);
  const masteredSet = new Set(normalizeMasteredItemIds(masteredItemIds));

  const catTotals: Record<TopicId, number> = {
    programming: 0,
    cybersecurity: 0,
    database: 0,
    it: 0,
  };
  const catDone: Record<TopicId, number> = {
    programming: 0,
    cybersecurity: 0,
    database: 0,
    it: 0,
  };
  const levelTotals: Record<Difficulty, number> = {
    beginner: 0,
    intermediate: 0,
    advanced: 0,
  };
  const levelDone: Record<Difficulty, number> = {
    beginner: 0,
    intermediate: 0,
    advanced: 0,
  };

  const catLevelTotals: Record<TopicId, Record<Difficulty, number>> = {
    programming: { beginner: 0, intermediate: 0, advanced: 0 },
    cybersecurity: { beginner: 0, intermediate: 0, advanced: 0 },
    database: { beginner: 0, intermediate: 0, advanced: 0 },
    it: { beginner: 0, intermediate: 0, advanced: 0 },
  };
  const catLevelDone: Record<TopicId, Record<Difficulty, number>> = {
    programming: { beginner: 0, intermediate: 0, advanced: 0 },
    cybersecurity: { beginner: 0, intermediate: 0, advanced: 0 },
    database: { beginner: 0, intermediate: 0, advanced: 0 },
    it: { beginner: 0, intermediate: 0, advanced: 0 },
  };

  for (const node of nodes) {
    const done = masteredSet.has(node.id);
    catTotals[node.topic]++;
    levelTotals[node.difficulty]++;
    catLevelTotals[node.topic][node.difficulty]++;
    if (done) {
      catDone[node.topic]++;
      levelDone[node.difficulty]++;
      catLevelDone[node.topic][node.difficulty]++;
    }
  }

  const byCategory = {} as Record<TopicId, CategoryLearningProgress>;
  for (const topic of TOPIC_IDS) {
    const percent = calcPercent(catDone[topic], catTotals[topic]);
    byCategory[topic] = {
      topic,
      completed: catDone[topic],
      total: catTotals[topic],
      percent,
      label: getCategoryProgressLabel(percent),
      byLevel: {
        beginner: {
          level: 'beginner',
          completed: catLevelDone[topic].beginner,
          total: catLevelTotals[topic].beginner,
          percent: calcPercent(catLevelDone[topic].beginner, catLevelTotals[topic].beginner),
        },
        intermediate: {
          level: 'intermediate',
          completed: catLevelDone[topic].intermediate,
          total: catLevelTotals[topic].intermediate,
          percent: calcPercent(catLevelDone[topic].intermediate, catLevelTotals[topic].intermediate),
        },
        advanced: {
          level: 'advanced',
          completed: catLevelDone[topic].advanced,
          total: catLevelTotals[topic].advanced,
          percent: calcPercent(catLevelDone[topic].advanced, catLevelTotals[topic].advanced),
        },
      },
    };
  }

  const byLevel = {} as Record<Difficulty, LearningTierProgress>;
  for (const level of DIFFICULTY_ORDER) {
    byLevel[level] = {
      level,
      completed: levelDone[level],
      total: levelTotals[level],
      percent: calcPercent(levelDone[level], levelTotals[level]),
    };
  }

  const total = nodes.length;
  const completed =
    catDone.programming + catDone.cybersecurity + catDone.database + catDone.it;

  return {
    completed,
    total,
    percent: calcPercent(completed, total),
    byCategory,
    byLevel,
  };
}

export function getCategoryProgress(
  topic: TopicId,
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): CategoryLearningProgress {
  return getOverallLearningProgress(masteredItemIds, customQuestions).byCategory[topic];
}

export function getMapLevelUnlockInfo(
  level: Difficulty,
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): MapLevelUnlockInfo {
  const overall = getOverallLearningProgress(masteredItemIds, customQuestions);

  if (level === 'beginner') {
    return {
      level,
      unlocked: true,
      prerequisite: null,
      requiredPercent: 0,
      currentPercent: overall.byLevel.beginner.percent,
      completed: overall.byLevel.beginner.completed,
      total: overall.byLevel.beginner.total,
      reason: null,
    };
  }

  if (level === 'intermediate') {
    const prereq = overall.byLevel.beginner;
    const unlocked = prereq.percent >= MAP_INTERMEDIATE_UNLOCK_PERCENT;
    return {
      level,
      unlocked,
      prerequisite: 'beginner',
      requiredPercent: MAP_INTERMEDIATE_UNLOCK_PERCENT,
      currentPercent: prereq.percent,
      completed: prereq.completed,
      total: prereq.total,
      reason: unlocked
        ? null
        : `Complete ${MAP_INTERMEDIATE_UNLOCK_PERCENT}% of Beginner learning map modules to unlock (${prereq.completed}/${prereq.total} · ${prereq.percent}%).`,
    };
  }

  const prereq = overall.byLevel.intermediate;
  const unlocked = prereq.percent >= MAP_ADVANCED_UNLOCK_PERCENT;
  return {
    level,
    unlocked,
    prerequisite: 'intermediate',
    requiredPercent: MAP_ADVANCED_UNLOCK_PERCENT,
    currentPercent: prereq.percent,
    completed: prereq.completed,
    total: prereq.total,
    reason: unlocked
      ? null
      : `Complete ${MAP_ADVANCED_UNLOCK_PERCENT}% of Intermediate learning map modules to unlock (${prereq.completed}/${prereq.total} · ${prereq.percent}%).`,
  };
}

export function isMapLevelUnlocked(
  level: Difficulty,
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): boolean {
  return getMapLevelUnlockInfo(level, masteredItemIds, customQuestions).unlocked;
}

export function getHighestUnlockedMapLevel(
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): Difficulty {
  if (isMapLevelUnlocked('advanced', masteredItemIds, customQuestions)) return 'advanced';
  if (isMapLevelUnlocked('intermediate', masteredItemIds, customQuestions)) return 'intermediate';
  return 'beginner';
}

export interface PositionedLearningNode extends LearningMapNode {
  status: LearningNodeStatus;
}

export function getTopicRoadmapByLevel(
  topic: TopicId,
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): Record<Difficulty, PositionedLearningNode[]> {
  const nodes = buildAllLearningMapNodes(customQuestions).filter((n) => n.topic === topic);
  const masteredSet = new Set(normalizeMasteredItemIds(masteredItemIds));

  const result: Record<Difficulty, PositionedLearningNode[]> = {
    beginner: [],
    intermediate: [],
    advanced: [],
  };

  for (const level of DIFFICULTY_ORDER) {
    const unlocked = isMapLevelUnlocked(level, masteredItemIds, customQuestions);
    const tierNodes = nodes.filter((n) => n.difficulty === level);
    let assignedNext = false;
    result[level] = tierNodes.map((node) => {
      if (masteredSet.has(node.id)) {
        return { ...node, status: 'mastered' };
      }
      if (!unlocked) {
        return { ...node, status: 'locked' };
      }
      if (!assignedNext) {
        assignedNext = true;
        return { ...node, status: 'next' };
      }
      return { ...node, status: 'available' };
    });
  }

  return result;
}

/**
 * Builds a targeted Learning Map quiz session starting at a chosen node (if provided),
 * prioritizing remaining unmastered items in that category and difficulty tier.
 */
export function buildMapPracticeSession(params: {
  topic: TopicId;
  level: Difficulty;
  masteredItemIds: string[] | undefined;
  startNodeId?: string;
  customQuestions?: QuizQuestion[];
  maxItems?: number;
}): QuizSessionItem[] {
  const { topic, level, masteredItemIds, startNodeId, customQuestions = [], maxItems = 6 } = params;
  const roadmap = getTopicRoadmapByLevel(topic, masteredItemIds, customQuestions)[level];
  const masteredSet = new Set(normalizeMasteredItemIds(masteredItemIds));

  const chosen: LearningMapNode[] = [];
  const used = new Set<string>();

  if (startNodeId) {
    const target = roadmap.find((n) => n.id === startNodeId);
    if (target) {
      chosen.push(target);
      used.add(target.id);
    }
  }

  // Prioritize unmastered nodes in this tier
  for (const node of roadmap) {
    if (chosen.length >= maxItems) break;
    if (!used.has(node.id) && !masteredSet.has(node.id)) {
      chosen.push(node);
      used.add(node.id);
    }
  }

  // If the user clicked a single mastered node to review, just launch up to 4 items or review set
  if (chosen.length === 0) {
    chosen.push(...roadmap.slice(0, maxItems));
  } else if (chosen.length < maxItems && !startNodeId) {
    for (const node of roadmap) {
      if (chosen.length >= maxItems) break;
      if (!used.has(node.id)) {
        chosen.push(node);
        used.add(node.id);
      }
    }
  }

  return chosen.map((n) => n.sessionItem);
}

export type MapUnitIconKind = 'star' | 'book' | 'lock' | 'chest' | 'trophy';

export interface QuizTypeBreakdown {
  mcq: number;
  'true-false': number;
  'fill-blank': number;
  enumeration: number;
  categorize: number;
  interactive: number;
}

export interface LearningMapUnitNode {
  id: string;
  topic: TopicId;
  levelNumber: number;
  nodeKind: 'quiz' | 'chest';
  iconKind: MapUnitIconKind;
  difficulty: Difficulty;
  title: string;
  subtitle: string;
  questionCount: number;
  items: QuizSessionItem[];
  typeBreakdown: QuizTypeBreakdown;
  completedCount: number;
  progressPercent: number;
  status: LearningNodeStatus;
  unlockReason: string | null;
  chestXpReward?: number;
  chestClaimed?: boolean;
  /** Offset along horizontal axis for the Duolingo-style winding S-curve (-1 left .. +1 right) */
  laneOffset: number;
}

export const CHEST_XP_REWARD = 150;

export function getChestItemId(topic: TopicId): string {
  return `chest-${topic}-1`;
}

function createEmptyBreakdown(): QuizTypeBreakdown {
  return {
    mcq: 0,
    'true-false': 0,
    'fill-blank': 0,
    enumeration: 0,
    categorize: 0,
    interactive: 0,
  };
}

function computeTypeBreakdown(items: QuizSessionItem[]): QuizTypeBreakdown {
  const breakdown = createEmptyBreakdown();
  for (const item of items) {
    breakdown[item.kind] += 1;
  }
  return breakdown;
}

/**
 * Selects a compressed 15–20 item mixed-format deck for a single Learning Map level.
 * Guarantees at least one item of every quiz type available in the topic, prioritizes
 * the target difficulty tier, and interleaves question kinds so every level feels varied.
 */
export function buildMixedLevelDeck(params: {
  topic: TopicId;
  targetDifficulty: Difficulty;
  targetCount: number;
  seedShift?: number;
  customQuestions?: QuizQuestion[];
}): QuizSessionItem[] {
  const { topic, targetDifficulty, targetCount, seedShift = 0, customQuestions = [] } = params;
  const allTopicNodes = buildAllLearningMapNodes(customQuestions).filter((n) => n.topic === topic);

  const diffPriority: Record<Difficulty, Difficulty[]> = {
    beginner: ['beginner', 'intermediate', 'advanced'],
    intermediate: ['intermediate', 'beginner', 'advanced'],
    advanced: ['advanced', 'intermediate', 'beginner'],
  };
  const order = diffPriority[targetDifficulty];

  const byType: Record<LearningNodeType, LearningMapNode[]> = {
    mcq: [],
    'true-false': [],
    'fill-blank': [],
    enumeration: [],
    categorize: [],
    interactive: [],
  };

  for (const type of Object.keys(byType) as LearningNodeType[]) {
    const typePool = allTopicNodes.filter((n) => n.type === type);
    const ranked = order.flatMap((d) => typePool.filter((n) => n.difficulty === d));
    if (seedShift > 0 && ranked.length > 1) {
      const shift = seedShift % ranked.length;
      byType[type] = [...ranked.slice(shift), ...ranked.slice(0, shift)];
    } else {
      byType[type] = ranked;
    }
  }

  const picked: LearningMapNode[] = [];
  const usedIds = new Set<string>();
  const addNode = (node: LearningMapNode | undefined) => {
    if (!node || usedIds.has(node.id) || picked.length >= targetCount) return;
    usedIds.add(node.id);
    picked.push(node);
  };

  // Pass 1: Guarantee all 6 quiz types are represented at least once
  const typeCycle: LearningNodeType[] = [
    'mcq',
    'true-false',
    'fill-blank',
    'enumeration',
    'categorize',
    'interactive',
  ];
  for (const t of typeCycle) {
    addNode(byType[t][0]);
  }

  // Pass 2: Round-robin remaining items prioritizing non-MCQ diversity first, then target tier
  let cursor = 1;
  while (picked.length < targetCount) {
    let addedInRound = false;
    for (const t of typeCycle) {
      if (picked.length >= targetCount) break;
      const candidate = byType[t][cursor];
      if (candidate && !usedIds.has(candidate.id)) {
        addNode(candidate);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    cursor += 1;
  }

  // Pass 3: If topic has slightly fewer than targetCount unique items, backfill from other topics' matching difficulty
  if (picked.length < targetCount) {
    const fallbackPool = buildAllLearningMapNodes(customQuestions).filter(
      (n) => n.topic !== topic && !usedIds.has(n.id)
    );
    const orderedFallback = order.flatMap((d) => fallbackPool.filter((n) => n.difficulty === d));
    for (const node of orderedFallback) {
      if (picked.length >= targetCount) break;
      addNode(node);
    }
  }

  // Interleave types cleanly so the student alternates across all formats
  const buckets = new Map<LearningNodeType, LearningMapNode[]>();
  for (const t of typeCycle) buckets.set(t, []);
  for (const node of picked) {
    buckets.get(node.type)!.push(node);
  }

  const interleaved: LearningMapNode[] = [];
  let remaining = picked.length;
  while (remaining > 0) {
    for (const t of typeCycle) {
      const list = buckets.get(t)!;
      if (list.length > 0) {
        interleaved.push(list.shift()!);
        remaining -= 1;
      }
    }
  }

  return interleaved.map((n) => n.sessionItem);
}

/**
 * Builds the 6-node Duolingo-style winding S-curve unit path for a category.
 * Every quiz level compresses 16–20 mixed-format questions covering all 6 quiz types.
 */
export function buildTopicUnitPath(
  topic: TopicId,
  masteredItemIds: string[] | undefined,
  customQuestions: QuizQuestion[] = []
): LearningMapUnitNode[] {
  const masteredSet = new Set(normalizeMasteredItemIds(masteredItemIds));
  const overall = getOverallLearningProgress(masteredItemIds, customQuestions);
  const topicProgress = overall.byCategory[topic];
  const intUnlock = getMapLevelUnlockInfo('intermediate', masteredItemIds, customQuestions);
  const advUnlock = getMapLevelUnlockInfo('advanced', masteredItemIds, customQuestions);

  const begTopicPercent = topicProgress.byLevel.beginner.percent;
  const chestId = getChestItemId(topic);
  const chestClaimed = masteredSet.has(chestId);
  const chestUnlocked = begTopicPercent >= 50 || overall.byLevel.beginner.percent >= 50;

  const specs: Array<{
    id: string;
    levelNumber: number;
    nodeKind: 'quiz' | 'chest';
    baseIcon: MapUnitIconKind;
    difficulty: Difficulty;
    title: string;
    subtitle: string;
    targetCount: number;
    seedShift: number;
    unlocked: boolean;
    unlockReason: string | null;
    laneOffset: number;
  }> = [
    {
      id: `unit-${topic}-lv1`,
      levelNumber: 1,
      nodeKind: 'quiz',
      baseIcon: 'star',
      difficulty: 'beginner',
      title: 'Level 1: Core Foundations',
      subtitle: 'All 6 quiz types combined into one guided starter run.',
      targetCount: 16,
      seedShift: 0,
      unlocked: true,
      unlockReason: null,
      laneOffset: 0.15,
    },
    {
      id: `unit-${topic}-lv2`,
      levelNumber: 2,
      nodeKind: 'quiz',
      baseIcon: 'book',
      difficulty: 'beginner',
      title: 'Level 2: Applied Practice',
      subtitle: 'Expanded mixed drill reinforcing every quiz format and lab.',
      targetCount: 16,
      seedShift: 2,
      unlocked: true,
      unlockReason: null,
      laneOffset: -0.58,
    },
    {
      id: `unit-${topic}-lv3`,
      levelNumber: 3,
      nodeKind: 'quiz',
      baseIcon: 'book',
      difficulty: 'intermediate',
      title: 'Level 3: Real-World Drills',
      subtitle: 'Intermediate debugging, patching, SQL, and triage combined.',
      targetCount: 18,
      seedShift: 0,
      unlocked: intUnlock.unlocked,
      unlockReason: intUnlock.reason,
      laneOffset: -0.82,
    },
    {
      id: chestId,
      levelNumber: 0,
      nodeKind: 'chest',
      baseIcon: 'chest',
      difficulty: 'beginner',
      title: 'Milestone Reward Chest',
      subtitle: chestClaimed
        ? `Claimed! +${CHEST_XP_REWARD} bonus XP added to your profile.`
        : `Unlock at 50% Beginner progress to claim +${CHEST_XP_REWARD} bonus XP.`,
      targetCount: 0,
      seedShift: 0,
      unlocked: chestUnlocked,
      unlockReason: chestUnlocked
        ? null
        : 'Master at least 50% of Beginner modules to open this bonus chest.',
      laneOffset: -0.45,
    },
    {
      id: `unit-${topic}-lv4`,
      levelNumber: 4,
      nodeKind: 'quiz',
      baseIcon: 'book',
      difficulty: 'advanced',
      title: 'Level 4: Advanced Systems',
      subtitle: 'High-stakes scenarios mixing all 6 formats and hands-on labs.',
      targetCount: 18,
      seedShift: 1,
      unlocked: advUnlock.unlocked,
      unlockReason: advUnlock.reason,
      laneOffset: 0.42,
    },
    {
      id: `unit-${topic}-finale`,
      levelNumber: 5,
      nodeKind: 'quiz',
      baseIcon: 'trophy',
      difficulty: 'advanced',
      title: 'Unit Finale: Mastery Challenge',
      subtitle: 'Full 20-question championship mixing every concept and quiz type.',
      targetCount: 20,
      seedShift: 3,
      unlocked: intUnlock.unlocked,
      unlockReason: intUnlock.unlocked
        ? null
        : `Complete ${MAP_INTERMEDIATE_UNLOCK_PERCENT}% of Beginner modules to unlock the Unit Finale.`,
      laneOffset: 0.56,
    },
  ];

  let nextAssigned = false;

  return specs.map((spec) => {
    if (spec.nodeKind === 'chest') {
      const status: LearningNodeStatus = chestClaimed
        ? 'mastered'
        : !spec.unlocked
          ? 'locked'
          : !nextAssigned
            ? ((nextAssigned = true), 'next')
            : 'available';
      return {
        id: spec.id,
        topic,
        levelNumber: 0,
        nodeKind: 'chest',
        iconKind: 'chest',
        difficulty: spec.difficulty,
        title: spec.title,
        subtitle: spec.subtitle,
        questionCount: 0,
        items: [],
        typeBreakdown: createEmptyBreakdown(),
        completedCount: chestClaimed ? 1 : 0,
        progressPercent: chestClaimed ? 100 : Math.min(99, Math.round((begTopicPercent / 50) * 100)),
        status,
        unlockReason: spec.unlockReason,
        chestXpReward: CHEST_XP_REWARD,
        chestClaimed,
        laneOffset: spec.laneOffset,
      };
    }

    const items = buildMixedLevelDeck({
      topic,
      targetDifficulty: spec.difficulty,
      targetCount: spec.targetCount,
      seedShift: spec.seedShift,
      customQuestions,
    });
    const completedCount = items.reduce(
      (sum, it) => sum + (masteredSet.has(getCanonicalItemId(it)) ? 1 : 0),
      0
    );
    const progressPercent = calcPercent(completedCount, items.length);
    const isMastered = items.length > 0 && completedCount === items.length;

    let status: LearningNodeStatus;
    if (isMastered) {
      status = 'mastered';
    } else if (!spec.unlocked) {
      status = 'locked';
    } else if (!nextAssigned) {
      nextAssigned = true;
      status = 'next';
    } else {
      status = 'available';
    }

    return {
      id: spec.id,
      topic,
      levelNumber: spec.levelNumber,
      nodeKind: 'quiz',
      iconKind: !spec.unlocked && spec.baseIcon !== 'trophy' ? 'lock' : spec.baseIcon,
      difficulty: spec.difficulty,
      title: spec.title,
      subtitle: spec.subtitle,
      questionCount: items.length,
      items,
      typeBreakdown: computeTypeBreakdown(items),
      completedCount,
      progressPercent,
      status,
      unlockReason: spec.unlockReason,
      laneOffset: spec.laneOffset,
    };
  });
}
