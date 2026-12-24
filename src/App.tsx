import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthView } from './components/AuthView';
import { HomeView } from './components/HomeView';
import { InteractiveLabsView } from './components/InteractiveLabsView';
import { LeaderboardView } from './components/LeaderboardView';
import { LearningMapView } from './components/LearningMapView';
import { PrivacyPolicyView, TermsView } from './components/LegalViews';
import { LoadingScreen } from './components/LoadingScreen';
import { MultiplayerView } from './components/MultiplayerView';
import { ProfileView, type ProfileCustomizationUpdate } from './components/ProfileView';
import { QuizArena } from './components/QuizArena';
import { SettingsView } from './components/SettingsView';
import { Sidebar, type NavTab } from './components/Sidebar';
import { SpecializationModal } from './components/SpecializationModal';
import { TermsModal } from './components/TermsModal';
import { BATTLE_CHALLENGES } from './data/battleChallenges';
import { CORE_QUESTIONS } from './data/multiplayerBank';
import {
  buildSpecializationSession,
  type SpecializationTopic,
  type SpecializationTrack,
} from './data/specializations';
import type {
  BattleRoomState,
  Difficulty,
  LeaderboardEntry,
  QuizQuestion,
  TopicId,
  UserProfile,
} from './data/types';
import {
  formatRemainingCooldown,
  getAltTabPenaltyMs,
  normalizeLevelStats,
  recordBadgeTimestamps,
} from './game/adaptiveLearning';
import {
  appendActivityDate,
  BADGE_DEFINITIONS,
  calculateLevelFromXp,
  calculateStreakUpdate,
  createInitialProfile,
  evaluateUnlockedBadges,
  getUtcDateKey,
} from './game/engine';
import {
  claimDailyTaskReward,
  evaluateDailyTasks,
  loadDailyTaskSnapshot,
  recordDailyAnswer,
  recordDailyLab,
  recordDailySession,
  saveDailyTaskSnapshot,
  type DailyTaskProgressSnapshot,
  type EvaluatedDailyTask,
} from './game/dailyTasks';
import {
  addMasteredItemId,
  buildMapPracticeSession,
  getHighestUnlockedMapLevel,
  isMapLevelUnlocked,
  normalizeMasteredItemIds,
} from './game/learningMap';
import { buildQuizSession, type QuizSessionItem } from './game/quizSession';
import {
  extractLinkedProviderAccounts,
  extractLinkedProviderIds,
} from './utils/authProviders';
import {
  auth,
  ensureUserProfile,
  fetchCustomQuestions,
  formatFirestoreSaveError,
  isRejectingUnregisteredOAuth,
  recordMultiplayerMatch,
  saveUserProgressAndLeaderboard,
  signOutUser,
  subscribeLeaderboard,
  testConnection,
} from './lib/firebase';
import {
  applyPreferencesToDocument,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from './utils/preferences';

const GUEST_STORAGE_KEY = 'syntaxgrid_guest_profile_v1';
const COMPLETED_LABS_KEY = 'syntaxgrid_completed_labs_v1';
const SELECTED_LEVEL_KEY = 'syntaxgrid_selected_level_v1';
const TERMS_ACCEPTED_KEY = 'syntaxgrid_terms_accepted_v1';
const RESTRICTION_STORAGE_KEY = 'syntaxgrid_restriction_v1';
const LAB_CHALLENGE_ID_SET = new Set(BATTLE_CHALLENGES.map((c) => c.id));

interface LocalRestrictionState {
  altTabViolations: number;
  restrictedUntil: number;
}

function loadLocalRestriction(): LocalRestrictionState {
  try {
    const raw = window.localStorage.getItem(RESTRICTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalRestrictionState>;
      return {
        altTabViolations: typeof parsed.altTabViolations === 'number' && parsed.altTabViolations >= 0 ? parsed.altTabViolations : 0,
        restrictedUntil: typeof parsed.restrictedUntil === 'number' && parsed.restrictedUntil >= 0 ? parsed.restrictedUntil : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { altTabViolations: 0, restrictedUntil: 0 };
}

function saveLocalRestriction(state: LocalRestrictionState): void {
  try {
    window.localStorage.setItem(RESTRICTION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

type PendingDestination =
  | { type: 'quiz'; topic: TopicId | 'mixed'; level: Difficulty }
  | {
      type: 'map-quiz';
      topic: TopicId;
      level: Difficulty;
      nodeId?: string;
      items?: QuizSessionItem[];
      levelTitle?: string;
    }
  | { type: 'labs'; level?: Difficulty }
  | { type: 'multiplayer' }
  | { type: 'profile' };

function getTabFromPathname(): NavTab {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  if (path === '/map') return 'map';
  return 'home';
}

function syncUrlForTab(tab: NavTab): void {
  if (typeof window === 'undefined') return;
  const targetPath =
    tab === 'privacy' ? '/privacy' : tab === 'terms' ? '/terms' : tab === 'map' ? '/map' : '/';
  if (window.location.pathname !== targetPath) {
    window.history.pushState(null, '', targetPath);
  }
}

function loadTermsAcceptedAt(): string | null {
  try {
    const raw = window.localStorage.getItem(TERMS_ACCEPTED_KEY);
    if (raw && raw.trim().length > 0) return raw;
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadSelectedLevel(): Difficulty {
  try {
    const raw = window.localStorage.getItem(SELECTED_LEVEL_KEY);
    if (raw === 'beginner' || raw === 'intermediate' || raw === 'advanced') return raw;
  } catch {
    // ignore storage errors
  }
  return 'beginner';
}

function loadGuestProfile(): UserProfile {
  const localRestriction = loadLocalRestriction();
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && parsed.topicStats && typeof parsed.totalXp === 'number') {
        const base = createInitialProfile({ uid: 'guest', email: '', displayName: parsed.displayName || 'Guest Learner' });
        return {
          ...base,
          ...parsed,
          uid: 'guest',
          role: 'student',
          levelStats: normalizeLevelStats(parsed.levelStats),
          masteredItemIds: normalizeMasteredItemIds(parsed.masteredItemIds),
          altTabViolations: Math.max(parsed.altTabViolations ?? 0, localRestriction.altTabViolations),
          restrictedUntil: Math.max(parsed.restrictedUntil ?? 0, localRestriction.restrictedUntil),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const initial = createInitialProfile({ uid: 'guest', email: '', displayName: 'Guest Learner' });
  return {
    ...initial,
    masteredItemIds: [],
    altTabViolations: localRestriction.altTabViolations,
    restrictedUntil: localRestriction.restrictedUntil,
  };
}

function loadCompletedLabs(): string[] {
  try {
    const raw = window.localStorage.getItem(COMPLETED_LABS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string');
    }
  } catch {
    // ignore
  }
  return [];
}



export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() => getTabFromPathname());
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [selectedLevel, setSelectedLevel] = useState<Difficulty>(() => loadSelectedLevel());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [minBootDone, setMinBootDone] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authGateNotice, setAuthGateNotice] = useState<string | null>(null);
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [linkedProviderAccounts, setLinkedProviderAccounts] = useState<Record<string, string>>({});
  const [specializationTopic, setSpecializationTopic] = useState<SpecializationTopic | null>(null);

  const [termsAcceptedAt, setTermsAcceptedAt] = useState<string | null>(() => loadTermsAcceptedAt());

  const [profile, setProfile] = useState<UserProfile>(() => loadGuestProfile());
  const [dailySnapshot, setDailySnapshot] = useState<DailyTaskProgressSnapshot>(() =>
    loadDailyTaskSnapshot('guest', getUtcDateKey())
  );
  const [guestCompletedLabIds, setGuestCompletedLabIds] = useState<string[]>(() => loadCompletedLabs());
  const [customQuestions, setCustomQuestions] = useState<QuizQuestion[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  // Quiz session state (mixes MCQs + hands-on coding/cyber/SQL challenges)
  const [mapTopic, setMapTopic] = useState<TopicId>('programming');
  const [quizTopic, setQuizTopic] = useState<TopicId | 'mixed'>('mixed');
  const [quizTitle, setQuizTitle] = useState<string | undefined>(undefined);
  const [quizItems, setQuizItems] = useState<QuizSessionItem[]>([]);
  const [quizRunKey, setQuizRunKey] = useState(0);

  const saveTimerRef = useRef<number | null>(null);
  const dirtySaveRef = useRef(false);
  const inFlightSaveRef = useRef<Promise<{ ok: boolean; error?: string }> | null>(null);
  const hydratingRef = useRef<{ uid: string; promise: Promise<boolean> } | null>(null);
  const latestProfileRef = useRef<UserProfile>(profile);
  latestProfileRef.current = profile;
  const customQuestionsRef = useRef<QuizQuestion[]>(customQuestions);
  customQuestionsRef.current = customQuestions;
  const pendingDestRef = useRef<PendingDestination | null>(null);
  const authUserRef = useRef<User | null>(null);
  authUserRef.current = authUser;

  const isAuthenticated = Boolean(authUser);
  const activeDailyUid = authUser?.uid || 'guest';
  const dailyTasks = useMemo(
    () => evaluateDailyTasks(dailySnapshot, getUtcDateKey()),
    [dailySnapshot]
  );

  useEffect(() => {
    setDailySnapshot(loadDailyTaskSnapshot(activeDailyUid, getUtcDateKey()));
  }, [activeDailyUid]);

  const completedLabIds = useMemo(() => {
    if (!isAuthenticated) return guestCompletedLabIds;
    return normalizeMasteredItemIds(profile.masteredItemIds).filter((id) => LAB_CHALLENGE_ID_SET.has(id));
  }, [isAuthenticated, guestCompletedLabIds, profile.masteredItemIds]);
  const termsAccepted = Boolean(termsAcceptedAt);
  const isPublicLegalRoute = activeTab === 'privacy' || activeTab === 'terms';
  const booting = (!authReady || !minBootDone) && !isPublicLegalRoute;

  const allQuestions = useMemo(
    () => [...CORE_QUESTIONS, ...customQuestions],
    [customQuestions]
  );

  // Brief branded IT loading screen + safety fallback so boot never stalls
  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinBootDone(true), 450);
    const maxTimer = window.setTimeout(() => setAuthReady(true), 3000);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  // Startup connection check & custom questions load
  useEffect(() => {
    void testConnection();
    void fetchCustomQuestions().then(setCustomQuestions);
  }, []);

  // Apply saved UI preferences (reduce motion, layout density)
  useEffect(() => {
    applyPreferencesToDocument(preferences);
  }, [preferences]);

  // Support browser back/forward for /privacy and /terms
  useEffect(() => {
    const onPopState = () => {
      setActiveTab(getTabFromPathname());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshLinkedProviders = useCallback((extraProviderId?: string | null) => {
    const current = auth.currentUser;
    setLinkedProviders(current ? extractLinkedProviderIds(current.providerData, extraProviderId) : []);
    setLinkedProviderAccounts(current ? extractLinkedProviderAccounts(current.providerData) : {});
  }, []);

  const handleSelectLevel = useCallback(
    (level: Difficulty) => {
      const mastered = normalizeMasteredItemIds(latestProfileRef.current.masteredItemIds);
      const safeLevel = isMapLevelUnlocked(level, mastered, customQuestions)
        ? level
        : getHighestUnlockedMapLevel(mastered, customQuestions);
      setSelectedLevel(safeLevel);
      try {
        window.localStorage.setItem(SELECTED_LEVEL_KEY, safeLevel);
      } catch {
        // ignore storage errors
      }
      setPreferences((prev) => {
        if (prev.defaultLevel === safeLevel) return prev;
        const next = { ...prev, defaultLevel: safeLevel };
        savePreferences(next);
        return next;
      });
    },
    [customQuestions]
  );

  const handleUpdatePreferences = useCallback(
    (next: UserPreferences) => {
      const mastered = normalizeMasteredItemIds(latestProfileRef.current.masteredItemIds);
      const safeLevel = isMapLevelUnlocked(next.defaultLevel, mastered, customQuestions)
        ? next.defaultLevel
        : getHighestUnlockedMapLevel(mastered, customQuestions);
      const normalized = { ...next, defaultLevel: safeLevel };
      setPreferences(normalized);
      savePreferences(normalized);
      setSelectedLevel(safeLevel);
      try {
        window.localStorage.setItem(SELECTED_LEVEL_KEY, safeLevel);
      } catch {
        // ignore storage errors
      }
    },
    [customQuestions]
  );

  const handleResetLabHistory = useCallback(() => {
    setGuestCompletedLabIds([]);
    try {
      window.localStorage.removeItem(COMPLETED_LABS_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const goToTab = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    syncUrlForTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openMap = useCallback(
    (topic?: TopicId) => {
      if (topic) setMapTopic(topic);
      goToTab('map');
    },
    [goToTab]
  );

  const launchQuizDirect = useCallback(
    (topic: TopicId | 'mixed', levelOverride?: Difficulty) => {
      const mastered = normalizeMasteredItemIds(latestProfileRef.current.masteredItemIds);
      const requested = levelOverride ?? selectedLevel;
      const targetLevel = isMapLevelUnlocked(requested, mastered, customQuestions)
        ? requested
        : getHighestUnlockedMapLevel(mastered, customQuestions);
      handleSelectLevel(targetLevel);
      setQuizTopic(topic);
      setQuizTitle(undefined);
      setQuizItems(buildQuizSession(allQuestions, topic, 8, targetLevel));
      setQuizRunKey((k) => k + 1);
      goToTab('quiz');
    },
    [allQuestions, customQuestions, selectedLevel, handleSelectLevel, goToTab]
  );

  const launchMapQuizDirect = useCallback(
    (
      topic: TopicId,
      level: Difficulty,
      nodeId?: string,
      itemsOverride?: QuizSessionItem[],
      levelTitle?: string
    ) => {
      const mastered = normalizeMasteredItemIds(latestProfileRef.current.masteredItemIds);
      const targetLevel = isMapLevelUnlocked(level, mastered, customQuestions)
        ? level
        : getHighestUnlockedMapLevel(mastered, customQuestions);
      handleSelectLevel(targetLevel);
      setMapTopic(topic);
      setQuizTopic(topic);
      setQuizTitle(levelTitle);
      setQuizItems(
        itemsOverride && itemsOverride.length > 0 && targetLevel === level
          ? itemsOverride
          : buildMapPracticeSession({
              topic,
              level: targetLevel,
              masteredItemIds: mastered,
              startNodeId: targetLevel === level ? nodeId : undefined,
              customQuestions,
              maxItems: 16,
            })
      );
      setQuizRunKey((k) => k + 1);
      goToTab('quiz');
    },
    [customQuestions, handleSelectLevel, goToTab]
  );

  const resumePendingDestination = useCallback(() => {
    const pending = pendingDestRef.current;
    pendingDestRef.current = null;
    setAuthGateNotice(null);
    if (!pending) {
      goToTab('home');
      return;
    }
    if (pending.type === 'quiz') {
      launchQuizDirect(pending.topic, pending.level);
    } else if (pending.type === 'map-quiz') {
      launchMapQuizDirect(pending.topic, pending.level, pending.nodeId, pending.items, pending.levelTitle);
    } else if (pending.type === 'labs') {
      if (pending.level) handleSelectLevel(pending.level);
      goToTab('labs');
    } else if (pending.type === 'profile') {
      goToTab('profile');
    } else {
      goToTab('multiplayer');
    }
  }, [launchQuizDirect, launchMapQuizDirect, handleSelectLevel, goToTab]);

  const openAuthView = useCallback(
    (mode: 'signin' | 'signup' = 'signin', notice: string | null = null) => {
      setAuthMode(mode);
      setAuthGateNotice(notice);
      goToTab('auth');
    },
    [goToTab]
  );

  // Coalesced cloud save runner so concurrent writes never race or drop the latest state
  const flushSave = useCallback(
    async (profileOverride?: UserProfile): Promise<{ ok: boolean; error?: string }> => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (profileOverride) {
        latestProfileRef.current = profileOverride;
      }

      const currentAuth = auth.currentUser;
      const target = latestProfileRef.current;

      if (!currentAuth) {
        dirtySaveRef.current = false;
        try {
          window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ ...target, uid: 'guest' }));
        } catch {
          // ignore storage errors
        }
        return { ok: true };
      }

      if (target.uid !== currentAuth.uid) {
        const msg = 'Your account is still syncing. Please wait a moment and try again.';
        setSaveError(msg);
        return { ok: false, error: msg };
      }

      dirtySaveRef.current = true;
      if (inFlightSaveRef.current) {
        return inFlightSaveRef.current;
      }

      const run = (async (): Promise<{ ok: boolean; error?: string }> => {
        setIsSaving(true);
        let lastResult: { ok: boolean; error?: string } = { ok: true };
        try {
          while (dirtySaveRef.current) {
            const activeUser = auth.currentUser;
            const snapshot = latestProfileRef.current;
            if (!activeUser || snapshot.uid !== activeUser.uid) {
              dirtySaveRef.current = false;
              break;
            }
            dirtySaveRef.current = false;
            try {
              await saveUserProgressAndLeaderboard(snapshot);
              setSaveError(null);
              lastResult = { ok: true };
            } catch (err) {
              const message = formatFirestoreSaveError(err);
              setSaveError(message);
              lastResult = { ok: false, error: message };
              break;
            }
          }
          return lastResult;
        } finally {
          inFlightSaveRef.current = null;
          setIsSaving(false);
        }
      })();

      inFlightSaveRef.current = run;
      return run;
    },
    []
  );

  // Flush any pending save if the user switches away, refreshes, or closes the tab
  useEffect(() => {
    const handleFlushOnExit = () => {
      if (dirtySaveRef.current || saveTimerRef.current !== null) {
        void flushSave();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleFlushOnExit();
      }
    };
    window.addEventListener('pagehide', handleFlushOnExit);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handleFlushOnExit);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flushSave]);

  const hydrateAuthenticatedUser = useCallback(
    async (user: User, shouldResumePending = false, extraProviderId?: string | null): Promise<boolean> => {
      if (hydratingRef.current?.uid === user.uid) {
        const ok = await hydratingRef.current.promise;
        if (ok && shouldResumePending && pendingDestRef.current) {
          resumePendingDestination();
        }
        return ok;
      }

      const promise = (async (): Promise<boolean> => {
        try {
          const loaded = await ensureUserProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            emailVerified: user.emailVerified,
          });
          const localRestriction = loadLocalRestriction();
          const mergedViolations = Math.max(loaded.altTabViolations ?? 0, localRestriction.altTabViolations);
          const mergedRestrictedUntil = Math.max(loaded.restrictedUntil ?? 0, localRestriction.restrictedUntil);
          saveLocalRestriction({ altTabViolations: mergedViolations, restrictedUntil: mergedRestrictedUntil });
          const normalizedLevelStats = normalizeLevelStats(loaded.levelStats);
          const normalizedMastered = normalizeMasteredItemIds(loaded.masteredItemIds);
          const acceptedAt = loadTermsAcceptedAt();
          const mergedProfile: UserProfile = {
            ...loaded,
            levelStats: normalizedLevelStats,
            masteredItemIds: normalizedMastered,
            altTabViolations: mergedViolations,
            restrictedUntil: mergedRestrictedUntil,
            termsAcceptedAt: loaded.termsAcceptedAt || acceptedAt || undefined,
          };

          // Commit authenticated user + loaded profile together so saves never run against a guest profile
          latestProfileRef.current = mergedProfile;
          setAuthUser(user);
          setLinkedProviders(extractLinkedProviderIds(user.providerData, extraProviderId));
          setLinkedProviderAccounts(extractLinkedProviderAccounts(user.providerData));
          setProfile(mergedProfile);
          setSaveError(null);

          const currentLevel = loadSelectedLevel();
          if (!isMapLevelUnlocked(currentLevel, normalizedMastered, customQuestionsRef.current)) {
            const safeLevel = getHighestUnlockedMapLevel(normalizedMastered, customQuestionsRef.current);
            setSelectedLevel(safeLevel);
            try {
              window.localStorage.setItem(SELECTED_LEVEL_KEY, safeLevel);
            } catch {
              // ignore
            }
          }

          if (
            (acceptedAt && !loaded.termsAcceptedAt) ||
            mergedViolations !== (loaded.altTabViolations ?? 0) ||
            mergedRestrictedUntil !== (loaded.restrictedUntil ?? 0)
          ) {
            void flushSave(mergedProfile);
          }
          if (loaded.termsAcceptedAt && !acceptedAt) {
            setTermsAcceptedAt(loaded.termsAcceptedAt);
            try {
              window.localStorage.setItem(TERMS_ACCEPTED_KEY, loaded.termsAcceptedAt);
            } catch {
              // ignore
            }
          }
          setAuthError(null);
          return true;
        } catch (err) {
          setAuthError(formatFirestoreSaveError(err));
          return false;
        } finally {
          if (hydratingRef.current?.uid === user.uid) {
            hydratingRef.current = null;
          }
        }
      })();

      hydratingRef.current = { uid: user.uid, promise };
      const ok = await promise;
      if (ok && shouldResumePending && pendingDestRef.current) {
        resumePendingDestination();
      }
      return ok;
    },
    [flushSave, resumePendingDestination]
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (isRejectingUnregisteredOAuth()) return;
      const wasSignedOut = !authUserRef.current;
      if (user) {
        await hydrateAuthenticatedUser(user, wasSignedOut);
      } else {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        dirtySaveRef.current = false;
        setSaveError(null);
        setAuthUser(null);
        setLinkedProviders([]);
        setLinkedProviderAccounts({});
        const guest = loadGuestProfile();
        setProfile(guest);
        latestProfileRef.current = guest;
        const currentLevel = loadSelectedLevel();
        const guestMastered = normalizeMasteredItemIds(guest.masteredItemIds);
        if (!isMapLevelUnlocked(currentLevel, guestMastered, customQuestionsRef.current)) {
          const safeLevel = getHighestUnlockedMapLevel(guestMastered, customQuestionsRef.current);
          setSelectedLevel(safeLevel);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateAuthenticatedUser]);

  // Real-time public leaderboard listener
  useEffect(() => {
    setLeaderboardLoading(true);
    const unsub = subscribeLeaderboard(
      (entries) => {
        setLeaderboard(entries);
        setLeaderboardLoading(false);
        setLeaderboardError(null);
      },
      (msg) => {
        setLeaderboardError(msg);
        setLeaderboardLoading(false);
      }
    );
    return unsub;
  }, []);

  // Support ?autostart=1 while respecting the sign-in gate
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const targetLevel = loadSelectedLevel();
      if (auth.currentUser) {
        setQuizTopic('mixed');
        setQuizItems(buildQuizSession(CORE_QUESTIONS, 'mixed', 6, targetLevel));
        setActiveTab('quiz');
      } else {
        pendingDestRef.current = { type: 'quiz', topic: 'mixed', level: targetLevel };
        openAuthView('signin', 'Sign in or create an account to start the Quiz.');
      }
    }
  }, [openAuthView]);

  // Mirror state on body for testing clarity
  useEffect(() => {
    document.body.dataset.state = booting
      ? 'loading'
      : !termsAccepted && !isPublicLegalRoute
        ? 'terms'
        : activeTab;
  }, [activeTab, booting, termsAccepted, isPublicLegalRoute]);

  // Persist profile helper (immediate coalesced Firestore save for signed-in users, localStorage for guests)
  const persistProfile = useCallback(
    (next: UserProfile, immediate = true): Promise<{ ok: boolean; error?: string }> => {
      latestProfileRef.current = next;
      if (!auth.currentUser) {
        try {
          window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ ...next, uid: 'guest' }));
        } catch {
          // ignore
        }
        return Promise.resolve({ ok: true });
      }
      dirtySaveRef.current = true;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (immediate) {
        return flushSave(next);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushSave();
      }, 300);
      return Promise.resolve({ ok: true });
    },
    [flushSave]
  );

  const handleAcceptTerms = useCallback(() => {
    const timestamp = new Date().toISOString();
    setTermsAcceptedAt(timestamp);
    try {
      window.localStorage.setItem(TERMS_ACCEPTED_KEY, timestamp);
    } catch {
      // ignore storage errors
    }
    const updated: UserProfile = { ...latestProfileRef.current, termsAcceptedAt: timestamp };
    latestProfileRef.current = updated;
    setProfile(updated);
    void persistProfile(updated, true);
  }, [persistProfile]);

  const handleSignIn = useCallback(() => {
    pendingDestRef.current = null;
    openAuthView('signin', null);
  }, [openAuthView]);

  const handleSignOut = async () => {
    pendingDestRef.current = null;
    setAuthGateNotice(null);
    if (auth.currentUser && (dirtySaveRef.current || saveTimerRef.current !== null || inFlightSaveRef.current)) {
      await flushSave();
    }
    setSaveError(null);
    setAuthError(null);
    await signOutUser();
    setActiveTab('home');
  };

  const openProtectedProfile = useCallback(() => {
    if (!isAuthenticated) {
      pendingDestRef.current = { type: 'profile' };
      openAuthView('signin', 'Sign in or create an account to view and customize your Profile.');
      return;
    }
    goToTab('profile');
  }, [isAuthenticated, openAuthView, goToTab]);

  const handleAltTabViolation = useCallback((): { violations: number; restrictedUntil: number } => {
    const prev = latestProfileRef.current;
    const violations = (prev.altTabViolations ?? 0) + 1;
    const penaltyMs = getAltTabPenaltyMs(violations);
    const restrictedUntil =
      penaltyMs > 0 ? Math.max(prev.restrictedUntil ?? 0, Date.now() + penaltyMs) : (prev.restrictedUntil ?? 0);
    saveLocalRestriction({ altTabViolations: violations, restrictedUntil });
    const updated: UserProfile = {
      ...prev,
      altTabViolations: violations,
      restrictedUntil,
    };
    latestProfileRef.current = updated;
    setProfile(updated);
    void persistProfile(updated, true);
    return { violations, restrictedUntil };
  }, [persistProfile]);

  const checkRestrictionBlocked = useCallback((): boolean => {
    const until = latestProfileRef.current.restrictedUntil ?? 0;
    const now = Date.now();
    if (until > now) {
      setAuthError(
        `Quiz and Multiplayer are restricted due to tab switching. Try again in ${formatRemainingCooldown(until, now)}.`
      );
      goToTab('home');
      return true;
    }
    return false;
  }, [goToTab]);

  const openProtectedLabs = useCallback(
    (level?: Difficulty) => {
      if (!isAuthenticated) {
        pendingDestRef.current = { type: 'labs', level };
        openAuthView('signin', 'Sign in or create an account to enter the Interactive Labs.');
        return;
      }
      if (level) handleSelectLevel(level);
      goToTab('labs');
    },
    [isAuthenticated, openAuthView, handleSelectLevel, goToTab]
  );

  const openProtectedMultiplayer = useCallback(() => {
    if (!isAuthenticated) {
      pendingDestRef.current = { type: 'multiplayer' };
      openAuthView('signin', 'Sign in or create an account to join Multiplayer Battles.');
      return;
    }
    if (checkRestrictionBlocked()) return;
    goToTab('multiplayer');
  }, [isAuthenticated, openAuthView, checkRestrictionBlocked, goToTab]);

  const startQuiz = useCallback(
    (topic: TopicId | 'mixed', levelOverride?: Difficulty) => {
      const targetLevel = levelOverride ?? selectedLevel;
      if (!isAuthenticated) {
        pendingDestRef.current = { type: 'quiz', topic, level: targetLevel };
        openAuthView('signin', 'Sign in or create an account to take the Quiz.');
        return;
      }
      if (checkRestrictionBlocked()) return;
      launchQuizDirect(topic, levelOverride);
    },
    [isAuthenticated, selectedLevel, openAuthView, checkRestrictionBlocked, launchQuizDirect]
  );

  const handleStartSpecialization = useCallback(
    (track: SpecializationTrack, level: Difficulty) => {
      setSpecializationTopic(null);
      if (!isAuthenticated) {
        pendingDestRef.current = { type: 'quiz', topic: track.topic, level };
        openAuthView('signin', `Sign in or create an account to practice ${track.name}.`);
        return;
      }
      if (checkRestrictionBlocked()) return;
      const mastered = normalizeMasteredItemIds(latestProfileRef.current.masteredItemIds);
      const targetLevel = isMapLevelUnlocked(level, mastered, customQuestions)
        ? level
        : getHighestUnlockedMapLevel(mastered, customQuestions);
      handleSelectLevel(targetLevel);
      setQuizTopic(track.topic);
      setQuizTitle(`${track.name} · ${targetLevel[0].toUpperCase()}${targetLevel.slice(1)} Focus`);
      setQuizItems(buildSpecializationSession(track.id, targetLevel, 12));
      setQuizRunKey((k) => k + 1);
      goToTab('quiz');
    },
    [isAuthenticated, customQuestions, openAuthView, checkRestrictionBlocked, handleSelectLevel, goToTab]
  );

  const handleStartMapNode = useCallback(
    ({
      topic,
      level,
      nodeId,
      items,
      levelTitle,
    }: {
      topic: TopicId;
      level: Difficulty;
      nodeId?: string;
      items?: QuizSessionItem[];
      levelTitle?: string;
    }) => {
      if (!isAuthenticated) {
        pendingDestRef.current = { type: 'map-quiz', topic, level, nodeId, items, levelTitle };
        openAuthView('signin', 'Sign in or create an account to practice this Learning Map level.');
        return;
      }
      if (checkRestrictionBlocked()) return;
      launchMapQuizDirect(topic, level, nodeId, items, levelTitle);
    },
    [isAuthenticated, openAuthView, checkRestrictionBlocked, launchMapQuizDirect]
  );

  const handleClaimChest = useCallback(
    ({ chestId, xpReward }: { topic: TopicId; chestId: string; xpReward: number }) => {
      if (!isAuthenticated) {
        openAuthView('signin', 'Sign in to claim milestone chest bonus XP.');
        return;
      }
      const prev = latestProfileRef.current;
      const normalized = normalizeMasteredItemIds(prev.masteredItemIds);
      if (normalized.includes(chestId)) return;
      const safeXp = Math.max(0, Math.min(300, Math.floor(xpReward)));
      const today = getUtcDateKey();
      const streak = calculateStreakUpdate(prev.lastActiveDate, prev.streakDays, prev.longestStreak, today);
      const totalXp = prev.totalXp + safeXp;
      const candidate: UserProfile = {
        ...prev,
        totalXp,
        level: calculateLevelFromXp(totalXp).level,
        streakDays: streak.streakDays,
        longestStreak: streak.longestStreak,
        lastActiveDate: streak.lastActiveDate,
        masteredItemIds: addMasteredItemId(normalized, chestId),
        activityDates: appendActivityDate(prev.activityDates, today),
      };
      const nextBadges = evaluateUnlockedBadges(candidate);
      const finalProfile: UserProfile = {
        ...candidate,
        unlockedBadges: nextBadges,
        badgeEarnedAt: recordBadgeTimestamps(prev.badgeEarnedAt, nextBadges),
      };
      latestProfileRef.current = finalProfile;
      setProfile(finalProfile);
      void persistProfile(finalProfile, true);
    },
    [isAuthenticated, openAuthView, persistProfile]
  );

  const handleStartDailyTask = useCallback(
    (task: EvaluatedDailyTask) => {
      if (task.kind === 'lab') {
        openProtectedLabs();
        return;
      }
      if (task.kind === 'topic' && task.focusTopic) {
        startQuiz(task.focusTopic, selectedLevel);
        return;
      }
      startQuiz('mixed', selectedLevel);
    },
    [openProtectedLabs, startQuiz, selectedLevel]
  );

  const handleClaimDailyTask = useCallback(
    (taskId: string) => {
      const today = getUtcDateKey();
      const uidKey = auth.currentUser?.uid || 'guest';
      const currentSnap = loadDailyTaskSnapshot(uidKey, today);
      const { snapshot: nextSnap, xpAwarded } = claimDailyTaskReward(currentSnap, taskId, today);
      if (xpAwarded <= 0) return;

      saveDailyTaskSnapshot(uidKey, nextSnap);
      setDailySnapshot(nextSnap);

      const prev = latestProfileRef.current;
      const streak = calculateStreakUpdate(prev.lastActiveDate, prev.streakDays, prev.longestStreak, today);
      const totalXp = prev.totalXp + xpAwarded;
      const candidate: UserProfile = {
        ...prev,
        totalXp,
        level: calculateLevelFromXp(totalXp).level,
        streakDays: streak.streakDays,
        longestStreak: streak.longestStreak,
        lastActiveDate: streak.lastActiveDate,
        activityDates: appendActivityDate(prev.activityDates, today),
      };
      const nextBadges = evaluateUnlockedBadges(candidate);
      const finalProfile: UserProfile = {
        ...candidate,
        unlockedBadges: nextBadges,
        badgeEarnedAt: recordBadgeTimestamps(prev.badgeEarnedAt, nextBadges),
      };
      latestProfileRef.current = finalProfile;
      setProfile(finalProfile);
      void persistProfile(finalProfile, true);
    },
    [persistProfile]
  );

  const handleNavigate = useCallback(
    (tab: NavTab) => {
      if (tab === 'labs') {
        openProtectedLabs();
        return;
      }
      if (tab === 'multiplayer') {
        openProtectedMultiplayer();
        return;
      }
      if (tab === 'quiz') {
        startQuiz('mixed');
        return;
      }
      if (tab === 'profile') {
        openProtectedProfile();
        return;
      }
      if (tab === 'auth') {
        handleSignIn();
        return;
      }
      setAuthGateNotice(null);
      goToTab(tab);
    },
    [openProtectedLabs, openProtectedMultiplayer, startQuiz, openProtectedProfile, handleSignIn, goToTab]
  );

  const handleRecordAnswer = useCallback(
    ({
      itemId,
      topic,
      difficulty,
      isCorrect,
      xp,
    }: {
      itemId: string;
      topic: TopicId;
      difficulty: Difficulty;
      isCorrect: boolean;
      xp: number;
    }): string[] => {
      const prev = latestProfileRef.current;
      const today = getUtcDateKey();
      const streak = calculateStreakUpdate(prev.lastActiveDate, prev.streakDays, prev.longestStreak, today);
      const totalXp = prev.totalXp + xp;
      const levelInfo = calculateLevelFromXp(totalXp);
      const prevTopic = prev.topicStats[topic];
      const topicStats = {
        ...prev.topicStats,
        [topic]: {
          answered: prevTopic.answered + 1,
          correct: prevTopic.correct + (isCorrect ? 1 : 0),
          xp: prevTopic.xp + xp,
        },
      };
      const currentLevelStats = normalizeLevelStats(prev.levelStats);
      const prevDiff = currentLevelStats[difficulty];
      const levelStats = {
        ...currentLevelStats,
        [difficulty]: {
          answered: prevDiff.answered + 1,
          correct: prevDiff.correct + (isCorrect ? 1 : 0),
          xp: prevDiff.xp + xp,
        },
      };
      const masteredItemIds = isCorrect
        ? addMasteredItemId(prev.masteredItemIds, itemId)
        : normalizeMasteredItemIds(prev.masteredItemIds);
      const candidate: UserProfile = {
        ...prev,
        totalXp,
        level: levelInfo.level,
        streakDays: streak.streakDays,
        longestStreak: streak.longestStreak,
        lastActiveDate: streak.lastActiveDate,
        questionsAnswered: prev.questionsAnswered + 1,
        correctAnswers: prev.correctAnswers + (isCorrect ? 1 : 0),
        topicStats,
        levelStats,
        masteredItemIds,
        activityDates: appendActivityDate(prev.activityDates, today),
      };
      const nextBadges = evaluateUnlockedBadges(candidate);
      const newIds = nextBadges.filter((id) => !prev.unlockedBadges.includes(id));
      const unlockedTitles = newIds
        .map((id) => BADGE_DEFINITIONS.find((b) => b.id === id)?.title)
        .filter((t): t is string => Boolean(t));
      const finalProfile: UserProfile = {
        ...candidate,
        unlockedBadges: nextBadges,
        badgeEarnedAt: recordBadgeTimestamps(prev.badgeEarnedAt, nextBadges),
      };
      latestProfileRef.current = finalProfile;
      setProfile(finalProfile);
      void persistProfile(finalProfile, true);
      const uidKey = auth.currentUser?.uid || 'guest';
      setDailySnapshot((prevSnap) => {
        const nextSnap = recordDailyAnswer(prevSnap, { topic, isCorrect }, today);
        saveDailyTaskSnapshot(uidKey, nextSnap);
        return nextSnap;
      });
      return unlockedTitles;
    },
    [persistProfile]
  );

  const handleCompleteLab = useCallback(
    (labId: string, xp: number) => {
      if (!auth.currentUser) {
        setGuestCompletedLabIds((prev) => {
          if (prev.includes(labId)) return prev;
          const next = [...prev, labId];
          try {
            window.localStorage.setItem(COMPLETED_LABS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      const prev = latestProfileRef.current;
      const alreadyMastered = normalizeMasteredItemIds(prev.masteredItemIds).includes(labId);
      if (alreadyMastered) return;
      const today = getUtcDateKey();
      const streak = calculateStreakUpdate(prev.lastActiveDate, prev.streakDays, prev.longestStreak, today);
      const totalXp = prev.totalXp + xp;
      const candidate: UserProfile = {
        ...prev,
        totalXp,
        level: calculateLevelFromXp(totalXp).level,
        streakDays: streak.streakDays,
        longestStreak: streak.longestStreak,
        lastActiveDate: streak.lastActiveDate,
        labsCompleted: prev.labsCompleted + 1,
        masteredItemIds: addMasteredItemId(prev.masteredItemIds, labId),
        activityDates: appendActivityDate(prev.activityDates, today),
      };
      const nextBadges = evaluateUnlockedBadges(candidate);
      const finalProfile: UserProfile = {
        ...candidate,
        unlockedBadges: nextBadges,
        badgeEarnedAt: recordBadgeTimestamps(prev.badgeEarnedAt, nextBadges),
      };
      latestProfileRef.current = finalProfile;
      setProfile(finalProfile);
      void persistProfile(finalProfile, true);
      const uidKey = auth.currentUser?.uid || 'guest';
      setDailySnapshot((prevSnap) => {
        const nextSnap = recordDailyLab(prevSnap, today);
        saveDailyTaskSnapshot(uidKey, nextSnap);
        return nextSnap;
      });
    },
    [persistProfile]
  );

  const handleMultiplayerFinished = useCallback(
    ({
      roomState,
      didWin,
      xpEarned,
    }: {
      roomState: BattleRoomState;
      didWin: boolean;
      xpEarned: number;
      playerScore: number;
    }) => {
      const prev = latestProfileRef.current;
      const today = getUtcDateKey();
      const streak = calculateStreakUpdate(prev.lastActiveDate, prev.streakDays, prev.longestStreak, today);
      const totalXp = prev.totalXp + xpEarned;
      const candidate: UserProfile = {
        ...prev,
        totalXp,
        level: calculateLevelFromXp(totalXp).level,
        streakDays: streak.streakDays,
        longestStreak: streak.longestStreak,
        lastActiveDate: streak.lastActiveDate,
        multiplayerPlayed: prev.multiplayerPlayed + 1,
        multiplayerWins: prev.multiplayerWins + (didWin ? 1 : 0),
        activityDates: appendActivityDate(prev.activityDates, today),
      };
      const nextBadges = evaluateUnlockedBadges(candidate);
      const finalProfile: UserProfile = {
        ...candidate,
        unlockedBadges: nextBadges,
        badgeEarnedAt: recordBadgeTimestamps(prev.badgeEarnedAt, nextBadges),
      };
      latestProfileRef.current = finalProfile;
      setProfile(finalProfile);
      void persistProfile(finalProfile, true);

      if (auth.currentUser && roomState.players.length >= 2) {
        const p1 = roomState.players[0];
        const p2 = roomState.players[1];
        void recordMultiplayerMatch({
          mode: roomState.mode,
          roomCode: roomState.roomCode,
          winnerUid: roomState.winnerUid ?? 'tie',
          player1Uid: p1.uid,
          player1Name: p1.name,
          player1Score: p1.score,
          player2Uid: p2.uid,
          player2Name: p2.name,
          player2Score: p2.score,
          roundsPlayed: roomState.roundsTotal,
        });
      }
    },
    [persistProfile]
  );

  const handleUpdateIdentity = useCallback(
    async (update: ProfileCustomizationUpdate): Promise<{ ok: boolean; error?: string }> => {
      const prev = latestProfileRef.current;
      const updated: UserProfile = {
        ...prev,
        displayName: update.displayName,
        avatarColor: update.avatarColor,
        bio: update.bio,
        photoUrl: update.photoUrl,
        coverPhotoUrl: update.coverPhotoUrl,
        school: update.school,
        country: update.country,
        phoneNumber: update.phoneNumber,
      };
      latestProfileRef.current = updated;
      setProfile(updated);
      const result = await persistProfile(updated, true);
      if (!result.ok) {
        latestProfileRef.current = prev;
        setProfile(prev);
      }
      return result;
    },
    [persistProfile]
  );

  const refreshCustomQuestions = useCallback(() => {
    void fetchCustomQuestions().then(setCustomQuestions);
  }, []);

  if (booting) {
    return <LoadingScreen />;
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#090B0E] cyber-grid-bg text-slate-100">
      {!termsAccepted && !isPublicLegalRoute && (
        <TermsModal
          mode="gate"
          onAccept={handleAcceptTerms}
          onOpenPrivacy={() => goToTab('privacy')}
        />
      )}

      <Sidebar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        profile={profile}
        isAuthenticated={isAuthenticated}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {authError && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-rose-300 underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {saveError && isAuthenticated && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100 flex items-center justify-between gap-3"
            >
              <span>{saveError}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void flushSave()}
                  className="text-amber-200 font-semibold underline cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? 'Saving...' : 'Retry Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setSaveError(null)}
                  className="text-amber-300/80 hover:text-amber-200 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1">
          {activeTab === 'home' && (
            <HomeView
              profile={profile}
              customQuestions={customQuestions}
              dailyTasks={dailyTasks}
              isAuthenticated={isAuthenticated}
              selectedLevel={selectedLevel}
              restrictedUntil={profile.restrictedUntil ?? 0}
              onChangeLevel={handleSelectLevel}
              onStartQuiz={startQuiz}
              onOpenSpecialization={(topic) => setSpecializationTopic(topic)}
              onOpenMap={openMap}
              onOpenMultiplayer={openProtectedMultiplayer}
              onOpenLabs={openProtectedLabs}
              onStartDailyTask={handleStartDailyTask}
              onClaimDailyTask={handleClaimDailyTask}
            />
          )}

          {activeTab === 'map' && (
            <LearningMapView
              masteredItemIds={normalizeMasteredItemIds(profile.masteredItemIds)}
              customQuestions={customQuestions}
              dailyTasks={dailyTasks}
              initialTopic={mapTopic}
              onStartMapNode={handleStartMapNode}
              onClaimChest={handleClaimChest}
              onStartDailyTask={handleStartDailyTask}
              onClaimDailyTask={handleClaimDailyTask}
            />
          )}

          {activeTab === 'auth' && (
            <AuthView
              key={authMode}
              initialMode={authMode}
              gateNotice={authGateNotice}
              onSuccess={(linkedProviderId) => {
                if (auth.currentUser) {
                  void hydrateAuthenticatedUser(auth.currentUser, true, linkedProviderId);
                } else {
                  resumePendingDestination();
                }
                refreshLinkedProviders(linkedProviderId);
              }}
              onProvidersChanged={() => refreshLinkedProviders()}
              onBack={() => {
                pendingDestRef.current = null;
                setAuthGateNotice(null);
                goToTab('home');
              }}
            />
          )}

          {activeTab === 'quiz' && isAuthenticated && (
            <QuizArena
              key={quizRunKey}
              topic={quizTopic}
              level={selectedLevel}
              sessionTitle={quizTitle}
              items={quizItems}
              allQuestions={allQuestions}
              customQuestions={customQuestions}
              masteredItemIds={normalizeMasteredItemIds(profile.masteredItemIds)}
              levelStats={profile.levelStats}
              topicStats={profile.topicStats}
              altTabViolations={profile.altTabViolations ?? 0}
              restrictedUntil={profile.restrictedUntil ?? 0}
              onAltTabViolation={handleAltTabViolation}
              onRecordAnswer={handleRecordAnswer}
              onComplete={() => {
                void persistProfile(latestProfileRef.current, true);
                const today = getUtcDateKey();
                const uidKey = auth.currentUser?.uid || 'guest';
                setDailySnapshot((prevSnap) => {
                  const nextSnap = recordDailySession(prevSnap, today);
                  saveDailyTaskSnapshot(uidKey, nextSnap);
                  return nextSnap;
                });
              }}
              onExit={() => goToTab('home')}
              onOpenMap={openMap}
              onRetry={() => startQuiz(quizTopic, selectedLevel)}
              onChangeLevel={(lvl) => startQuiz(quizTopic, lvl)}
              onTrainWeakSpot={(weakTopic) => startQuiz(weakTopic, 'beginner')}
            />
          )}

          {activeTab === 'labs' && isAuthenticated && (
            <InteractiveLabsView
              selectedLevel={selectedLevel}
              masteredItemIds={normalizeMasteredItemIds(profile.masteredItemIds)}
              customQuestions={customQuestions}
              onChangeLevel={handleSelectLevel}
              completedLabIds={completedLabIds}
              onCompleteLab={handleCompleteLab}
            />
          )}

          {activeTab === 'multiplayer' && isAuthenticated && (
            <MultiplayerView
              profile={profile}
              altTabViolations={profile.altTabViolations ?? 0}
              restrictedUntil={profile.restrictedUntil ?? 0}
              onAltTabViolation={handleAltTabViolation}
              onExitRestricted={() => goToTab('home')}
              onMatchFinished={handleMultiplayerFinished}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardView
              entries={leaderboard}
              loading={leaderboardLoading}
              error={leaderboardError}
              currentUid={isAuthenticated ? profile.uid : null}
              isAuthenticated={isAuthenticated}
              onSignIn={handleSignIn}
            />
          )}

          {activeTab === 'profile' && isAuthenticated && (
            <ProfileView
              profile={profile}
              isAuthenticated={isAuthenticated}
              linkedProviders={linkedProviders}
              linkedProviderAccounts={linkedProviderAccounts}
              onProvidersChanged={refreshLinkedProviders}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onUpdateIdentity={handleUpdateIdentity}
              onStartTopic={(topic) => startQuiz(topic)}
              onOpenMap={openMap}
              customQuestions={customQuestions}
              onQuestionsChanged={refreshCustomQuestions}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              profile={profile}
              customQuestions={customQuestions}
              isAuthenticated={isAuthenticated}
              emailVerified={Boolean(authUser?.emailVerified)}
              hasPasswordProvider={linkedProviders.includes('password')}
              preferences={preferences}
              termsAcceptedAt={termsAcceptedAt}
              completedLabCount={completedLabIds.length}
              onChangePreferences={handleUpdatePreferences}
              onResetLabHistory={handleResetLabHistory}
              onOpenProfile={openProtectedProfile}
              onOpenTerms={() => goToTab('terms')}
              onOpenPrivacy={() => goToTab('privacy')}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
            />
          )}

          {activeTab === 'terms' && (
            <TermsView
              onBack={() => goToTab('home')}
              onSwitchDoc={() => goToTab('privacy')}
            />
          )}

          {activeTab === 'privacy' && (
            <PrivacyPolicyView
              onBack={() => goToTab('home')}
              onSwitchDoc={() => goToTab('terms')}
            />
          )}
        </div>

        <footer className="border-t border-[#1A2029] bg-[#090B0E]/90 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1">
              <span>SyntaxGrid — Interactive ICTE Practice & Multiplayer Arena</span>
              <span className="text-slate-700 hidden sm:inline" aria-hidden="true">·</span>
              <a
                href="https://www.facebook.com/RAGuirnaldo"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-cyan-400 transition-colors underline-offset-2 hover:underline"
              >
                ©: Ralph Alen Guirnaldo
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button type="button" onClick={() => openProtectedLabs()} className="hover:text-slate-300 cursor-pointer">
                Labs
              </button>
              <button type="button" onClick={openProtectedMultiplayer} className="hover:text-slate-300 cursor-pointer">
                Multiplayer
              </button>
              <button type="button" onClick={() => handleNavigate('leaderboard')} className="hover:text-slate-300 cursor-pointer">
                Leaderboard
              </button>
              <button type="button" onClick={() => goToTab('terms')} className="hover:text-slate-300 cursor-pointer">
                Terms
              </button>
              <button type="button" onClick={() => goToTab('privacy')} className="hover:text-slate-300 cursor-pointer">
                Privacy
              </button>
            </div>
          </div>
        </footer>
      </div>

      {specializationTopic && (
        <SpecializationModal
          topic={specializationTopic}
          selectedLevel={selectedLevel}
          masteredItemIds={normalizeMasteredItemIds(profile.masteredItemIds)}
          customQuestions={customQuestions}
          onChangeLevel={handleSelectLevel}
          onStartTrack={handleStartSpecialization}
          onStartGeneral={(topic, lvl) => {
            setSpecializationTopic(null);
            startQuiz(topic, lvl);
          }}
          onOpenMap={(topic) => {
            setSpecializationTopic(null);
            openMap(topic);
          }}
          onClose={() => setSpecializationTopic(null)}
        />
      )}
    </div>
  );
}
