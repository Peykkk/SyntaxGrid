import type { BadgeDefinition, Difficulty, TopicId, TopicStatsMap, UserProfile } from '../data/types';

export const TOPIC_META: Record<
  TopicId,
  {
    id: TopicId;
    title: string;
    shortTitle: string;
    description: string;
    accentText: string;
    accentBg: string;
    accentBar: string;
    accentBorder: string;
    imagePath: string;
  }
> = {
  programming: {
    id: 'programming',
    title: 'Programming & Algorithms',
    shortTitle: 'Programming',
    description: 'Data structures, async JS, TypeScript, Python, and debugging.',
    accentText: 'text-cyan-400',
    accentBg: 'bg-cyan-500/10',
    accentBar: 'bg-cyan-400',
    accentBorder: 'border-cyan-500/30',
    imagePath: '/src/assets/images/topic_programming_1797742900008.jpg',
  },
  cybersecurity: {
    id: 'cybersecurity',
    title: 'Cybersecurity & Defense',
    shortTitle: 'Cybersecurity',
    description: 'OWASP fixes, cryptography, session hardening, and threat triage.',
    accentText: 'text-emerald-400',
    accentBg: 'bg-emerald-500/10',
    accentBar: 'bg-emerald-400',
    accentBorder: 'border-emerald-500/30',
    imagePath: '/src/assets/images/topic_cybersecurity_1797742901868.jpg',
  },
  database: {
    id: 'database',
    title: 'Database Management',
    shortTitle: 'Databases',
    description: 'SQL joins, indexing, ACID transactions, and normalization.',
    accentText: 'text-amber-400',
    accentBg: 'bg-amber-500/10',
    accentBar: 'bg-amber-400',
    accentBorder: 'border-amber-500/30',
    imagePath: '/src/assets/images/topic_database_1797742903294.jpg',
  },
  it: {
    id: 'it',
    title: 'IT Industry & Cloud',
    shortTitle: 'IT & Cloud',
    description: 'OSI networking, CIDR, Docker, CI/CD, and observability.',
    accentText: 'text-rose-400',
    accentBg: 'bg-rose-500/10',
    accentBar: 'bg-rose-400',
    accentBorder: 'border-rose-500/30',
    imagePath: '/src/assets/images/hero_cyber_arena_1797742901162.jpg',
  },
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'first-commit',
    title: 'First Commit',
    description: 'Complete your first graded quiz question.',
    criteria: '1+ question answered',
    accent: 'cyan',
    icon: 'terminal',
  },
  {
    id: 'streak-ignition',
    title: 'Streak Ignition',
    description: 'Maintain active ICTE practice for 3 consecutive days.',
    criteria: '3-day streak',
    accent: 'amber',
    icon: 'flame',
  },
  {
    id: 'firewall-guardian',
    title: 'Firewall Guardian',
    description: 'Answer 5 Cybersecurity questions accurately.',
    criteria: '5 correct in Cybersecurity',
    accent: 'emerald',
    icon: 'shield',
  },
  {
    id: 'sql-architect',
    title: 'SQL Architect',
    description: 'Answer 5 Database Management questions accurately.',
    criteria: '5 correct in Databases',
    accent: 'amber',
    icon: 'database',
  },
  {
    id: 'bug-hunter',
    title: 'Bug Hunter',
    description: 'Answer 5 Programming questions accurately.',
    criteria: '5 correct in Programming',
    accent: 'cyan',
    icon: 'bug',
  },
  {
    id: 'lab-operator',
    title: 'Lab Operator',
    description: 'Solve at least 2 interactive simulation labs.',
    criteria: '2+ labs completed',
    accent: 'emerald',
    icon: 'cpu',
  },
  {
    id: 'arena-duelist',
    title: 'Arena Duelist',
    description: 'Claim victory in a multiplayer battle match.',
    criteria: '1+ multiplayer win',
    accent: 'rose',
    icon: 'swords',
  },
  {
    id: 'fullstack-scholar',
    title: 'Full-Stack Scholar',
    description: 'Reach Level 3 and earn 3,000+ total XP across tracks.',
    criteria: 'Level 3 (3,000 XP)',
    accent: 'violet',
    icon: 'award',
  },
];

export const AVATAR_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#38bdf8', '#a855f7'];

export function createEmptyTopicStats(): TopicStatsMap {
  return {
    programming: { answered: 0, correct: 0, xp: 0 },
    cybersecurity: { answered: 0, correct: 0, xp: 0 },
    database: { answered: 0, correct: 0, xp: 0 },
    it: { answered: 0, correct: 0, xp: 0 },
  };
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getPreviousUtcDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return getUtcDateKey(dt);
}

