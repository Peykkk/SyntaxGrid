import type { Difficulty } from '../data/types';

export interface UserPreferences {
  defaultLevel: Difficulty;
  showHintsByDefault: boolean;
  reduceMotion: boolean;
  compactLayout: boolean;
}

export const PREFERENCES_STORAGE_KEY = 'syntaxgrid_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultLevel: 'beginner',
  showHintsByDefault: false,
  reduceMotion: false,
  compactLayout: false,
};

export function sanitizePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_PREFERENCES };
  }
  const obj = raw as Partial<UserPreferences>;
  const level = obj.defaultLevel;
  return {
    defaultLevel:
      level === 'beginner' || level === 'intermediate' || level === 'advanced'
        ? level
        : DEFAULT_PREFERENCES.defaultLevel,
    showHintsByDefault: typeof obj.showHintsByDefault === 'boolean' ? obj.showHintsByDefault : false,
    reduceMotion: typeof obj.reduceMotion === 'boolean' ? obj.reduceMotion : false,
    compactLayout: typeof obj.compactLayout === 'boolean' ? obj.compactLayout : false,
  };
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (raw) {
      return sanitizePreferences(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_PREFERENCES };
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function applyPreferencesToDocument(prefs: UserPreferences): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('reduce-motion', prefs.reduceMotion);
  document.documentElement.dataset.density = prefs.compactLayout ? 'compact' : 'comfortable';
}
