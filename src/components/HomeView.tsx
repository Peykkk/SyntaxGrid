import { ArrowRight, Clock, Code2, Cpu, Database, Lock, Map as MapIcon, Play, Shield, Shuffle, Swords, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Difficulty, QuizQuestion, TopicId, UserProfile } from '../data/types';
import {
  analyzeWeakSpots,
  formatRemainingCooldown,
} from '../game/adaptiveLearning';
import {
  calculateLevelFromXp,
  TOPIC_META,
} from '../game/engine';
import {
  getMapLevelUnlockInfo,
  getOverallLearningProgress,
} from '../game/learningMap';
import type { EvaluatedDailyTask } from '../game/dailyTasks';
import { DIFFICULTY_LEVELS } from '../game/quizSession';
import { DailyTasksCard } from './DailyTasksCard';

interface HomeViewProps {
  profile: UserProfile;
  customQuestions: QuizQuestion[];
  dailyTasks: EvaluatedDailyTask[];
  isAuthenticated: boolean;
  selectedLevel: Difficulty;
  restrictedUntil: number;
  onChangeLevel: (level: Difficulty) => void;
  onStartQuiz: (topic: TopicId | 'mixed', level?: Difficulty) => void;
  onOpenSpecialization?: (topic: 'programming' | 'database') => void;
  onOpenMap: (topic?: TopicId) => void;
  onOpenMultiplayer: () => void;
  onOpenLabs: (level?: Difficulty) => void;
  onStartDailyTask: (task: EvaluatedDailyTask) => void;
  onClaimDailyTask: (taskId: string) => void;
}

const TOPIC_ORDER: TopicId[] = ['programming', 'cybersecurity', 'database', 'it'];