export function calculateStreakUpdate(
  lastActiveDate: string,
  currentStreak: number,
  longestStreak: number,
  todayKey: string = getUtcDateKey()
): { streakDays: number; longestStreak: number; lastActiveDate: string } {
  if (lastActiveDate === todayKey) {
    const safeStreak = Math.max(1, currentStreak);
    return {
      streakDays: safeStreak,
      longestStreak: Math.max(longestStreak, safeStreak),
      lastActiveDate: todayKey,
    };
  }
  const yesterdayKey = getPreviousUtcDateKey(todayKey);
  const nextStreak = lastActiveDate === yesterdayKey ? Math.max(1, currentStreak + 1) : 1;
  return {
    streakDays: nextStreak,
    longestStreak: Math.max(longestStreak, nextStreak),
    lastActiveDate: todayKey,
  };
}

export function calculateLevelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < 500) {
    const cap = level * 1000;
    if (remaining < cap) {
      return {
        level,
        currentLevelXp: remaining,
        nextLevelXp: cap,
        progressPercent: Math.round((remaining / cap) * 100),
      };
    }
    remaining -= cap;
    level++;
  }
  const maxCap = 500 * 1000;
  return {
    level: 500,
    currentLevelXp: maxCap,
    nextLevelXp: maxCap,
    progressPercent: 100,
  };
}

export function calculateAnswerXp(params: {
  isCorrect: boolean;
  difficulty: Difficulty;
  comboCount: number;
  remainingTimeRatio: number;
}): number {
  if (!params.isCorrect) return 10;
  const baseByDiff: Record<Difficulty, number> = {
    beginner: 45,
    intermediate: 65,
    advanced: 90,
  };
  const base = baseByDiff[params.difficulty];
  const speedBonus = Math.round(Math.max(0, Math.min(1, params.remainingTimeRatio)) * 25);
  const comboMultiplier = Math.min(1 + Math.max(0, params.comboCount - 1) * 0.25, 2.0);
  return Math.round((base + speedBonus) * comboMultiplier);
}

export function calculateAccuracy(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.min(correct, total) / total) * 100);
}

export function getMasteryLabel(accuracy: number, answered: number): string {
  if (answered === 0) return 'Unstarted';
  if (answered < 3) return 'Exploring';
  if (accuracy >= 85) return 'Mastered';
  if (accuracy >= 65) return 'Proficient';
  return 'Practicing';
}

export function evaluateUnlockedBadges(profile: Pick<
  UserProfile,
  'questionsAnswered' | 'streakDays' | 'longestStreak' | 'topicStats' | 'labsCompleted' | 'multiplayerWins' | 'totalXp' | 'unlockedBadges'
>): string[] {
  const earned = new Set<string>(profile.unlockedBadges);
  if (profile.questionsAnswered >= 1) earned.add('first-commit');
  if (Math.max(profile.streakDays, profile.longestStreak) >= 3) earned.add('streak-ignition');
  if (profile.topicStats.cybersecurity.correct >= 5) earned.add('firewall-guardian');
  if (profile.topicStats.database.correct >= 5) earned.add('sql-architect');
  if (profile.topicStats.programming.correct >= 5) earned.add('bug-hunter');
  if (profile.labsCompleted >= 2) earned.add('lab-operator');
  if (profile.multiplayerWins >= 1) earned.add('arena-duelist');
  if (profile.totalXp >= 3000) earned.add('fullstack-scholar');
  return Array.from(earned).slice(0, 20);
}

export function appendActivityDate(dates: string[], todayKey: string = getUtcDateKey()): string[] {
  const set = new Set(dates);
  set.add(todayKey);
  return Array.from(set).sort().slice(-30);
}

export function getLastSevenDaysKeys(today: Date = new Date()): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    dt.setUTCDate(dt.getUTCDate() - i);
    out.push({
      key: getUtcDateKey(dt),
      label: days[dt.getUTCDay()],
    });
  }
  return out;
}

export function createInitialProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  isBootstrappedAdmin?: boolean;
}): UserProfile {
  const safeName = params.displayName.trim().slice(0, 40) || 'ICTE Student';
  return {
    uid: params.uid,
    email: params.email,
    displayName: safeName.length >= 2 ? safeName : 'Student',
    role: params.isBootstrappedAdmin ? 'admin' : 'student',
    avatarColor: AVATAR_COLORS[0],
    totalXp: 0,
    level: 1,
    streakDays: 0,
    longestStreak: 0,
    lastActiveDate: '',
    questionsAnswered: 0,
    correctAnswers: 0,
    multiplayerWins: 0,
    multiplayerPlayed: 0,
    labsCompleted: 0,
    topicStats: createEmptyTopicStats(),
    levelStats: {
      beginner: { answered: 0, correct: 0, xp: 0 },
      intermediate: { answered: 0, correct: 0, xp: 0 },
      advanced: { answered: 0, correct: 0, xp: 0 },
    },
    activityDates: [],
    unlockedBadges: [],
    badgeEarnedAt: {},
    school: '',
    country: '',
    phoneNumber: '',
    altTabViolations: 0,
    restrictedUntil: 0,
  };
}
