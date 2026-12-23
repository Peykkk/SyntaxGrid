import type { LevelStatsMap, TopicId, TopicStat, TopicStatsMap, UserProfile } from '../data/types';
import { calculateAccuracy } from '../game/engine';
import { normalizeMasteredItemIds } from '../game/learningMap';
import { normalizeImageUrl, sanitizeBio } from '../utils/profileMedia';

const MAX_STAT_COUNT = 100000;
const MAX_XP = 10000000;
const MAX_QUESTIONS = 200000;

function toSafeInt(value: unknown, min: number, max: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeTopicStat(raw?: Partial<TopicStat> | null): TopicStat {
  const answered = toSafeInt(raw?.answered, 0, MAX_STAT_COUNT);
  const correct = toSafeInt(raw?.correct, 0, answered);
  const xp = toSafeInt(raw?.xp, 0, MAX_XP);
  return { answered, correct, xp };
}

export function sanitizeTopicStats(raw?: Partial<TopicStatsMap> | null): TopicStatsMap {
  const topics: TopicId[] = ['programming', 'cybersecurity', 'database', 'it'];
  return {
    programming: sanitizeTopicStat(raw?.[topics[0]]),
    cybersecurity: sanitizeTopicStat(raw?.[topics[1]]),
    database: sanitizeTopicStat(raw?.[topics[2]]),
    it: sanitizeTopicStat(raw?.[topics[3]]),
  };
}

export function sanitizeLevelStats(raw?: Partial<LevelStatsMap> | null): LevelStatsMap {
  return {
    beginner: sanitizeTopicStat(raw?.beginner),
    intermediate: sanitizeTopicStat(raw?.intermediate),
    advanced: sanitizeTopicStat(raw?.advanced),
  };
}

export function sanitizeStringArray(raw: unknown, maxLen: number, maxItemLen = 64): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > maxItemLen) continue;
    out.push(trimmed);
    if (out.length >= maxLen) break;
  }
  return out;
}

export function sanitizeBadgeEarnedAt(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(out).length >= 20) break;
    if (typeof v === 'string' && v.length <= 40 && k.length > 0 && k.length <= 64) {
      out[k] = v;
    }
  }
  return out;
}

export function sanitizeDisplayName(raw: unknown): string {
  const cleaned = typeof raw === 'string' ? raw.trim().slice(0, 40) : '';
  return cleaned.length >= 2 ? cleaned : 'Student';
}

export function sanitizeAvatarColor(raw: unknown): string {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#06b6d4';
}

export function buildUserProgressPayload(profile: UserProfile) {
  const questionsAnswered = toSafeInt(profile.questionsAnswered, 0, MAX_QUESTIONS);
  const correctAnswers = toSafeInt(profile.correctAnswers, 0, questionsAnswered);
  return {
    displayName: sanitizeDisplayName(profile.displayName),
    avatarColor: sanitizeAvatarColor(profile.avatarColor),
    bio: sanitizeBio(profile.bio ?? ''),
    photoUrl: normalizeImageUrl(profile.photoUrl ?? ''),
    coverPhotoUrl: normalizeImageUrl(profile.coverPhotoUrl ?? ''),
    school: (typeof profile.school === 'string' ? profile.school : '').trim().slice(0, 120),
    country: (typeof profile.country === 'string' ? profile.country : '').trim().slice(0, 80),
    phoneNumber: (typeof profile.phoneNumber === 'string' ? profile.phoneNumber : '').trim().slice(0, 32),
    termsAcceptedAt: (typeof profile.termsAcceptedAt === 'string' ? profile.termsAcceptedAt : '').slice(0, 40),
    totalXp: toSafeInt(profile.totalXp, 0, MAX_XP),
    level: toSafeInt(profile.level, 1, 500),
    streakDays: toSafeInt(profile.streakDays, 0, 3650),
    longestStreak: toSafeInt(profile.longestStreak, 0, 3650),
    lastActiveDate: (typeof profile.lastActiveDate === 'string' ? profile.lastActiveDate : '').slice(0, 10),
    questionsAnswered,
    correctAnswers,
    multiplayerWins: toSafeInt(profile.multiplayerWins, 0, MAX_STAT_COUNT),
    multiplayerPlayed: toSafeInt(profile.multiplayerPlayed, 0, MAX_QUESTIONS),
    labsCompleted: toSafeInt(profile.labsCompleted, 0, 10000),
    topicStats: sanitizeTopicStats(profile.topicStats),
    levelStats: sanitizeLevelStats(profile.levelStats),
    activityDates: sanitizeStringArray(profile.activityDates, 30).slice(-30),
    unlockedBadges: sanitizeStringArray(profile.unlockedBadges, 20),
    masteredItemIds: normalizeMasteredItemIds(profile.masteredItemIds),
    badgeEarnedAt: sanitizeBadgeEarnedAt(profile.badgeEarnedAt),
    altTabViolations: toSafeInt(profile.altTabViolations, 0, 1000),
    restrictedUntil: toSafeInt(profile.restrictedUntil, 0, 9999999999999),
  };
}

export function buildLeaderboardPayload(profile: UserProfile) {
  const payload = buildUserProgressPayload(profile);
  return {
    uid: profile.uid,
    displayName: payload.displayName,
    role: profile.role,
    avatarColor: payload.avatarColor,
    totalXp: payload.totalXp,
    level: payload.level,
    streakDays: payload.streakDays,
    multiplayerWins: payload.multiplayerWins,
    accuracy: calculateAccuracy(payload.correctAnswers, payload.questionsAnswered),
    unlockedBadgeCount: payload.unlockedBadges.length,
  };
}

export function extractRawFirestoreError(error: unknown): { code: string; message: string } {
  const rawCode = (error as { code?: string })?.code ?? '';
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  try {
    const parsed = JSON.parse(rawMessage) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      return { code: rawCode, message: parsed.error };
    }
  } catch {
    // plain error string
  }
  return { code: rawCode, message: rawMessage };
}

export function formatFirestoreSaveError(error: unknown): string {
  const { code, message } = extractRawFirestoreError(error);
  const combined = `${code} ${message}`.toLowerCase();
  if (combined.includes('permission-denied') || combined.includes('missing or insufficient permissions')) {
    return 'Cloud save was rejected by database permissions. Sign out and sign back in, then try again.';
  }
  if (combined.includes('offline') || combined.includes('network') || combined.includes('unavailable')) {
    return 'You appear to be offline. Reconnect and click Retry Save to sync your progress.';
  }
  if (combined.includes('not-found') || combined.includes('no document to update')) {
    return 'Your account record could not be found yet. Try signing out and back in.';
  }
  if (combined.includes('unauthenticated') || combined.includes('not signed in')) {
    return 'Your session expired. Sign in again to save your changes.';
  }
  if (combined.includes('invalid-argument') || combined.includes('exceeds')) {
    return 'Some profile data could not be saved because it exceeded the allowed size or format.';
  }
  return 'Could not save your changes to the cloud. Please try again.';
}

export function isDuplicateAccountFirestoreError(error: unknown): boolean {
  const { code, message } = extractRawFirestoreError(error);
  const combined = `${code} ${message}`.toLowerCase();
  return (
    combined.includes('permission-denied') ||
    combined.includes('already-exists') ||
    combined.includes('missing or insufficient permissions')
  );
}
