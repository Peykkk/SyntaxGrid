import { ArrowRight, CheckCircle2, Code2, Database, Lock, Shield, Shuffle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BattleChallenge } from '../data/battleChallenges';
import type { Difficulty, QuizQuestion } from '../data/types';
import { getMapLevelUnlockInfo } from '../game/learningMap';
import { TOPIC_META } from '../game/engine';
import {
  DIFFICULTY_LEVELS,
  getChallengeKindLabel,
  getLabPoolByLevel,
  pickRandomLabChallenge,
} from '../game/quizSession';
import { ChallengeWorkspace } from './ChallengeWorkspace';

export type LabTab = Difficulty;

interface InteractiveLabsViewProps {
  selectedLevel: Difficulty;
  masteredItemIds: string[];
  customQuestions: QuizQuestion[];
  onChangeLevel: (level: Difficulty) => void;
  completedLabIds: string[];
  onCompleteLab: (labId: string, xp: number) => void;
}

const LEVEL_XP: Record<Difficulty, number> = {
  beginner: 75,
  intermediate: 100,
  advanced: 135,
};

const LEVEL_ACTIVE_STYLES: Record<Difficulty, string> = {
  beginner: 'bg-emerald-500 text-slate-950 font-semibold',
  intermediate: 'bg-amber-500 text-slate-950 font-semibold',
  advanced: 'bg-rose-500 text-slate-950 font-semibold',
};

const LEVEL_TEXT_STYLES: Record<Difficulty, string> = {
  beginner: 'text-emerald-400',
  intermediate: 'text-amber-400',
  advanced: 'text-rose-400',
};

export function InteractiveLabsView({
  selectedLevel,
  masteredItemIds,
  customQuestions,
  onChangeLevel,
  completedLabIds,
  onCompleteLab,
}: InteractiveLabsViewProps) {
  const [currentChallenge, setCurrentChallenge] = useState<BattleChallenge>(() =>
    pickRandomLabChallenge(selectedLevel)
  );
  const [justPassedId, setJustPassedId] = useState<string | null>(null);

  // When the user switches difficulty level, immediately deal a fresh random challenge from that tier
  useEffect(() => {
    setCurrentChallenge((prev) =>
      prev.difficulty === selectedLevel ? prev : pickRandomLabChallenge(selectedLevel)
    );
    setJustPassedId(null);
  }, [selectedLevel]);

  const handleNextRandom = useCallback(() => {
    const next = pickRandomLabChallenge(selectedLevel, currentChallenge.id);
    setCurrentChallenge(next);
    setJustPassedId(null);
  }, [selectedLevel, currentChallenge.id]);

  const levelPool = useMemo(() => getLabPoolByLevel(selectedLevel), [selectedLevel]);
  const completedInLevel = useMemo(
    () => levelPool.filter((c) => completedLabIds.includes(c.id)).length,
    [levelPool, completedLabIds]
  );

  const isCurrentCompleted = completedLabIds.includes(currentChallenge.id);
  const topicMeta = TOPIC_META[currentChallenge.topic];
  const levelMeta = DIFFICULTY_LEVELS.find((l) => l.id === selectedLevel)!;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6" data-testid="interactive-labs">
      {/* Header + Level Selector (NO fixed category tabs) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-bold tracking-tight text-slate-50">
            Randomized Practice Labs
          </h1>
          <p className="text-sm text-slate-400">
            Pick your level to draw random coding, SQL, firewall triage, and security patching challenges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Lab difficulty level"
            className="inline-flex items-center p-1 rounded-lg bg-[#11151B] border border-[#232B36]"
          >
            {DIFFICULTY_LEVELS.map((lvl) => {
              const unlock = getMapLevelUnlockInfo(lvl.id, masteredItemIds, customQuestions);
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
                        ? `${LEVEL_ACTIVE_STYLES[lvl.id]} cursor-pointer`
                        : 'text-slate-400 hover:text-slate-100 cursor-pointer'
                  }`}
                >
                  {!unlock.unlocked && <Lock className="w-3.5 h-3.5" />}
                  {lvl.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleNextRandom}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-100 text-xs sm:text-sm font-medium hover:border-cyan-500/60 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-4 h-4" />
            <span>Next Random Lab</span>
          </button>
        </div>
      </div>

      {/* Level progress strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0F1319] border border-[#1E2530] px-5 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-400">
          <span className={`font-semibold ${LEVEL_TEXT_STYLES[selectedLevel]}`}>
            {levelMeta.label} Track
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>{levelMeta.description}</span>
        </div>
        <div className="font-mono text-slate-300 tabular-nums shrink-0">
          Solved in {levelMeta.shortLabel}:{' '}
          <span className="text-slate-50 font-semibold">
            {completedInLevel}/{levelPool.length}
          </span>
        </div>
      </div>

      {/* Random Active Challenge Brief */}
      <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-5 sm:p-6 space-y-2" data-testid="random-lab-card">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex flex-wrap items-center gap-2 text-slate-400">
            {currentChallenge.kind === 'cyber-triage' || currentChallenge.kind === 'cyber-patch' ? (
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
            ) : currentChallenge.kind === 'sql-race' ? (
              <Database className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Code2 className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span className="font-semibold text-slate-200">
              {getChallengeKindLabel(currentChallenge.kind)}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={topicMeta.accentText}>{topicMeta.shortTitle}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={`capitalize font-medium ${LEVEL_TEXT_STYLES[currentChallenge.difficulty]}`}>
              {currentChallenge.difficulty}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>+{LEVEL_XP[currentChallenge.difficulty]} XP</span>
          </div>

          {isCurrentCompleted && (
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Completed
            </span>
          )}
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
          {currentChallenge.title}
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          {currentChallenge.prompt}
        </p>
      </section>

      {/* Shared Live Challenge Workspace */}
      <ChallengeWorkspace
        challenge={currentChallenge}
        mode="lab"
        onSubmit={(res) => {
          if (res.passed) {
            setJustPassedId(currentChallenge.id);
            if (!completedLabIds.includes(currentChallenge.id)) {
              onCompleteLab(currentChallenge.id, LEVEL_XP[currentChallenge.difficulty]);
            }
          }
        }}
      />

      {/* Completion banner with Next Random Lab CTA */}
      {justPassedId === currentChallenge.id && (
        <section className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              Challenge Complete
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {currentChallenge.explanation}
            </p>
          </div>
          <button
            type="button"
            onClick={handleNextRandom}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors cursor-pointer shrink-0"
          >
            <span>Next Random Lab</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}
    </main>
  );
}
