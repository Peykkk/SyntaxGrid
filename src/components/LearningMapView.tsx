import {
  ArrowRight,
  Check,
  CircuitBoard,
  Code2,
  Cpu,
  Database,
  Lock,
  Network,
  Play,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Difficulty, QuizQuestion, TopicId } from '../data/types';
import type { EvaluatedDailyTask } from '../game/dailyTasks';
import { TOPIC_META } from '../game/engine';
import {
  buildTopicUnitPath,
  getMapLevelUnlockInfo,
  getOverallLearningProgress,
  TOPIC_IDS,
  type LearningMapUnitNode,
  type QuizTypeBreakdown,
} from '../game/learningMap';
import type { QuizSessionItem } from '../game/quizSession';
import { DailyTasksCard } from './DailyTasksCard';

interface LearningMapViewProps {
  masteredItemIds: string[];
  customQuestions: QuizQuestion[];
  dailyTasks: EvaluatedDailyTask[];
  initialTopic?: TopicId;
  onStartMapNode: (params: {
    topic: TopicId;
    level: Difficulty;
    nodeId?: string;
    items?: QuizSessionItem[];
    levelTitle?: string;
  }) => void;
  onClaimChest?: (params: { topic: TopicId; chestId: string; xpReward: number }) => void;
  onStartDailyTask: (task: EvaluatedDailyTask) => void;
  onClaimDailyTask: (taskId: string) => void;
}

const TYPE_LABELS: Array<{ key: keyof QuizTypeBreakdown; label: string }> = [
  { key: 'mcq', label: 'MCQ' },
  { key: 'true-false', label: 'True/False' },
  { key: 'fill-blank', label: 'Fill Blank' },
  { key: 'enumeration', label: 'Enumeration' },
  { key: 'categorize', label: 'Categorize' },
  { key: 'interactive', label: 'Hands-On Lab' },
];

interface TopicTheme {
  accentHex: string;
  glowRgba: string;
  softHex: string;
  activeFace: string;
  activeLip: string;
  activeBorder: string;
  activeShadow: string;
  ringFill: string;
  ringTrack: string;
  calloutBg: string;
  calloutBorder: string;
  calloutText: string;
  ctaCls: string;
  ctaShadow: string;
  connectorStroke: string;
  barCls: string;
  textCls: string;
  badgeBorder: string;
}

const TOPIC_THEMES: Record<TopicId, TopicTheme> = {
  programming: {
    accentHex: '#22D3EE',
    glowRgba: 'rgba(34, 211, 238, 0.28)',
    softHex: '#06B6D4',
    activeFace: 'bg-cyan-500 text-slate-950 border-cyan-300',
    activeLip: 'bg-cyan-800',
    activeBorder: 'border-cyan-400/60',
    activeShadow: 'shadow-[0_0_0_4px_rgba(34,211,238,0.18),0_14px_30px_rgba(6,182,212,0.34)]',
    ringFill: '#22D3EE',
    ringTrack: '#1E2A36',
    calloutBg: 'bg-cyan-400',
    calloutBorder: 'border-cyan-200',
    calloutText: 'text-slate-950',
    ctaCls: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
    ctaShadow: 'shadow-[0_5px_0_#0E7490]',
    connectorStroke: '#22D3EE',
    barCls: 'bg-cyan-400',
    textCls: 'text-cyan-400',
    badgeBorder: 'border-cyan-500/45',
  },
  cybersecurity: {
    accentHex: '#34D399',
    glowRgba: 'rgba(52, 211, 153, 0.26)',
    softHex: '#10B981',
    activeFace: 'bg-emerald-500 text-slate-950 border-emerald-300',
    activeLip: 'bg-emerald-800',
    activeBorder: 'border-emerald-400/60',
    activeShadow: 'shadow-[0_0_0_4px_rgba(52,211,153,0.18),0_14px_30px_rgba(16,185,129,0.32)]',
    ringFill: '#34D399',
    ringTrack: '#1B2A26',
    calloutBg: 'bg-emerald-400',
    calloutBorder: 'border-emerald-200',
    calloutText: 'text-slate-950',
    ctaCls: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
    ctaShadow: 'shadow-[0_5px_0_#047857]',
    connectorStroke: '#34D399',
    barCls: 'bg-emerald-400',
    textCls: 'text-emerald-400',
    badgeBorder: 'border-emerald-500/45',
  },
  database: {
    accentHex: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.26)',
    softHex: '#F59E0B',
    activeFace: 'bg-amber-400 text-slate-950 border-amber-200',
    activeLip: 'bg-amber-700',
    activeBorder: 'border-amber-400/60',
    activeShadow: 'shadow-[0_0_0_4px_rgba(251,191,36,0.18),0_14px_30px_rgba(245,158,11,0.30)]',
    ringFill: '#FBBF24',
    ringTrack: '#2A251B',
    calloutBg: 'bg-amber-400',
    calloutBorder: 'border-amber-200',
    calloutText: 'text-slate-950',
    ctaCls: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    ctaShadow: 'shadow-[0_5px_0_#B45309]',
    connectorStroke: '#FBBF24',
    barCls: 'bg-amber-400',
    textCls: 'text-amber-400',
    badgeBorder: 'border-amber-500/45',
  },
  it: {
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.26)',
    softHex: '#F43F5E',
    activeFace: 'bg-rose-500 text-white border-rose-300',
    activeLip: 'bg-rose-800',
    activeBorder: 'border-rose-400/60',
    activeShadow: 'shadow-[0_0_0_4px_rgba(251,113,133,0.18),0_14px_30px_rgba(244,63,94,0.30)]',
    ringFill: '#FB7185',
    ringTrack: '#2C1E25',
    calloutBg: 'bg-rose-400',
    calloutBorder: 'border-rose-200',
    calloutText: 'text-slate-950',
    ctaCls: 'bg-rose-400 hover:bg-rose-300 text-slate-950',
    ctaShadow: 'shadow-[0_5px_0_#BE123C]',
    connectorStroke: '#FB7185',
    barCls: 'bg-rose-400',
    textCls: 'text-rose-400',
    badgeBorder: 'border-rose-500/45',
  },
};

