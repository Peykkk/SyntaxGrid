import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Database,
  Lightbulb,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Difficulty, LevelStatsMap, QuizQuestion, TopicId, TopicStatsMap } from '../data/types';
import {
  analyzeWeakSpots,
  evaluateAdaptiveDifficulty,
  evaluateCategorizeAnswer,
  evaluateEnumerationAnswer,
  evaluateFillBlankAnswer,
  HINT_MISTAKE_THRESHOLD,
} from '../game/adaptiveLearning';
import type { BattleEvaluationResult, BattleSubmissionPayload } from '../game/battleEvaluator';
import { calculateAnswerXp, TOPIC_META } from '../game/engine';
import {
  getCanonicalItemId,
  getCategoryProgress,
  getMapLevelUnlockInfo,
  getOverallLearningProgress,
} from '../game/learningMap';
import {
  calculateInteractiveQuizXp,
  DIFFICULTY_LEVELS,
  getQuizItemTypeLabel,
  pickAdaptiveQuestion,
  type QuizSessionItem,
} from '../game/quizSession';
import { soundEngine } from '../game/sound';
import { useAltTabGuard } from '../hooks/useAltTabGuard';
import {
  completeServerScoringSession,
  startServerScoringSession,
  submitServerScoringAnswer,
  type ScoringSubmissionPayload,
} from '../lib/scoringClient';
import { AltTabModal } from './AltTabModal';
import { ChallengeWorkspace } from './ChallengeWorkspace';

interface QuizAnswerRecord {
  item: QuizSessionItem;
  isCorrect: boolean;
  partialRatio?: number;
  xp: number;
  title: string;
}

interface QuizArenaProps {
  topic: TopicId | 'mixed';
  level: Difficulty;
  sessionTitle?: string;
  items: QuizSessionItem[];
  allQuestions: QuizQuestion[];
  customQuestions: QuizQuestion[];
  masteredItemIds: string[];
  levelStats?: LevelStatsMap;
  topicStats: TopicStatsMap;
  altTabViolations: number;
  restrictedUntil: number;
  onAltTabViolation: () => { violations: number; restrictedUntil: number };
  onRecordAnswer: (params: {
    itemId: string;
    topic: TopicId;
    difficulty: Difficulty;
    isCorrect: boolean;
    xp: number;
  }) => string[];
  onComplete: () => void;
  onExit: () => void;
  onOpenMap: (topic?: TopicId) => void;
  onRetry: () => void;
  onChangeLevel: (level: Difficulty) => void;
  onTrainWeakSpot: (topic: TopicId) => void;
}

function getItemHint(item: QuizSessionItem): string {
  if (item.kind === 'interactive') return item.challenge.hint;
  if (item.kind === 'mcq') {
    const snippetCue = item.question.codeSnippet ? 'Review the highlighted snippet carefully. ' : '';
    return `${snippetCue}${item.question.explanation.split('.')[0]}.`;
  }
  return item.question.hint;
}

function getItemPromptTitle(item: QuizSessionItem): string {
  return item.kind === 'interactive' ? item.challenge.title : item.question.prompt;
}

function getItemExplanation(item: QuizSessionItem): string {
  return item.kind === 'interactive' ? item.challenge.explanation : item.question.explanation;
}

