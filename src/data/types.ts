export type TopicId = 'programming' | 'cybersecurity' | 'database' | 'it';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type UserRole = 'student' | 'instructor' | 'admin';
export type MultiplayerMode = 'cybersecurity' | 'programming' | 'database' | 'mixed';

export interface QuizQuestion {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  prompt: string;
  codeSnippet: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  authorId?: string;
  isCustom?: boolean;
}

export interface TopicStat {
  answered: number;
  correct: number;
  xp: number;
}

export interface TopicStatsMap {
  programming: TopicStat;
  cybersecurity: TopicStat;
  database: TopicStat;
  it: TopicStat;
}

export interface LevelStatsMap {
  beginner: TopicStat;
  intermediate: TopicStat;
  advanced: TopicStat;
}

export interface TrueFalseQuestion {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  prompt: string;
  codeSnippet?: string;
  correctAnswer: boolean;
  hint: string;
  explanation: string;
}

export interface FillBlankQuestion {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  /** Use ____ as the blank placeholder in display text */
  prompt: string;
  codeSnippet?: string;
  acceptedAnswers: string[];
  hint: string;
  explanation: string;
}

export interface EnumerationQuestion {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  prompt: string;
  codeSnippet?: string;
  /** Each item can have synonyms separated by | */
  requiredItems: string[];
  hint: string;
  explanation: string;
}

export interface CategorizeQuestion {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  prompt: string;
  categories: string[];
  items: {
    id: string;
    label: string;
    category: string;
  }[];
  hint: string;
  explanation: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  avatarColor: string;
  totalXp: number;
  level: number;
  streakDays: number;
  longestStreak: number;
  lastActiveDate: string;
  questionsAnswered: number;
  correctAnswers: number;
  multiplayerWins: number;
  multiplayerPlayed: number;
  labsCompleted: number;
  topicStats: TopicStatsMap;
  levelStats?: LevelStatsMap;
  activityDates: string[];
  unlockedBadges: string[];
  masteredItemIds?: string[];
  badgeEarnedAt?: Record<string, string>;
  school?: string;
  country?: string;
  phoneNumber?: string;
  altTabViolations?: number;
  restrictedUntil?: number;
  bio?: string;
  photoUrl?: string;
  coverPhotoUrl?: string;
  termsAcceptedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  role: UserRole;
  avatarColor: string;
  totalXp: number;
  level: number;
  streakDays: number;
  multiplayerWins: number;
  accuracy: number;
  unlockedBadgeCount: number;
  updatedAt?: unknown;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  criteria: string;
  accent: 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
  icon: 'terminal' | 'shield' | 'database' | 'flame' | 'swords' | 'bug' | 'award' | 'cpu';
}

export interface RoomSummary {
  roomCode: string;
  mode: MultiplayerMode;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'waiting' | 'active' | 'finished';
  vsBot: boolean;
}

export interface BattlePlayerState {
  id: string;
  uid: string;
  name: string;
  avatarColor: string;
  isBot: boolean;
  ready: boolean;
  score: number;
  streak: number;
  correctCount: number;
  answeredCurrent: boolean;
  lastDelta: number;
  lastCorrect: boolean | null;
  progressLabel: string;
  testsPassed: number;
  testsTotal: number;
}

export interface BattleChallengePayload {
  index: number;
  total: number;
  id: string;
  topic: TopicId;
  kind: 'code-fix' | 'sql-race' | 'cyber-triage' | 'cyber-patch';
  difficulty: Difficulty;
  title: string;
  prompt: string;
  hint: string;
  language?: string;
  starterCode?: string;
  testLabels: string[];
  packets?: {
    id: string;
    method: string;
    endpoint: string;
    payload: string;
    sourceIp: string;
  }[];
  durationMs: number;
  startedAt: number;
}

export interface BattleRoundResult {
  index: number;
  explanation: string;
  players: BattlePlayerState[];
  solutionHint: string;
}

export interface BattleRoomState {
  roomCode: string;
  mode: MultiplayerMode;
  status: 'waiting' | 'countdown' | 'active' | 'reveal' | 'finished';
  vsBot: boolean;
  players: BattlePlayerState[];
  currentChallenge: BattleChallengePayload | null;
  roundResult: BattleRoundResult | null;
  countdown: number;
  winnerUid: string | null;
  roundsTotal: number;
}