function CategoryIcon({ topic, className }: { topic: TopicId; className?: string }) {
  if (topic === 'programming') return <Code2 className={className} />;
  if (topic === 'cybersecurity') return <Shield className={className} />;
  if (topic === 'database') return <Database className={className} />;
  return <Cpu className={className} />;
}

/**
 * Renders a distinct tech-themed Lucide icon for each winding map level node.
 */
function TechNodeIcon({
  node,
  topic,
}: {
  node: LearningMapUnitNode;
  topic: TopicId;
}) {
  if (node.status === 'mastered') {
    return <Check className="w-8 h-8 stroke-[3]" />;
  }
  if (node.iconKind === 'lock') {
    return <Lock className="w-7 h-7 stroke-[2.2]" />;
  }
  if (node.iconKind === 'trophy') {
    return (
      <div className="relative w-12 h-11 flex items-center justify-center">
        <svg
          width="48"
          height="44"
          viewBox="0 0 48 44"
          fill="none"
          aria-hidden="true"
          className="absolute inset-0 opacity-85"
        >
          <path
            d="M24 2L42 12.2V31.8L24 42L6 31.8V12.2L24 2Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray="6 3"
          />
          <circle cx="24" cy="2" r="2" fill="currentColor" />
          <circle cx="24" cy="42" r="2" fill="currentColor" />
        </svg>
        <CircuitBoard className="w-6 h-6 stroke-[2]" />
      </div>
    );
  }
  if (node.levelNumber === 1) {
    return <Terminal className="w-8 h-8 stroke-[2.4]" />;
  }
  if (node.levelNumber === 2) {
    if (topic === 'programming') return <Code2 className="w-7 h-7 stroke-[2.2]" />;
    if (topic === 'cybersecurity') return <ShieldCheck className="w-7 h-7 stroke-[2.2]" />;
    if (topic === 'database') return <Database className="w-7 h-7 stroke-[2.2]" />;
    return <Server className="w-7 h-7 stroke-[2.2]" />;
  }
  if (node.levelNumber === 3) {
    return <Cpu className="w-7 h-7 stroke-[2.2]" />;
  }
  return topic === 'it' ? (
    <Network className="w-7 h-7 stroke-[2.2]" />
  ) : (
    <Workflow className="w-7 h-7 stroke-[2.2]" />
  );
}

/**
 * Custom 3D Cyber Data Vault / Encrypted Supply Crate SVG replacing the plain chest.
 */