export function QuizArena({
  topic,
  level,
  sessionTitle,
  items: initialItems,
  allQuestions,
  customQuestions,
  masteredItemIds,
  topicStats,
  altTabViolations,
  restrictedUntil,
  onAltTabViolation,
  onRecordAnswer,
  onComplete,
  onExit,
  onOpenMap,
  onRetry,
  onChangeLevel,
  onTrainWeakSpot,
}: QuizArenaProps) {
  const [sessionItems, setSessionItems] = useState<QuizSessionItem[]>(initialItems);
  const [index, setIndex] = useState(0);

  // Per-question answer states
  const [selectedMcq, setSelectedMcq] = useState<number | null>(null);
  const [selectedTf, setSelectedTf] = useState<boolean | null>(null);
  const [fillInput, setFillInput] = useState('');
  const [fillSubmitted, setFillSubmitted] = useState<boolean | null>(null);
  const [enumInputs, setEnumInputs] = useState<string[]>([]);
  const [enumResult, setEnumResult] = useState<ReturnType<typeof evaluateEnumerationAnswer> | null>(null);
  const [catAssignments, setCatAssignments] = useState<Record<string, string>>({});
  const [catResult, setCatResult] = useState<ReturnType<typeof evaluateCategorizeAnswer> | null>(null);
  const [interactiveResult, setInteractiveResult] = useState<BattleEvaluationResult | null>(null);

  // Session progress & adaptive learning states
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [consecutiveMistakes, setConsecutiveMistakes] = useState(0);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [activeDifficulty, setActiveDifficulty] = useState<Difficulty>(level);
  const [adaptiveNotice, setAdaptiveNotice] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);

  const [history, setHistory] = useState<QuizAnswerRecord[]>([]);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [muted, setMuted] = useState(soundEngine.muted);

  // Server-verified scoring session tracking
  const [scoringSessionId, setScoringSessionId] = useState<string | null>(null);
  const [serverAcceptedIds, setServerAcceptedIds] = useState<Set<string>>(() => new Set());
  const [serverVerifiedReceipt, setServerVerifiedReceipt] = useState<string | null>(null);
  const [gradingPending, setGradingPending] = useState(false);

  // Alt-tab guard modal state
  const [warningOpen, setWarningOpen] = useState(false);
  const [localViolations, setLocalViolations] = useState(altTabViolations);
  const [localRestrictedUntil, setLocalRestrictedUntil] = useState(restrictedUntil);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const current = sessionItems[index];

  // Open a server-verified scoring session once per quiz run
  useEffect(() => {
    let active = true;
    const itemIds = initialItems.map((it) => getCanonicalItemId(it));
    if (itemIds.length === 0) return;
    void startServerScoringSession(itemIds).then((res) => {
      if (!active || !res) return;
      setScoringSessionId(res.sessionId);
      setServerAcceptedIds(new Set(res.acceptedItemIds));
    });
    return () => {
      active = false;
    };
  }, [initialItems]);

  // Reset per-question inputs whenever moving to a new item
  useEffect(() => {
    if (!current) return;
    setSelectedMcq(null);
    setSelectedTf(null);
    setFillInput('');
    setFillSubmitted(null);
    setEnumInputs(current.kind === 'enumeration' ? current.question.requiredItems.map(() => '') : []);
    setEnumResult(null);
    setCatAssignments({});
    setCatResult(null);
    setInteractiveResult(null);
    setHintOpen(false);
  }, [index, current?.id]);

  // Keep local restriction state synced with parent updates
  useEffect(() => {
    setLocalViolations(altTabViolations);
    setLocalRestrictedUntil(restrictedUntil);
  }, [altTabViolations, restrictedUntil]);

  // Countdown tick while restricted modal is open
  useEffect(() => {
    if (localRestrictedUntil <= nowMs) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [localRestrictedUntil, nowMs]);

  const isRestricted = localRestrictedUntil > nowMs;
  const hintUnlocked = mistakeCount >= HINT_MISTAKE_THRESHOLD;

  // Alt-tab detection only during active, unfinished quiz
  useAltTabGuard({
    active: !finished && !isRestricted && sessionItems.length > 0,
    onViolation: () => {
      const next = onAltTabViolation();
      setLocalViolations(next.violations);
      setLocalRestrictedUntil(next.restrictedUntil);
      setNowMs(Date.now());
      setWarningOpen(true);
    },
  });

  const isAnswered = useMemo(() => {
    if (!current) return false;
    switch (current.kind) {
      case 'mcq':
        return selectedMcq !== null;
      case 'true-false':
        return selectedTf !== null;
      case 'fill-blank':
        return fillSubmitted !== null;
      case 'enumeration':
        return enumResult !== null;
      case 'categorize':
        return catResult !== null;
      case 'interactive':
        return interactiveResult !== null;
    }
  }, [current, selectedMcq, selectedTf, fillSubmitted, enumResult, catResult, interactiveResult]);

  const currentWasCorrect = useMemo(() => {
    if (!current || !isAnswered) return false;
    switch (current.kind) {
      case 'mcq':
        return selectedMcq === current.question.correctIndex;
      case 'true-false':
        return selectedTf === current.question.correctAnswer;
      case 'fill-blank':
        return Boolean(fillSubmitted);
      case 'enumeration':
        return Boolean(enumResult?.passed);
      case 'categorize':
        return Boolean(catResult?.passed);
      case 'interactive':
        return Boolean(interactiveResult?.passed);
    }
  }, [current, isAnswered, selectedMcq, selectedTf, fillSubmitted, enumResult, catResult, interactiveResult]);

  const applyAdaptiveStep = useCallback(
    (isCorrect: boolean) => {
      const nextMistakes = isCorrect ? 0 : consecutiveMistakes + 1;
      const nextCorrect = isCorrect ? consecutiveCorrect + 1 : 0;
      setConsecutiveMistakes(nextMistakes);
      setConsecutiveCorrect(nextCorrect);

      const decision = evaluateAdaptiveDifficulty({
        currentDifficulty: activeDifficulty,
        baseDifficulty: level,
        consecutiveMistakes: nextMistakes,
        consecutiveCorrect: nextCorrect,
      });

      if (decision.reason === 'step-down') {
        setActiveDifficulty(decision.nextDifficulty);
        setConsecutiveMistakes(0);
        setAdaptiveNotice(
          `Adaptive Learning stepped down the next question to ${decision.nextDifficulty} so you can rebuild confidence.`
        );
        // Replace upcoming unseen question with a simpler tier item
        if (index + 1 < sessionItems.length) {
          const usedIds = new Set(
            sessionItems.map((it) => (it.kind === 'interactive' ? it.challenge.id : it.question.id))
          );
          const replacement = pickAdaptiveQuestion(
            allQuestions,
            topic,
            decision.nextDifficulty,
            usedIds
          );
          if (replacement) {
            setSessionItems((prev) => {
              const copy = [...prev];
              copy[index + 1] = replacement;
              return copy;
            });
          }
        }
      } else if (decision.reason === 'step-up') {
        setActiveDifficulty(decision.nextDifficulty);
        setConsecutiveCorrect(0);
        setAdaptiveNotice(
          `Nice recovery! Adaptive Learning stepped back up to ${decision.nextDifficulty}.`
        );
      }
    },
    [activeDifficulty, allQuestions, consecutiveCorrect, consecutiveMistakes, index, level, sessionItems, topic]
  );

  const recordOutcome = useCallback(
    (entry: QuizAnswerRecord) => {
      const nextCombo = entry.isCorrect ? combo + 1 : 0;
      setCombo(nextCombo);
      setBestCombo((prev) => Math.max(prev, nextCombo));
      setXpEarned((prev) => prev + entry.xp);
      if (entry.isCorrect) {
        setCorrectCount((prev) => prev + 1);
        soundEngine.playCorrect(nextCombo);
      } else {
        setMistakeCount((prev) => prev + 1);
        soundEngine.playWrong();
      }
      setHistory((prev) => [...prev, entry]);
      const badges = onRecordAnswer({
        itemId: getCanonicalItemId(entry.item),
        topic: entry.item.topic,
        difficulty: entry.item.difficulty,
        isCorrect: entry.isCorrect,
        xp: entry.xp,
      });
      if (badges.length > 0) {
        setNewlyUnlockedBadges((prev) => Array.from(new Set([...prev, ...badges])));
      }
      applyAdaptiveStep(entry.isCorrect);
    },
    [combo, onRecordAnswer, applyAdaptiveStep]
  );

  const gradeViaServerIfAvailable = useCallback(
    async (item: QuizSessionItem, response: ScoringSubmissionPayload) => {
      const canonicalId = getCanonicalItemId(item);
      if (!scoringSessionId || !serverAcceptedIds.has(canonicalId)) return null;
      setGradingPending(true);
      try {
        return await submitServerScoringAnswer({
          sessionId: scoringSessionId,
          itemId: canonicalId,
          response,
        });
      } finally {
        setGradingPending(false);
      }
    },
    [scoringSessionId, serverAcceptedIds]
  );

  const commitMcqAnswer = useCallback(
    async (optionIndex: number) => {
      if (isAnswered || gradingPending || !current || current.kind !== 'mcq' || finished) return;
      const serverRes = await gradeViaServerIfAvailable(current, { optionIndex });
      const isCorrect = serverRes ? serverRes.isCorrect : optionIndex === current.question.correctIndex;
      const xp = serverRes
        ? serverRes.xpAwarded
        : calculateAnswerXp({
            isCorrect,
            difficulty: current.difficulty,
            comboCount: Math.max(1, isCorrect ? combo + 1 : 0),
            remainingTimeRatio: 0,
          });
      setSelectedMcq(optionIndex);
      recordOutcome({
        item: current,
        isCorrect,
        xp,
        title: current.question.prompt,
      });
    },
    [combo, current, finished, gradeViaServerIfAvailable, gradingPending, isAnswered, recordOutcome]
  );

  const commitTfAnswer = useCallback(
    async (choice: boolean) => {
      if (isAnswered || gradingPending || !current || current.kind !== 'true-false' || finished) return;
      const serverRes = await gradeViaServerIfAvailable(current, { choice });
      const isCorrect = serverRes ? serverRes.isCorrect : choice === current.question.correctAnswer;
      const xp = serverRes
        ? serverRes.xpAwarded
        : calculateAnswerXp({
            isCorrect,
            difficulty: current.difficulty,
            comboCount: Math.max(1, isCorrect ? combo + 1 : 0),
            remainingTimeRatio: 0,
          });
      setSelectedTf(choice);
      recordOutcome({
        item: current,
        isCorrect,
        xp,
        title: current.question.prompt,
      });
    },
    [combo, current, finished, gradeViaServerIfAvailable, gradingPending, isAnswered, recordOutcome]
  );

  const submitFillBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnswered || gradingPending || !current || current.kind !== 'fill-blank' || !fillInput.trim()) return;
    const serverRes = await gradeViaServerIfAvailable(current, { text: fillInput });
    const isCorrect = serverRes ? serverRes.isCorrect : evaluateFillBlankAnswer(current.question, fillInput);
    const xp = serverRes
      ? serverRes.xpAwarded
      : calculateAnswerXp({
          isCorrect,
          difficulty: current.difficulty,
          comboCount: Math.max(1, isCorrect ? combo + 1 : 0),
          remainingTimeRatio: 0,
        });
    setFillSubmitted(isCorrect);
    recordOutcome({
      item: current,
      isCorrect,
      xp,
      title: current.question.prompt,
    });
  };

  const submitEnumeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnswered || gradingPending || !current || current.kind !== 'enumeration') return;
    const localRes = evaluateEnumerationAnswer(current.question, enumInputs);
    const serverRes = await gradeViaServerIfAvailable(current, { entries: enumInputs });
    const passed = serverRes ? serverRes.isCorrect : localRes.passed;
    const ratio = serverRes ? serverRes.partialRatio : localRes.ratio;
    const xp = serverRes
      ? serverRes.xpAwarded
      : calculateInteractiveQuizXp({
          ratio,
          passed,
          difficulty: current.difficulty,
          comboCount: Math.max(1, passed ? combo + 1 : 0),
          remainingTimeRatio: 0,
        });
    setEnumResult({
      ...localRes,
      passed,
      ratio,
      missingItems: serverRes?.missingItems ?? localRes.missingItems,
    });
    recordOutcome({
      item: current,
      isCorrect: passed,
      partialRatio: ratio,
      xp,
      title: current.question.prompt,
    });
  };

  const submitCategorize = async () => {
    if (isAnswered || gradingPending || !current || current.kind !== 'categorize') return;
    const localRes = evaluateCategorizeAnswer(current.question, catAssignments);
    const serverRes = await gradeViaServerIfAvailable(current, { assignments: catAssignments });
    const passed = serverRes ? serverRes.isCorrect : localRes.passed;
    const ratio = serverRes ? serverRes.partialRatio : localRes.ratio;
    const xp = serverRes
      ? serverRes.xpAwarded
      : calculateInteractiveQuizXp({
          ratio,
          passed,
          difficulty: current.difficulty,
          comboCount: Math.max(1, passed ? combo + 1 : 0),
          remainingTimeRatio: 0,
        });
    setCatResult({
      ...localRes,
      passed,
      ratio,
      results: serverRes?.categorizeResults ?? localRes.results,
    });
    recordOutcome({
      item: current,
      isCorrect: passed,
      partialRatio: ratio,
      xp,
      title: current.question.prompt,
    });
  };

  const commitInteractiveAnswer = useCallback(
    async (result: BattleEvaluationResult, payload?: BattleSubmissionPayload) => {
      if (isAnswered || gradingPending || !current || current.kind !== 'interactive' || finished) return;
      const serverRes = payload
        ? await gradeViaServerIfAvailable(current, { submission: payload })
        : null;
      const finalResult = serverRes?.interactiveResult ?? result;
      const xp = serverRes
        ? serverRes.xpAwarded
        : calculateInteractiveQuizXp({
            ratio: finalResult.ratio,
            passed: finalResult.passed,
            difficulty: current.difficulty,
            comboCount: Math.max(1, finalResult.passed ? combo + 1 : 0),
            remainingTimeRatio: 0,
          });
      setInteractiveResult(finalResult);
      recordOutcome({
        item: current,
        isCorrect: finalResult.passed,
        partialRatio: finalResult.ratio,
        xp,
        title: current.challenge.title,
      });
    },
    [combo, current, finished, gradeViaServerIfAvailable, gradingPending, isAnswered, recordOutcome]
  );

  const handleNext = useCallback(() => {
    if (index + 1 >= sessionItems.length) {
      setFinished(true);
      soundEngine.playComplete();
      if (scoringSessionId) {
        void completeServerScoringSession(scoringSessionId).then((receipt) => {
          if (receipt?.verifiedSignature) {
            setServerVerifiedReceipt(receipt.verifiedSignature);
          }
        });
      }
      onComplete();
    } else {
      setIndex(index + 1);
    }
  }, [index, sessionItems.length, scoringSessionId, onComplete]);

  // Keyboard shortcuts: 1-4 for MCQ, T/F for True-False, Enter to advance
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !current || warningOpen || isRestricted) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (current.kind === 'mcq' && !isAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        commitMcqAnswer(Number(e.key) - 1);
      } else if (current.kind === 'true-false' && !isAnswered) {
        if (e.key.toLowerCase() === 't') {
          e.preventDefault();
          commitTfAnswer(true);
        } else if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          commitTfAnswer(false);
        }
      } else if (isAnswered && e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitMcqAnswer, commitTfAnswer, current, finished, handleNext, isAnswered, isRestricted, warningOpen]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const accuracy = useMemo(
    () => (sessionItems.length > 0 ? Math.round((correctCount / sessionItems.length) * 100) : 0),
    [correctCount, sessionItems.length]
  );

  const weakSpot = useMemo(() => {
    const list = analyzeWeakSpots(topicStats, 2);
    return list[0] && list[0].accuracy < 75 ? list[0] : null;
  }, [topicStats]);

  if (sessionItems.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-slate-100">No questions available</h1>
        <button
          type="button"
          onClick={onExit}
          className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm cursor-pointer"
        >
          Back to Home
        </button>
      </main>
    );
  }

  // Session Finished Summary
  if (finished) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8" data-testid="quiz-results">
        <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-cyan-400">
              {sessionTitle || (topic === 'mixed' ? 'Mixed ICTE Quiz' : TOPIC_META[topic].title)}
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span className="capitalize text-slate-200">{level}</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">
                {serverVerifiedReceipt ? 'Server-verified score' : 'Adaptive Run'}
              </span>
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-slate-50">
              {accuracy >= 80 ? 'Strong Mastery Run' : accuracy >= 50 ? 'Solid Progress' : 'Keep Practicing'}
            </h1>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-[#1E2530] py-5">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="mt-1 font-mono-tabular text-2xl font-semibold text-slate-50">
                {correctCount}/{sessionItems.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">
                {topic === 'mixed' ? 'Map Progress' : `${TOPIC_META[topic].shortTitle} Progress`}
              </div>
              <div className="mt-1 font-mono-tabular text-2xl font-semibold text-emerald-400">
                {topic === 'mixed'
                  ? getOverallLearningProgress(masteredItemIds, customQuestions).percent
                  : getCategoryProgress(topic, masteredItemIds, customQuestions).percent}
                %
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">XP Earned</div>
              <div className="mt-1 font-mono-tabular text-2xl font-semibold text-cyan-400">
                +{xpEarned}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Best Combo</div>
              <div className="mt-1 font-mono-tabular text-2xl font-semibold text-amber-400">
                {bestCombo}x
              </div>
            </div>
          </div>

          {weakSpot && (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                  <Target className="w-3.5 h-3.5" />
                  <span>Weak Spot Detected: {TOPIC_META[weakSpot.topic].title} ({weakSpot.accuracy}%)</span>
                </div>
                <p className="text-xs text-slate-300">{weakSpot.recommendation}</p>
              </div>
              <button
                type="button"
                onClick={() => onTrainWeakSpot(weakSpot.topic)}
                className="px-3.5 py-2 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400 cursor-pointer shrink-0"
              >
                Train Weak Spot
              </button>
            </div>
          )}

          {newlyUnlockedBadges.length > 0 && (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-4 space-y-1">
              <div className="text-xs font-semibold text-amber-300">New Badges Unlocked</div>
              <div className="text-sm text-slate-200">
                {newlyUnlockedBadges.join(' · ')}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-200">Session Review</h2>
            <div className="divide-y divide-[#1E2530] border border-[#1E2530] rounded-lg overflow-hidden">
              {history.map((entry, i) => (
                <div
                  key={`${entry.item.id}-${i}`}
                  className="p-3.5 bg-[#0D1117] flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {entry.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                        </span>
                      ) : entry.partialRatio && entry.partialRatio > 0 ? (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          <XCircle className="w-3.5 h-3.5" /> Partial ({Math.round(entry.partialRatio * 100)}%)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                          <XCircle className="w-3.5 h-3.5" /> Incorrect
                        </span>
                      )}
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-cyan-400">{getQuizItemTypeLabel(entry.item)}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400">{TOPIC_META[entry.item.topic].shortTitle}</span>
                    </div>
                    <p className="text-sm text-slate-200 line-clamp-2">{entry.title}</p>
                  </div>
                  <span className="font-mono-tabular text-xs text-cyan-400 shrink-0">+{entry.xp} XP</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Switch level:</span>
              <div
                role="tablist"
                aria-label="Quiz level for next run"
                className="inline-flex items-center p-1 rounded-lg bg-[#0D1117] border border-[#232B36]"
              >
                {DIFFICULTY_LEVELS.map((lvl) => {
                  const unlock = getMapLevelUnlockInfo(lvl.id, masteredItemIds, customQuestions);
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
                      aria-selected={level === lvl.id}
                      onClick={() => onChangeLevel(lvl.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        !unlock.unlocked
                          ? 'text-slate-600 cursor-not-allowed'
                          : level === lvl.id
                            ? `${activeCls} cursor-pointer`
                            : 'text-slate-400 hover:text-slate-100 cursor-pointer'
                      }`}
                    >
                      {!unlock.unlocked && <Lock className="w-3 h-3" />}
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => onOpenMap(topic === 'mixed' ? undefined : topic)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#11151B] border border-cyan-500/40 text-cyan-300 font-medium text-sm hover:border-cyan-400 transition-colors cursor-pointer"
              >
                View Learning Map
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-200 font-medium text-sm hover:border-slate-500 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const isInteractive = current.kind === 'interactive';
  const topicMeta = TOPIC_META[current.topic];
  const progressPercent = Math.round(((index + (isAnswered ? 1 : 0)) / sessionItems.length) * 100);
  const typeLabel = getQuizItemTypeLabel(current);
  const allCategorized =
    current.kind === 'categorize' &&
    current.question.items.every((it) => Boolean(catAssignments[it.id]));

  return (
    <main
      className={`${isInteractive ? 'max-w-6xl' : hintUnlocked ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-4 sm:px-6 py-8 space-y-6 transition-all`}
      data-testid="quiz-arena"
    >
      {(warningOpen || isRestricted) && (
        <AltTabModal
          violations={localViolations}
          restrictedUntil={localRestrictedUntil}
          nowMs={nowMs}
          onDismissWarning={() => setWarningOpen(false)}
          onExitRestricted={onExit}
        />
      )}

      {/* Top Quiz HUD strip (NO timer) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit Quiz</span>
          </button>

          <div
            role="tablist"
            aria-label="Quiz difficulty level"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#11151B] border border-[#232B36]"
          >
            {DIFFICULTY_LEVELS.map((lvl) => {
              const unlock = getMapLevelUnlockInfo(lvl.id, masteredItemIds, customQuestions);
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
                  aria-selected={level === lvl.id}
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    !unlock.unlocked
                      ? 'text-slate-600 cursor-not-allowed'
                      : level === lvl.id
                        ? `${activeCls} cursor-pointer`
                        : 'text-slate-400 hover:text-slate-100 cursor-pointer'
                  }`}
                >
                  {!unlock.unlocked && <Lock className="w-3 h-3" />}
                  {lvl.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-5 text-sm tabular-nums">
          <div className="text-slate-400">
            Step <span className="text-slate-100 font-semibold font-mono">{index + 1}/{sessionItems.length}</span>
          </div>
          <div className="text-slate-400">
            Combo <span className="text-amber-400 font-semibold font-mono">{combo}x</span>
          </div>
          <div className="text-slate-400">
            XP <span className="text-cyan-400 font-semibold font-mono">+{xpEarned}</span>
          </div>
          <button
            type="button"
            onClick={toggleMute}
            className="p-2 rounded-lg border border-[#232B36] text-slate-400 hover:text-slate-100 hover:border-slate-500 cursor-pointer"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Progress bar (untimed) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="inline-flex items-center gap-2 text-slate-400">
            {current.kind === 'interactive' && (
              current.challenge.kind === 'cyber-triage' || current.challenge.kind === 'cyber-patch' ? (
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
              ) : current.challenge.kind === 'sql-race' ? (
                <Database className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Code2 className="w-3.5 h-3.5 text-cyan-400" />
              )
            )}
            <span className="font-semibold text-slate-200">{typeLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={topicMeta.accentText}>{topicMeta.shortTitle}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="capitalize">{current.difficulty}</span>
          </span>
          <span className="text-slate-400 font-mono text-[11px]">
            Untimed · Mistakes: <span className={mistakeCount >= HINT_MISTAKE_THRESHOLD ? 'text-amber-400' : 'text-slate-300'}>{mistakeCount}</span>
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#1C232D] rounded-full overflow-hidden">
          <div
            className="h-full bg-cyan-400 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Adaptive Learning Notice */}
      {adaptiveNotice && (
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-100 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{adaptiveNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setAdaptiveNotice(null)}
            className="text-cyan-300 hover:text-white cursor-pointer"
            aria-label="Dismiss adaptive notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Question Area + Optional Side Threshold Hint Panel (appears after 3 mistakes) */}
      <div className={hintUnlocked ? 'grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-5 items-start' : 'space-y-5'}>
        <div className="space-y-5 min-w-0">
          {/* INTERACTIVE CODING / CYBER / SQL */}
          {current.kind === 'interactive' && (
            <div className="space-y-5" data-testid="quiz-interactive-round">
              <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-5 sm:p-6 space-y-1.5">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
                  {current.challenge.title}
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">{current.challenge.prompt}</p>
              </section>

              <ChallengeWorkspace
                challenge={current.challenge}
                mode="quiz"
                locked={isAnswered}
                onSubmit={(res, payload) => void commitInteractiveAnswer(res, payload)}
              />
            </div>
          )}

          {/* MULTIPLE CHOICE */}
          {current.kind === 'mcq' && (
            <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-8 space-y-6">
              <h1 className="text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
                {current.question.prompt}
              </h1>

              {current.question.codeSnippet && (
                <pre className="p-4 rounded-lg bg-[#090B0E] border border-[#1E2530] overflow-x-auto text-xs sm:text-sm font-mono text-cyan-100 leading-relaxed">
                  <code>{current.question.codeSnippet}</code>
                </pre>
              )}

              <div className="grid grid-cols-1 gap-3">
                {current.question.options.map((opt, optIdx) => {
                  const isCorrectOpt = optIdx === current.question.correctIndex;
                  const isChosen = selectedMcq === optIdx;
                  let btnStyle =
                    'bg-[#0D1117] border-[#232B36] text-slate-200 hover:border-cyan-500/60 hover:bg-[#141A23]';
                  let statusIcon = null;
                  if (isAnswered) {
                    if (isCorrectOpt) {
                      btnStyle = 'bg-emerald-500/12 border-emerald-500/70 text-emerald-100';
                      statusIcon = <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
                    } else if (isChosen) {
                      btnStyle = 'bg-rose-500/12 border-rose-500/70 text-rose-100';
                      statusIcon = <XCircle className="w-4 h-4 text-rose-400 shrink-0" />;
                    } else {
                      btnStyle = 'bg-[#0B0E13] border-[#1A2029] text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => commitMcqAnswer(optIdx)}
                      className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${btnStyle} ${
                        isAnswered ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono text-xs text-slate-500 mt-0.5 shrink-0">{optIdx + 1}.</span>
                        <span className="text-sm sm:text-[15px] leading-snug break-words">{opt}</span>
                      </div>
                      {statusIcon}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* TRUE OR FALSE */}
          {current.kind === 'true-false' && (
            <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-8 space-y-6" data-testid="quiz-true-false">
              <h1 className="text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
                {current.question.prompt}
              </h1>
              <div className="grid grid-cols-2 gap-4">
                {[true, false].map((choice) => {
                  const isCorrectOpt = choice === current.question.correctAnswer;
                  const isChosen = selectedTf === choice;
                  let style =
                    'bg-[#0D1117] border-[#232B36] text-slate-100 hover:border-cyan-500/60 hover:bg-[#141A23]';
                  if (isAnswered) {
                    if (isCorrectOpt) style = 'bg-emerald-500/15 border-emerald-500/70 text-emerald-100';
                    else if (isChosen) style = 'bg-rose-500/15 border-rose-500/70 text-rose-100';
                    else style = 'bg-[#0B0E13] border-[#1A2029] text-slate-500';
                  }
                  return (
                    <button
                      key={String(choice)}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => commitTfAnswer(choice)}
                      className={`py-5 px-4 rounded-xl border text-base font-semibold transition-colors cursor-pointer disabled:cursor-default ${style}`}
                    >
                      {choice ? 'True' : 'False'}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* FILL IN THE BLANK */}
          {current.kind === 'fill-blank' && (
            <form
              onSubmit={submitFillBlank}
              className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-8 space-y-5"
              data-testid="quiz-fill-blank"
            >
              <h1 className="text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
                {current.question.prompt}
              </h1>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={fillInput}
                  disabled={isAnswered}
                  onChange={(e) => setFillInput(e.target.value)}
                  placeholder="Type your answer..."
                  aria-label="Fill in the blank answer"
                  className="flex-1 rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-4 py-2.5 text-sm text-slate-100 font-mono disabled:opacity-70"
                />
                {!isAnswered && (
                  <button
                    type="submit"
                    disabled={!fillInput.trim()}
                    className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    Check Answer
                  </button>
                )}
              </div>
              {isAnswered && !fillSubmitted && (
                <p className="text-xs text-emerald-300 font-mono">
                  Accepted answer: {current.question.acceptedAnswers[0]}
                </p>
              )}
            </form>
          )}

          {/* ENUMERATION */}
          {current.kind === 'enumeration' && (
            <form
              onSubmit={submitEnumeration}
              className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-8 space-y-5"
              data-testid="quiz-enumeration"
            >
              <div className="space-y-1">
                <h1 className="text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
                  {current.question.prompt}
                </h1>
                <p className="text-xs text-slate-400">Order does not matter. Enter one item per box.</p>
              </div>
              <div className="space-y-2.5">
                {enumInputs.map((val, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="font-mono text-xs text-slate-500 w-5 shrink-0">{i + 1}.</span>
                    <input
                      type="text"
                      value={val}
                      disabled={isAnswered}
                      onChange={(e) => {
                        const next = [...enumInputs];
                        next[i] = e.target.value;
                        setEnumInputs(next);
                      }}
                      placeholder={`Item ${i + 1}`}
                      className="flex-1 rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3.5 py-2 text-sm text-slate-100 disabled:opacity-70"
                    />
                  </div>
                ))}
              </div>
              {!isAnswered && (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer"
                >
                  Check Enumeration
                </button>
              )}
              {enumResult && enumResult.missingItems.length > 0 && (
                <p className="text-xs text-amber-300">
                  Missing: <span className="font-mono">{enumResult.missingItems.join(', ')}</span>
                </p>
              )}
            </form>
          )}

          {/* CATEGORIZE */}
          {current.kind === 'categorize' && (
            <section
              className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-8 space-y-5"
              data-testid="quiz-categorize"
            >
              <div className="space-y-1">
                <h1 className="text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
                  {current.question.prompt}
                </h1>
                <p className="text-xs text-slate-400">Assign each item to its matching category.</p>
              </div>
              <div className="space-y-3">
                {current.question.items.map((item) => {
                  const chosen = catAssignments[item.id] ?? '';
                  const isOk = catResult?.results[item.id];
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        catResult
                          ? isOk
                            ? 'bg-emerald-500/10 border-emerald-500/50'
                            : 'bg-rose-500/10 border-rose-500/50'
                          : 'bg-[#0D1117] border-[#232B36]'
                      }`}
                    >
                      <span className="text-sm font-medium text-slate-100">{item.label}</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={chosen}
                          disabled={isAnswered}
                          aria-label={`Category for ${item.label}`}
                          onChange={(e) =>
                            setCatAssignments((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="rounded-lg bg-[#090B0E] border border-[#2C3644] px-3 py-1.5 text-xs text-slate-100 disabled:opacity-75"
                        >
                          <option value="">Choose category...</option>
                          {current.question.categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        {catResult && !isOk && (
                          <span className="text-[11px] text-emerald-300 font-mono">→ {item.category}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {!isAnswered && (
                <button
                  type="button"
                  disabled={!allCategorized}
                  onClick={submitCategorize}
                  className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-45 cursor-pointer"
                >
                  Check Categories
                </button>
              )}
            </section>
          )}

          {/* Answer Feedback & Next CTA */}
          {isAnswered && (
            <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {currentWasCorrect ? (
                    <span className="text-emerald-400 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Correct Answer
                    </span>
                  ) : (
                    <span className="text-rose-400 inline-flex items-center gap-1.5">
                      <XCircle className="w-4 h-4" /> Not Quite — Keep Learning
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{getItemExplanation(current)}</p>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer shrink-0"
              >
                <span>{index + 1 >= sessionItems.length ? 'View Summary' : 'Next Question'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>
          )}
        </div>

        {/* Optional Side Threshold Hint (surfaces beside the question ONLY after 3 mistakes) */}
        {hintUnlocked && (
          <aside
            data-testid="threshold-hint-panel"
            className="rounded-xl border border-amber-500/40 bg-[#11151B] p-4 space-y-3 lg:sticky lg:top-6"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <Lightbulb className="w-4 h-4" />
                Hint Available
              </span>
              <span className="text-[11px] font-mono text-slate-500">Optional</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              You have {mistakeCount} mistakes in this session. Open a hint below if you would like a nudge—totally up to you.
            </p>
            <button
              type="button"
              onClick={() => setHintOpen((v) => !v)}
              className="w-full py-2 px-3 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-semibold hover:bg-amber-500/25 cursor-pointer"
            >
              {hintOpen ? 'Hide Hint' : 'Reveal Hint'}
            </button>
            {hintOpen && (
              <div className="rounded-lg bg-[#090B0E] border border-[#232B36] p-3 text-xs text-slate-200 leading-relaxed">
                {getItemHint(current)}
              </div>
            )}
          </aside>
        )}
      </div>

      {current.kind === 'mcq' && (
        <p className="text-center text-xs text-slate-500">
          Shortcuts: keys 1–4 to answer · Enter for next question
        </p>
      )}
      {current.kind === 'true-false' && (
        <p className="text-center text-xs text-slate-500">
          Shortcuts: T for True · F for False · Enter for next question
        </p>
      )}
      {getItemPromptTitle(current) === '' && null}
    </main>
  );
}