function TopicCardImage({ topicId, title, imagePath }: { topicId: TopicId; title: string; imagePath: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#11151B] via-[#0D131A] to-[#090B0E] flex items-center justify-center">
        {topicId === 'programming' && <Code2 className="w-10 h-10 text-cyan-400/70" />}
        {topicId === 'cybersecurity' && <Shield className="w-10 h-10 text-emerald-400/70" />}
        {topicId === 'database' && <Database className="w-10 h-10 text-amber-400/70" />}
        {topicId === 'it' && <Cpu className="w-10 h-10 text-rose-400/70" />}
      </div>
    );
  }

  return (
    <img
      src={imagePath}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
        topicId === 'database' ? 'brightness-[0.72] contrast-[1.08]' : ''
      }`}
    />
  );
}

export function HomeView({
  profile,
  customQuestions,
  dailyTasks,
  isAuthenticated,
  selectedLevel,
  restrictedUntil,
  onChangeLevel,
  onStartQuiz,
  onOpenSpecialization,
  onOpenMap,
  onOpenMultiplayer,
  onOpenLabs,
  onStartDailyTask,
  onClaimDailyTask,
}: HomeViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const levelInfo = calculateLevelFromXp(profile.totalXp);
  const overallProgress = getOverallLearningProgress(profile.masteredItemIds, customQuestions);
  const intermediateUnlock = getMapLevelUnlockInfo('intermediate', profile.masteredItemIds, customQuestions);
  const advancedUnlock = getMapLevelUnlockInfo('advanced', profile.masteredItemIds, customQuestions);
  const weakSpot = analyzeWeakSpots(profile.topicStats, 2).find((w) => w.accuracy < 75) ?? null;

  useEffect(() => {
    if (restrictedUntil <= nowMs) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [restrictedUntil, nowMs]);

  const isRestricted = restrictedUntil > nowMs;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      {isRestricted && (
        <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-100">
          <span className="inline-flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Quiz & Multiplayer are temporarily restricted due to repeated tab switches.</span>
          </span>
          <span className="font-mono font-bold text-rose-300 tabular-nums">
            {formatRemainingCooldown(restrictedUntil, nowMs)} left
          </span>
        </div>
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-[#232B36] bg-[#0D1117] min-h-[380px] sm:min-h-[420px] flex items-end lg:items-center">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/hero_cyber_arena_1797742901162.jpg"
            alt="SyntaxGrid cybersecurity command deck"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#090B0E] via-[#090B0E]/88 to-[#090B0E]/30"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-2xl p-6 sm:p-10 lg:p-12 space-y-5">
          <p className="text-xs font-medium tracking-wide text-cyan-400">
            ICTE Learning Arena
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400">
              {isAuthenticated ? 'Cloud profile active' : 'Guest practice mode'}
            </span>
          </p>

          <h1
            className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-50 leading-[1.05]"
            style={{ textWrap: 'balance' }}
          >
            Sharpen Your Code, Defense, and Database Skills
          </h1>

          <p className="text-base text-slate-300 leading-relaxed max-w-xl">
            Practice real SQL queries, inspect simulated network attacks, race classmates in live multiplayer duels, and track mastery across every ICTE track.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartQuiz('mixed', selectedLevel)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span className="capitalize">Start {selectedLevel} Quiz</span>
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#11151B] border border-[#2C3644] text-slate-100 font-medium text-sm hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4" />
              <span>Enter Multiplayer</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMap()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D1117]/80 border border-[#232B36] text-slate-200 font-medium text-sm hover:border-cyan-500/50 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="w-4 h-4 text-cyan-400" />
              <span>Learning Map</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-column KPI strip below hero */}
      <section aria-label="Progress summary" className="grid grid-cols-2 lg:grid-cols-4 border border-[#1E2530] rounded-xl bg-[#0F1319] divide-y lg:divide-y-0 divide-x divide-[#1E2530]">
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-400">Total XP</div>
          <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-semibold text-slate-50">
            {profile.totalXp.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {levelInfo.currentLevelXp.toLocaleString()} / {levelInfo.nextLevelXp.toLocaleString()} to next level
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-400">Current Level</div>
          <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-semibold text-cyan-400">
            Lv. {levelInfo.level}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.unlockedBadges.length} badges unlocked
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-400">Daily Streak</div>
          <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-semibold text-amber-400">
            {profile.streakDays} {profile.streakDays === 1 ? 'day' : 'days'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Best: {profile.longestStreak} {profile.longestStreak === 1 ? 'day' : 'days'}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-slate-400">Learning Progress</div>
          <div className="mt-1.5 font-mono-tabular text-2xl sm:text-3xl font-semibold text-emerald-400">
            {overallProgress.percent}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {overallProgress.completed} / {overallProgress.total} modules mastered
          </div>
        </div>
      </section>

      <DailyTasksCard
        tasks={dailyTasks}
        variant="grid"
        onStartTask={onStartDailyTask}
        onClaimTask={onClaimDailyTask}
      />

      {weakSpot && (
        <section className="rounded-xl border border-rose-500/35 bg-[#11151B] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-400">
              <Target className="w-4 h-4" />
              <span>Weak Spot Detected · {TOPIC_META[weakSpot.topic].title} ({weakSpot.accuracy}%)</span>
            </div>
            <p className="text-sm text-slate-300">{weakSpot.recommendation}</p>
          </div>
          <button
            type="button"
            onClick={() => onStartQuiz(weakSpot.topic, 'beginner')}
            className="px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-cyan-400 cursor-pointer shrink-0"
          >
            Train Weak Spot
          </button>
        </section>
      )}

      {/* Topic Tracks */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-100">
              Topic Tracks
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Progress is based on each category’s Learning Map. Reach 80% Beginner progress to unlock Intermediate, and 85% Intermediate to unlock Advanced.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Quiz difficulty level"
            className="inline-flex items-center p-1 rounded-lg bg-[#11151B] border border-[#232B36] self-start md:self-auto"
          >
            {DIFFICULTY_LEVELS.map((lvl) => {
              const unlock = getMapLevelUnlockInfo(lvl.id, profile.masteredItemIds, customQuestions);
              const activeCls =
                lvl.id === 'beginner'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : lvl.id === 'intermediate'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-rose-500 text-slate-950 font-semibold';
              return (
                <button
                  key={lvl.id}
                  type="button"
                  role="tab"
                  disabled={!unlock.unlocked}
                  title={unlock.reason ?? undefined}
                  aria-selected={selectedLevel === lvl.id}
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    !unlock.unlocked
                      ? 'text-slate-600 cursor-not-allowed'
                      : selectedLevel === lvl.id
                        ? `${activeCls} cursor-pointer`
                        : 'text-slate-400 hover:text-slate-100 cursor-pointer'
                  }`}
                >
                  {!unlock.unlocked && <Lock className="w-3.5 h-3.5" />}
                  <span>{lvl.label}</span>
                  {!unlock.unlocked && (
                    <span className="font-mono text-[10px] text-slate-500">{unlock.requiredPercent}%</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {TOPIC_ORDER.map((topicId) => {
            const meta = TOPIC_META[topicId];
            const catProgress = overallProgress.byCategory[topicId];

            return (
              <article
                key={topicId}
                className="group flex flex-col rounded-xl bg-[#11151B] border border-[#232B36] hover:border-[#344152] overflow-hidden transition-colors"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D1117]">
                  <TopicCardImage topicId={topicId} title={meta.title} imagePath={meta.imagePath} />
                  <div
                    className={`absolute inset-0 ${
                      topicId === 'database'
                        ? 'bg-gradient-to-b from-[#0D1117]/80 via-[#0D1117]/20 to-[#11151B]'
                        : 'bg-gradient-to-t from-[#11151B] via-[#11151B]/25 to-transparent'
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <div className="flex flex-col flex-1 p-5 space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-400 tabular-nums">
                      <span className={meta.accentText}>{catProgress.label}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      <span>{catProgress.completed}/{catProgress.total} modules</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold tracking-tight text-slate-100">
                      {meta.shortTitle}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {meta.description}
                    </p>
                  </div>

                  <div className="mt-auto space-y-2.5 pt-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                        <span>Progress</span>
                        <span className="text-slate-200 font-medium">{catProgress.percent}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#1C232D] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${meta.accentBar}`}
                          style={{ width: `${Math.max(catProgress.completed > 0 ? 4 : 0, catProgress.percent)}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if ((topicId === 'programming' || topicId === 'database') && onOpenSpecialization) {
                          onOpenSpecialization(topicId);
                        } else {
                          onStartQuiz(topicId, selectedLevel);
                        }
                      }}
                      className="w-full inline-flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#171C24] border border-[#26303D] text-sm font-medium text-slate-100 hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      <span>
                        {topicId === 'programming'
                          ? 'Choose Language & Start'
                          : topicId === 'database'
                            ? 'Choose Database & Start'
                            : `Start ${meta.shortTitle} Quiz`}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenMap(topicId)}
                      className="w-full text-center text-xs font-medium text-slate-400 hover:text-cyan-400 transition-colors py-1 cursor-pointer"
                    >
                      View {meta.shortTitle} Learning Map
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Labs Spotlight — Random by Level */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-100">
            Randomized Practice Labs
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            No fixed menus — pick a difficulty level to draw random code fixes, SQL queries, firewall triage, and security patches.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => onOpenLabs('beginner')}
            className="text-left p-6 rounded-xl bg-[#11151B] border border-[#232B36] hover:border-emerald-500/50 transition-colors space-y-3 cursor-pointer"
          >
            <Shuffle className="w-5 h-5 text-emerald-400" />
            <h3 className="font-display text-2xl font-bold text-slate-100">Beginner Random Lab</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Start from the basics with guided loop fixes, null guards, header hardening, and starter SQL filters.
            </p>
            <div className="text-xs font-medium text-emerald-400 pt-1 inline-flex items-center gap-1.5">
              <span>Launch Beginner Lab</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>

          <button
            type="button"
            disabled={!intermediateUnlock.unlocked}
            onClick={() => onOpenLabs('intermediate')}
            className={`text-left p-6 rounded-xl bg-[#11151B] border transition-colors space-y-3 ${
              intermediateUnlock.unlocked
                ? 'border-[#232B36] hover:border-amber-500/50 cursor-pointer'
                : 'border-[#1C222B] opacity-65 cursor-not-allowed'
            }`}
          >
            {intermediateUnlock.unlocked ? (
              <Shuffle className="w-5 h-5 text-amber-400" />
            ) : (
              <Lock className="w-5 h-5 text-slate-500" />
            )}
            <h3 className="font-display text-2xl font-bold text-slate-100">Intermediate Random Lab</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              {intermediateUnlock.unlocked
                ? 'Random mix of async bugs, SQL injection patching, session cookies, CI secrets, and GROUP BY queries.'
                : intermediateUnlock.reason}
            </p>
            <div className={`text-xs font-medium pt-1 inline-flex items-center gap-1.5 ${intermediateUnlock.unlocked ? 'text-amber-400' : 'text-slate-500'}`}>
              <span>{intermediateUnlock.unlocked ? 'Launch Intermediate Lab' : `Locked (${intermediateUnlock.currentPercent}% / 80%)`}</span>
              {intermediateUnlock.unlocked && <ArrowRight className="w-3.5 h-3.5" />}
            </div>
          </button>

          <button
            type="button"
            disabled={!advancedUnlock.unlocked}
            onClick={() => onOpenLabs('advanced')}
            className={`text-left p-6 rounded-xl bg-[#11151B] border transition-colors space-y-3 ${
              advancedUnlock.unlocked
                ? 'border-[#232B36] hover:border-rose-500/50 cursor-pointer'
                : 'border-[#1C222B] opacity-65 cursor-not-allowed'
            }`}
          >
            {advancedUnlock.unlocked ? (
              <Shuffle className="w-5 h-5 text-rose-400" />
            ) : (
              <Lock className="w-5 h-5 text-slate-500" />
            )}
            <h3 className="font-display text-2xl font-bold text-slate-100">Advanced Random Lab</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              {advancedUnlock.unlocked
                ? 'High-difficulty mix of timing-safe crypto, HSTS headers, SSRF triage, SQL JOINs, and sort comparators.'
                : advancedUnlock.reason}
            </p>
            <div className={`text-xs font-medium pt-1 inline-flex items-center gap-1.5 ${advancedUnlock.unlocked ? 'text-rose-400' : 'text-slate-500'}`}>
              <span>{advancedUnlock.unlocked ? 'Launch Advanced Lab' : `Locked (${advancedUnlock.currentPercent}% / 85%)`}</span>
              {advancedUnlock.unlocked && <ArrowRight className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>
      </section>
    </main>
  );
}