function CyberDataVaultIcon({
  state,
  accentHex,
}: {
  state: 'locked' | 'unlocked' | 'claimed';
  accentHex: string;
}) {
  const colors =
    state === 'claimed'
      ? { top: '#059669', body: '#064E3B', base: '#022C22', trim: '#34D399', led: '#6EE7B7' }
      : state === 'unlocked'
        ? { top: '#1E293B', body: '#0F172A', base: '#090D16', trim: accentHex, led: accentHex }
        : { top: '#242D3B', body: '#18202B', base: '#10151D', trim: '#475569', led: '#334155' };

  return (
    <svg
      width="84"
      height="74"
      viewBox="0 0 84 74"
      fill="none"
      aria-hidden="true"
      className={state === 'unlocked' ? 'drop-shadow-[0_0_18px_rgba(34,211,238,0.4)]' : ''}
    >
      {/* Extruded base shadow */}
      <rect x="6" y="54" width="72" height="14" rx="5" fill={colors.base} stroke={colors.trim} strokeWidth="1.5" strokeOpacity={state === 'locked' ? 0.35 : 0.7} />
      {/* Main server vault chassis */}
      <rect x="10" y="20" width="64" height="38" rx="6" fill={colors.body} stroke={colors.trim} strokeWidth="2" />
      {/* Angled top lid hood */}
      <path
        d="M14 20L20 11H64L70 20H14Z"
        fill={colors.top}
        stroke={colors.trim}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Top glowing LED strip */}
      <rect x="28" y="14" width="28" height="3" rx="1.5" fill={colors.led} />
      {/* Side cooling vents */}
      <line x1="17" y1="30" x2="26" y2="30" stroke={colors.trim} strokeWidth="2" strokeLinecap="round" strokeOpacity={state === 'locked' ? 0.45 : 0.85} />
      <line x1="17" y1="37" x2="26" y2="37" stroke={colors.trim} strokeWidth="2" strokeLinecap="round" strokeOpacity={state === 'locked' ? 0.45 : 0.85} />
      <line x1="17" y1="44" x2="26" y2="44" stroke={colors.trim} strokeWidth="2" strokeLinecap="round" strokeOpacity={state === 'locked' ? 0.45 : 0.85} />
      <line x1="58" y1="30" x2="67" y2="30" stroke={colors.trim} strokeWidth="2" strokeLinecap="round" strokeOpacity={state === 'locked' ? 0.45 : 0.85} />
      <line x1="58" y1="37" x2="67" y2="37" stroke={colors.trim} strokeWidth="2" strokeLinecap="round" strokeOpacity={state === 'locked' ? 0.45 : 0.85} />
      <line x1="58" y1="44" x2="67" y2="44" stroke={colors.trim} strokeWidth="2" strokeLinecap="round" strokeOpacity={state === 'locked' ? 0.45 : 0.85} />
      {/* Center hex core lock */}
      <path
        d="M42 26L52 32V44L42 50L32 44V32L42 26Z"
        fill="#090B0E"
        stroke={colors.trim}
        strokeWidth="2"
      />
      <circle cx="42" cy="36.5" r="2.8" fill={colors.led} />
      <path d="M40.5 38L39.8 43H44.2L43.5 38H40.5Z" fill={colors.led} />
      {state === 'claimed' && (
        <circle cx="67" cy="14" r="9" fill="#10B981" stroke="#090B0E" strokeWidth="2.5" />
      )}
    </svg>
  );
}

/**
 * Circular outer progress ring synced to SyntaxGrid's theme accent color.
 */
function NodeProgressRing({
  percent,
  trackColor,
  fillColor,
}: {
  percent: number;
  trackColor: string;
  fillColor: string;
}) {
  const size = 114;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const visualPercent = clamped > 0 ? Math.max(12, clamped) : 22;
  const dashOffset = circumference * (1 - visualPercent / 100);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={trackColor}
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={fillColor}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-82 ${size / 2} ${size / 2})`}
        className="transition-all duration-300"
      />
    </svg>
  );
}

function getNodeVisualPalette(node: LearningMapUnitNode, isSelected: boolean, theme: TopicTheme) {
  if (node.status === 'mastered') {
    return {
      top: 'bg-emerald-500 text-slate-950 border-emerald-300',
      lip: 'bg-emerald-800',
      ringTrack: '#182A24',
      ringFill: '#34D399',
      shadow: isSelected
        ? 'shadow-[0_0_0_4px_rgba(52,211,153,0.3),0_12px_24px_rgba(0,0,0,0.45)]'
        : 'shadow-[0_10px_22px_rgba(16,185,129,0.24)]',
    };
  }
  if (node.status === 'next') {
    return {
      top: theme.activeFace,
      lip: theme.activeLip,
      ringTrack: theme.ringTrack,
      ringFill: theme.ringFill,
      shadow: theme.activeShadow,
    };
  }
  if (node.status === 'locked') {
    return {
      top: 'bg-[#1F2733] text-slate-500 border-[#2D3847]',
      lip: 'bg-[#121821]',
      ringTrack: '#1B222C',
      ringFill: '#475569',
      shadow: isSelected ? 'shadow-[0_0_0_3px_rgba(100,116,139,0.42)]' : '',
    };
  }
  return {
    top: `bg-[#151D27] text-slate-100 border-[#2C3B4E] hover:${theme.activeBorder} hover:bg-[#1B2633]`,
    lip: 'bg-[#0C1118]',
    ringTrack: theme.ringTrack,
    ringFill: theme.ringFill,
    shadow: isSelected
      ? `shadow-[0_0_0_4px_${theme.glowRgba.replace(/\s+/g, '')},0_12px_24px_rgba(0,0,0,0.5)]`
      : 'shadow-[0_8px_18px_rgba(0,0,0,0.42)]',
  };
}

/**
 * Subtle PCB circuit-board vector pattern overlay used behind the winding S-curve path.
 */
function CircuitBoardBackdrop({
  topic,
  accentHex,
  imagePath,
}: {
  topic: TopicId;
  accentHex: string;
  imagePath: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imagePath]);

  const patternId = `pcb-grid-${topic}`;

  return (
    <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none" aria-hidden="true">
      {/* Subtle topic-themed artwork */}
      {!imgFailed && (
        <img
          src={imagePath}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-[0.13] scale-105"
        />
      )}
      {/* Deep cyber gradient vignette keeping foreground nodes ultra crisp */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 52% 24%, ${accentHex}1F 0%, rgba(9,11,14,0.86) 52%, rgba(9,11,14,0.97) 100%)`,
        }}
      />
      {/* SVG PCB circuit trace tiles */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.22]" width="100%" height="100%">
        <defs>
          <pattern id={patternId} width="140" height="140" patternUnits="userSpaceOnUse">
            <path
              d="M0 30H42L56 44V82H96L114 100H140M28 140V106L46 88M104 0V36L88 52H72M0 112H24M140 28H118L108 38"
              fill="none"
              stroke={accentHex}
              strokeWidth="1.2"
              strokeOpacity="0.45"
            />
            <circle cx="42" cy="30" r="2.2" fill={accentHex} fillOpacity="0.55" />
            <circle cx="96" cy="82" r="2.5" fill="none" stroke={accentHex} strokeWidth="1.2" strokeOpacity="0.6" />
            <circle cx="46" cy="88" r="2.2" fill={accentHex} fillOpacity="0.55" />
            <circle cx="72" cy="52" r="2.5" fill="none" stroke={accentHex} strokeWidth="1.2" strokeOpacity="0.6" />
            <circle cx="108" cy="38" r="2" fill={accentHex} fillOpacity="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

export function LearningMapView({
  masteredItemIds,
  customQuestions,
  dailyTasks,
  initialTopic = 'programming',
  onStartMapNode,
  onClaimChest,
  onStartDailyTask,
  onClaimDailyTask,
}: LearningMapViewProps) {
  const [selectedTopic, setSelectedTopic] = useState<TopicId>(initialTopic);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [popoverNodeId, setPopoverNodeId] = useState<string | null>(null);
  const [chestToast, setChestToast] = useState<string | null>(null);

  const overall = useMemo(
    () => getOverallLearningProgress(masteredItemIds, customQuestions),
    [masteredItemIds, customQuestions]
  );

  const unitPath = useMemo(
    () => buildTopicUnitPath(selectedTopic, masteredItemIds, customQuestions),
    [selectedTopic, masteredItemIds, customQuestions]
  );

  const intermediateUnlock = useMemo(
    () => getMapLevelUnlockInfo('intermediate', masteredItemIds, customQuestions),
    [masteredItemIds, customQuestions]
  );
  const advancedUnlock = useMemo(
    () => getMapLevelUnlockInfo('advanced', masteredItemIds, customQuestions),
    [masteredItemIds, customQuestions]
  );

  // Auto-select the next active node whenever topic changes
  useEffect(() => {
    const nextNode = unitPath.find((n) => n.status === 'next') ?? unitPath[0];
    setSelectedNodeId(nextNode?.id ?? null);
    setPopoverNodeId(null);
    setChestToast(null);
  }, [selectedTopic]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes any open node quick-action popover
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverNodeId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedNode = useMemo(
    () => unitPath.find((n) => n.id === selectedNodeId) ?? unitPath.find((n) => n.status === 'next') ?? unitPath[0],
    [unitPath, selectedNodeId]
  );

  const activeCategory = overall.byCategory[selectedTopic];
  const activeMeta = TOPIC_META[selectedTopic];
  const theme = TOPIC_THEMES[selectedTopic];

  const handleLaunchLevel = (node: LearningMapUnitNode) => {
    if (node.status === 'locked') return;
    setPopoverNodeId(null);
    if (node.nodeKind === 'chest') {
      if (node.chestClaimed) return;
      const xpReward = node.chestXpReward ?? 150;
      onClaimChest?.({ topic: node.topic, chestId: node.id, xpReward });
      setChestToast(`Data Vault decrypted! +${xpReward} XP added to your account.`);
      return;
    }
    onStartMapNode({
      topic: node.topic,
      level: node.difficulty,
      nodeId: node.id,
      items: node.items,
      levelTitle: node.title,
    });
  };

  // Interactive click directly on a winding-path level disc:
  // First click selects & opens a floating quick-launch popover; second click on an unlocked node launches it immediately.
  const handleNodeClick = (node: LearningMapUnitNode) => {
    if (popoverNodeId === node.id && node.status !== 'locked' && !(node.nodeKind === 'chest' && node.chestClaimed)) {
      handleLaunchLevel(node);
      return;
    }
    setSelectedNodeId(node.id);
    setPopoverNodeId((prev) => (prev === node.id ? null : node.id));
  };

  // Compute SVG coordinates for the winding S-curve connectors
  const NODE_STEP = 152;
  const FIRST_Y = 108;
  const PATH_HEIGHT = FIRST_Y + (unitPath.length - 1) * NODE_STEP + 96;
  const CENTER_X = 210;
  const SWING = 104;

  const coords = unitPath.map((node, idx) => ({
    id: node.id,
    x: CENTER_X + node.laneOffset * SWING,
    y: FIRST_Y + idx * NODE_STEP,
  }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6" data-testid="learning-map-view">
      {/* Compact Header & Progress Summary */}
      <section className="rounded-xl border border-[#232B36] bg-[#11151B] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <p className={`text-xs font-medium ${theme.textCls}`}>
            Learning Map · Mixed-Format Tracks
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
            Your ICTE Progress Path
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Click any level node on the path to preview or launch 16–20 mixed questions combining Multiple Choice, True/False, Fill in the Blank, Enumeration, Categorize, and hands-on Labs.
          </p>
        </div>

        <div className="w-full lg:w-80 rounded-xl border border-[#1E2530] bg-[#0B0E13] p-5 space-y-3 shrink-0">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-xs text-slate-400">Overall Mastery</div>
              <div className="font-mono-tabular text-3xl font-bold text-slate-50 mt-0.5">
                {overall.percent}%
              </div>
            </div>
            <div className="text-right text-xs text-slate-400 tabular-nums">
              <span className="text-slate-100 font-semibold">{overall.completed}</span> / {overall.total} items
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-[#1C232D] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(overall.completed > 0 ? 3 : 0, overall.percent)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums pt-0.5">
            <span>
              Lv 3: <strong className={intermediateUnlock.unlocked ? 'text-emerald-400' : 'text-amber-300'}>{intermediateUnlock.currentPercent}%/80%</strong>
            </span>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <span>
              Lv 4: <strong className={advancedUnlock.unlocked ? 'text-emerald-400' : 'text-rose-300'}>{advancedUnlock.currentPercent}%/85%</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Topic Selector Tabs */}
      <section aria-label="Learning categories" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {TOPIC_IDS.map((topicId) => {
          const meta = TOPIC_META[topicId];
          const prog = overall.byCategory[topicId];
          const isSelected = selectedTopic === topicId;
          const tTheme = TOPIC_THEMES[topicId];
          return (
            <button
              key={topicId}
              type="button"
              onClick={() => setSelectedTopic(topicId)}
              aria-pressed={isSelected}
              className={`text-left rounded-xl border p-4 sm:p-5 space-y-2.5 transition-all cursor-pointer ${
                isSelected
                  ? `bg-[#121923] ${tTheme.activeBorder}`
                  : 'bg-[#11151B] border-[#232B36] hover:border-[#344152]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`w-8 h-8 rounded-lg ${meta.accentBg} border ${meta.accentBorder} flex items-center justify-center ${meta.accentText}`}>
                  <CategoryIcon topic={topicId} className="w-4 h-4" />
                </span>
                <span className="font-mono-tabular text-base sm:text-lg font-bold text-slate-100">
                  {prog.percent}%
                </span>
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-100 whitespace-nowrap truncate">{meta.shortTitle}</div>
                <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                  {prog.completed}/{prog.total} mastered
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#1C232D] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${meta.accentBar}`}
                  style={{ width: `${Math.max(prog.completed > 0 ? 4 : 0, prog.percent)}%` }}
                />
              </div>
            </button>
          );
        })}
      </section>

      {chestToast && (
        <div
          role="status"
          className="rounded-xl border border-cyan-400/40 bg-cyan-500/12 px-5 py-3 text-sm text-cyan-100 flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
            <span>{chestToast}</span>
          </span>
          <button
            type="button"
            onClick={() => setChestToast(null)}
            className="text-xs text-cyan-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Winding S-Curve Path + Level Inspector & Daily Tasks Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left / Center: Cyber-Themed Interactive Winding Path */}
        <div className="relative lg:col-span-7 rounded-xl border border-[#232B36] bg-[#090B0E] px-4 sm:px-8 py-7 sm:py-9 flex flex-col items-center">
          <CircuitBoardBackdrop
            topic={selectedTopic}
            accentHex={theme.accentHex}
            imagePath={activeMeta.imagePath}
          />

          <div className="relative z-10 w-full flex items-center justify-between gap-3 border-b border-white/10 pb-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
                <CategoryIcon topic={selectedTopic} className={`w-5 h-5 ${theme.textCls}`} />
                <span>{activeMeta.shortTitle} Path</span>
              </h2>
              <p className="text-xs text-slate-300/80 mt-0.5 tabular-nums">
                {activeCategory.completed} of {activeCategory.total} concepts mastered · click any node to launch
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextNode = unitPath.find((n) => n.nodeKind === 'quiz' && n.status !== 'locked') ?? unitPath[0];
                if (nextNode) handleLaunchLevel(nextNode);
              }}
              className={`hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${theme.ctaCls}`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Next</span>
            </button>
          </div>

          {/* Interactive Winding Path Canvas */}
          <div
            className="relative z-10 w-full max-w-[420px] select-none"
            style={{ height: `${PATH_HEIGHT + 24}px` }}
            data-testid="winding-map-path"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPopoverNodeId(null);
            }}
          >
            {/* Glowing circuit-trace connector curve */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox={`0 0 420 ${PATH_HEIGHT + 24}`}
              fill="none"
              aria-hidden="true"
            >
              {coords.slice(0, -1).map((pt, i) => {
                const nextPt = coords[i + 1];
                const midY = (pt.y + nextPt.y) / 2;
                const d = `M ${pt.x} ${pt.y} C ${pt.x} ${midY}, ${nextPt.x} ${midY}, ${nextPt.x} ${nextPt.y}`;
                const completedSegment = unitPath[i].status === 'mastered';
                const activeSegment = unitPath[i].status === 'next' || unitPath[i].status === 'available';
                return (
                  <path
                    key={`${pt.id}-${nextPt.id}`}
                    d={d}
                    stroke={
                      completedSegment
                        ? '#34D399'
                        : activeSegment
                          ? theme.connectorStroke
                          : '#334155'
                    }
                    strokeOpacity={completedSegment ? 0.85 : activeSegment ? 0.45 : 0.6}
                    strokeWidth={completedSegment ? '6' : '5'}
                    strokeLinecap="round"
                    strokeDasharray={completedSegment ? undefined : '9 12'}
                  />
                );
              })}
            </svg>

            {/* Tactile 3D Tech Milestone Nodes */}
            {unitPath.map((node, idx) => {
              const pt = coords[idx];
              const isSelected = selectedNode?.id === node.id;
              const isPopoverOpen = popoverNodeId === node.id;
              const isNext = node.status === 'next';
              const isLocked = node.status === 'locked';
              const hasRing = node.nodeKind !== 'chest' && (isNext || (node.progressPercent > 0 && !isLocked));
              const palette = getNodeVisualPalette(node, isSelected, theme);
              const leftPct = `${(pt.x / 420) * 100}%`;
              const popoverAlign =
                node.laneOffset > 0.25 ? 'right-0' : node.laneOffset < -0.25 ? 'left-0' : 'left-1/2 -translate-x-1/2';

              return (
                <div
                  key={node.id}
                  style={{ left: leftPct, top: `${pt.y}px` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                    isPopoverOpen ? 'z-30' : 'z-10'
                  }`}
                >
                  {/* Floating theme-matched "START" callout bubble */}
                  {isNext && node.nodeKind === 'quiz' && !isPopoverOpen && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+20px)] z-20 animate-bounce motion-reduce:animate-none">
                      <button
                        type="button"
                        onClick={() => handleLaunchLevel(node)}
                        className={`px-4 py-1.5 rounded-xl font-extrabold text-xs tracking-wider shadow-[0_8px_22px_rgba(0,0,0,0.5)] border ${theme.calloutBg} ${theme.calloutBorder} ${theme.calloutText} hover:brightness-110 transition-all cursor-pointer whitespace-nowrap`}
                      >
                        START
                      </button>
                      <span
                        aria-hidden="true"
                        className={`block w-3 h-3 rotate-45 mx-auto -mt-[7px] border-r border-b ${theme.calloutBg} ${theme.calloutBorder}`}
                      />
                    </div>
                  )}

                  {/* Interactive inline quick-launch popover when user clicks any level node */}
                  {isPopoverOpen && (
                    <div
                      role="dialog"
                      aria-label={`${node.title} quick actions`}
                      data-testid="node-quick-popover"
                      className={`absolute ${popoverAlign} ${
                        idx === 0 ? 'top-[calc(100%+62px)]' : 'bottom-[calc(100%+24px)]'
                      } w-64 rounded-xl border ${
                        isLocked ? 'border-slate-700' : theme.activeBorder
                      } bg-[#0F141C] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.75)] space-y-2.5 z-40`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className={`text-[11px] font-semibold capitalize ${isLocked ? 'text-slate-400' : theme.textCls}`}>
                            {node.nodeKind === 'chest'
                              ? 'Bonus Vault'
                              : `${node.difficulty} · ${node.questionCount} Qs`}
                          </div>
                          <div className="text-xs font-bold text-slate-50 leading-snug mt-0.5">
                            {node.title}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPopoverNodeId(null);
                          }}
                          aria-label="Close level popup"
                          className="text-slate-500 hover:text-slate-200 cursor-pointer p-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {isLocked && node.unlockReason ? node.unlockReason : node.subtitle}
                      </p>

                      {node.nodeKind === 'quiz' && !isLocked && (
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300 border-t border-[#1E2530] pt-2">
                          <span>Mastery</span>
                          <span className={theme.textCls}>
                            {node.completedCount}/{node.questionCount} ({node.progressPercent}%)
                          </span>
                        </div>
                      )}

                      {isLocked ? (
                        <div className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#161C25] border border-[#232B36] text-[11px] font-semibold text-slate-400">
                          <Lock className="w-3 h-3" />
                          <span>Locked</span>
                        </div>
                      ) : node.nodeKind === 'chest' ? (
                        node.chestClaimed ? (
                          <div className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300">
                            <Check className="w-3.5 h-3.5" />
                            <span>Already Claimed</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLaunchLevel(node);
                            }}
                            className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg font-bold text-xs cursor-pointer transition-colors ${theme.ctaCls}`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Claim +{node.chestXpReward} XP</span>
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLaunchLevel(node);
                          }}
                          className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg font-bold text-xs cursor-pointer transition-colors ${theme.ctaCls}`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>
                            {node.status === 'mastered'
                              ? `Replay (${node.questionCount} Qs)`
                              : `Play Level (${node.questionCount} Qs)`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {node.nodeKind === 'chest' ? (
                    <button
                      type="button"
                      onClick={() => handleNodeClick(node)}
                      aria-expanded={isPopoverOpen}
                      aria-label={`${node.title}${isLocked ? ' (Locked)' : node.chestClaimed ? ' (Claimed)' : ' (Ready to claim)'}`}
                      className={`relative p-2 rounded-2xl transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        isSelected || isPopoverOpen ? 'scale-105' : 'hover:scale-105'
                      } active:translate-y-0.5`}
                    >
                      <CyberDataVaultIcon
                        state={node.chestClaimed ? 'claimed' : isLocked ? 'locked' : 'unlocked'}
                        accentHex={theme.accentHex}
                      />
                      {node.chestClaimed && (
                        <Check
                          className="w-3 h-3 text-slate-950 stroke-[3] absolute top-[16px] right-[18px]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  ) : (
                    <div className="relative">
                      {/* Active / Progressed outer circular progress ring */}
                      {hasRing && (
                        <NodeProgressRing
                          percent={node.progressPercent}
                          trackColor={palette.ringTrack}
                          fillColor={palette.ringFill}
                        />
                      )}

                      {/* Tactile 3D chunky tech disc button */}
                      <button
                        type="button"
                        onClick={() => handleNodeClick(node)}
                        aria-expanded={isPopoverOpen}
                        aria-label={`${node.title} — ${node.questionCount} questions${isLocked ? ' (Locked)' : ` (${node.progressPercent}% complete)`}`}
                        className={`relative w-[84px] h-[76px] rounded-full cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 transition-transform duration-150 ${
                          isSelected || isPopoverOpen ? 'scale-[1.05]' : 'hover:scale-[1.04]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute inset-x-0 bottom-0 h-[68px] rounded-full ${palette.lip} ${palette.shadow}`}
                        />
                        <span
                          className={`relative flex items-center justify-center w-[84px] h-[68px] rounded-full border-2 ${palette.top} group-active:translate-y-[5px] transition-transform duration-100`}
                        >
                          <TechNodeIcon node={node} topic={selectedTopic} />
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Compact label positioned cleanly below node/ring */}
                  <div
                    className={`absolute left-1/2 -translate-x-1/2 text-center pointer-events-none whitespace-nowrap px-2 py-0.5 rounded-md bg-[#090B0E]/80 ${
                      hasRing ? 'top-[calc(100%+24px)]' : 'top-[calc(100%+10px)]'
                    }`}
                  >
                    <div
                      className={`text-xs font-semibold ${
                        isLocked ? 'text-slate-500' : isNext ? theme.textCls : 'text-slate-100'
                      }`}
                    >
                      {node.nodeKind === 'chest'
                        ? node.chestClaimed
                          ? 'Vault Claimed'
                          : `+${node.chestXpReward} XP Vault`
                        : node.iconKind === 'trophy'
                          ? 'Unit Finale'
                          : `Level ${node.levelNumber}`}
                    </div>
                    {node.nodeKind === 'quiz' && (
                      <div className="text-[11px] text-slate-400 tabular-nums font-mono">
                        {node.questionCount} Qs
                        {node.progressPercent > 0 ? ` · ${node.progressPercent}%` : ''}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Sticky Selected Level Details + Daily Tasks */}
        <aside className="lg:col-span-5 lg:sticky lg:top-6 space-y-5">
          {selectedNode && (
            <div
              className="rounded-xl border border-[#232B36] bg-[#11151B] p-6 space-y-5"
              data-testid="selected-level-card"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className={theme.textCls}>{activeMeta.shortTitle}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="capitalize">{selectedNode.difficulty}</span>
                  {selectedNode.nodeKind === 'quiz' && (
                    <>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="tabular-nums font-medium text-slate-200">
                        {selectedNode.questionCount} questions
                      </span>
                    </>
                  )}
                </div>

                <h3 className="font-display text-2xl font-bold text-slate-50 leading-tight">
                  {selectedNode.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {selectedNode.status === 'locked' && selectedNode.unlockReason
                    ? selectedNode.unlockReason
                    : selectedNode.subtitle}
                </p>
              </div>

              {/* Progress indicator */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-slate-400">
                    {selectedNode.nodeKind === 'chest' ? 'Unlock Progress' : 'Level Mastery'}
                  </span>
                  <span className="font-semibold text-slate-100 font-mono">
                    {selectedNode.nodeKind === 'chest'
                      ? selectedNode.chestClaimed
                        ? 'Claimed'
                        : `${selectedNode.progressPercent}%`
                      : `${selectedNode.completedCount}/${selectedNode.questionCount} (${selectedNode.progressPercent}%)`}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#1C232D] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      selectedNode.status === 'mastered' ? 'bg-emerald-400' : theme.barCls
                    }`}
                    style={{
                      width: `${Math.max(selectedNode.progressPercent > 0 ? 5 : 0, selectedNode.progressPercent)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Compressed Quiz Types Mix Breakdown */}
              {selectedNode.nodeKind === 'quiz' && (
                <div className="space-y-3 border-t border-[#1E2530] pt-4">
                  <div className="text-xs font-semibold text-slate-200">
                    Combined Quiz Formats in This Level
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    {TYPE_LABELS.map(({ key, label }) => {
                      const count = selectedNode.typeBreakdown[key];
                      return (
                        <div key={key} className="flex items-center justify-between tabular-nums">
                          <span className={count > 0 ? 'text-slate-300' : 'text-slate-600'}>{label}</span>
                          <span className={`font-mono text-xs font-semibold ${count > 0 ? theme.textCls : 'text-slate-600'}`}>
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Primary CTA */}
              <button
                type="button"
                disabled={
                  selectedNode.status === 'locked' ||
                  (selectedNode.nodeKind === 'chest' && Boolean(selectedNode.chestClaimed))
                }
                onClick={() => handleLaunchLevel(selectedNode)}
                className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-bold transition-all ${
                  selectedNode.status === 'locked'
                    ? 'bg-[#171C24] border border-[#232B36] text-slate-500 cursor-not-allowed'
                    : selectedNode.nodeKind === 'chest' && selectedNode.chestClaimed
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 cursor-default'
                      : `${theme.ctaCls} ${theme.ctaShadow} cursor-pointer active:translate-y-1`
                }`}
              >
                {selectedNode.status === 'locked' ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Locked</span>
                  </>
                ) : selectedNode.nodeKind === 'chest' ? (
                  selectedNode.chestClaimed ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Vault Claimed</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Claim +{selectedNode.chestXpReward} Bonus XP</span>
                    </>
                  )
                ) : (
                  <>
                    <span>
                      {selectedNode.status === 'mastered'
                        ? `Replay ${selectedNode.questionCount}-Question Level`
                        : selectedNode.progressPercent > 0
                          ? `Continue Level (${selectedNode.questionCount} Qs)`
                          : `Start Level (${selectedNode.questionCount} Qs)`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          )}

          {/* Daily Tasks Compact Tracker */}
          <DailyTasksCard
            tasks={dailyTasks}
            variant="compact"
            onStartTask={onStartDailyTask}
            onClaimTask={onClaimDailyTask}
          />
        </aside>
      </section>
    </main>
  );
}
