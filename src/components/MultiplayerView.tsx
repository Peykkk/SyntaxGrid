import {
  CheckCircle2,
  Code2,
  Copy,
  Database,
  HelpCircle,
  LogOut,
  Play,
  RotateCcw,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  BattleRoomState,
  MultiplayerMode,
  RoomSummary,
  UserProfile,
} from '../data/types';
import type { BattleEvaluationResult } from '../game/battleEvaluator';
import { TOPIC_META } from '../game/engine';
import { LAB_TABLES } from '../game/sqlEvaluator';
import { soundEngine } from '../game/sound';
import { useAltTabGuard } from '../hooks/useAltTabGuard';
import { auth } from '../lib/firebase';
import { AltTabModal } from './AltTabModal';

interface MultiplayerViewProps {
  profile: UserProfile;
  altTabViolations: number;
  restrictedUntil: number;
  onAltTabViolation: () => { violations: number; restrictedUntil: number };
  onExitRestricted: () => void;
  onMatchFinished: (params: {
    roomState: BattleRoomState;
    didWin: boolean;
    xpEarned: number;
    playerScore: number;
  }) => void;
}

const MODE_OPTIONS: { id: MultiplayerMode; label: string; desc: string }[] = [
  { id: 'cybersecurity', label: 'Cybersecurity Arena', desc: 'Live firewall triage & SQLi/cookie patching' },
  { id: 'programming', label: 'Coding Duel', desc: 'Fix buggy TS/JS functions and pass live tests' },
  { id: 'database', label: 'SQL Showdown', desc: 'Write live SELECT, GROUP BY, and JOIN queries' },
  { id: 'mixed', label: 'Mixed Practical Blitz', desc: '1 Cyber + 1 Coding + 1 SQL battle round' },
];

export function MultiplayerView({
  profile,
  altTabViolations,
  restrictedUntil,
  onAltTabViolation,
  onExitRestricted,
  onMatchFinished,
}: MultiplayerViewProps) {
  const wsRef = useRef<WebSocket | null>(null);
  const finishedHandledRef = useRef<string | null>(null);

  const [connected, setConnected] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [activeMatches, setActiveMatches] = useState(0);
  const [openRooms, setOpenRooms] = useState<RoomSummary[]>([]);
  const [mode, setMode] = useState<MultiplayerMode>('cybersecurity');
  const [joinCode, setJoinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [roomState, setRoomState] = useState<BattleRoomState | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedCode, setCopiedCode] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);
  const [localViolations, setLocalViolations] = useState(altTabViolations);
  const [localRestrictedUntil, setLocalRestrictedUntil] = useState(restrictedUntil);

  // Interactive workspace state for the active challenge
  const [codeDraft, setCodeDraft] = useState('');
  const [sqlDraft, setSqlDraft] = useState('');
  const [packetDecisions, setPacketDecisions] = useState<Record<string, 'allow' | 'block'>>({});
  const [evaluation, setEvaluation] = useState<BattleEvaluationResult | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [submittedThisRound, setSubmittedThisRound] = useState(false);

  useEffect(() => {
    setLocalViolations(altTabViolations);
    setLocalRestrictedUntil(restrictedUntil);
  }, [altTabViolations, restrictedUntil]);

  useEffect(() => {
    if (localRestrictedUntil <= nowMs) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [localRestrictedUntil, nowMs]);

  const isRestricted = localRestrictedUntil > nowMs;
  const isBattleLive =
    roomState?.status === 'active' ||
    roomState?.status === 'countdown' ||
    roomState?.status === 'reveal';

  useAltTabGuard({
    active: Boolean(isBattleLive && !isRestricted),
    onViolation: () => {
      const next = onAltTabViolation();
      setLocalViolations(next.violations);
      setLocalRestrictedUntil(next.restrictedUntil);
      setNowMs(Date.now());
      setWarningOpen(true);
    },
  });

  // Connect to real WebSocket server on /ws
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        setErrorMsg(null);
        socket.send(JSON.stringify({ type: 'lobby:subscribe' }));
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'lobby:update') {
            setOpenRooms(Array.isArray(msg.rooms) ? msg.rooms : []);
            setOnlinePlayers(Number(msg.onlinePlayers) || 0);
            setActiveMatches(Number(msg.activeMatches) || 0);
          } else if (msg.type === 'room:state') {
            setRoomState(msg.state as BattleRoomState);
            setErrorMsg(null);
          } else if (msg.type === 'match:evaluation') {
            const evalRes = msg.result as BattleEvaluationResult;
            setEvaluation(evalRes);
            if (evalRes.passed) soundEngine.playCorrect(2);
            else soundEngine.playWrong();
          } else if (msg.type === 'room:left') {
            setRoomState(null);
            setEvaluation(null);
            setSubmittedThisRound(false);
          } else if (msg.type === 'error') {
            setErrorMsg(String(msg.message || 'Unable to complete action.'));
          }
        } catch {
          // ignore malformed payload
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };

      socket.onerror = () => {
        setConnected(false);
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Reset editor drafts when a new challenge begins
  const activeChallengeId = roomState?.currentChallenge?.id;
  const activeChallengeIndex = roomState?.currentChallenge?.index;
  useEffect(() => {
    const c = roomState?.currentChallenge;
    if (!c) return;
    setCodeDraft(c.starterCode ?? '');
    setSqlDraft('SELECT *\nFROM students\nLIMIT 5;');
    setPacketDecisions({});
    setEvaluation(null);
    setShowHint(false);
    setSubmittedThisRound(false);
  }, [activeChallengeId, activeChallengeIndex, roomState?.roomCode]);

  // Live round clock
  useEffect(() => {
    if (roomState?.status !== 'active') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [roomState?.status]);

  // Match finished callback
  useEffect(() => {
    if (!roomState || roomState.status !== 'finished') {
      finishedHandledRef.current = null;
      return;
    }
    const key = `${roomState.roomCode}-${roomState.players.map((p) => p.score).join('-')}`;
    if (finishedHandledRef.current === key) return;
    finishedHandledRef.current = key;

    const me = roomState.players.find((p) => p.uid === profile.uid) ?? roomState.players[0];
    const didWin = roomState.winnerUid === me?.uid;
    soundEngine.playComplete();
    onMatchFinished({
      roomState,
      didWin,
      xpEarned: didWin ? 180 : 80,
      playerScore: me?.score ?? 0,
    });
  }, [roomState, profile.uid, onMatchFinished]);

  const send = (payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    } else {
      setErrorMsg('Connection lost. Reconnecting to arena server...');
    }
  };

  const createRoom = async (vsBot: boolean) => {
    setErrorMsg(null);
    const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
    send({
      type: 'room:create',
      mode,
      vsBot,
      idToken,
      displayName: profile.displayName,
      avatarColor: profile.avatarColor,
    });
  };

  const handleJoinRoom = async (code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('Enter a room code to join.');
      return;
    }
    setErrorMsg(null);
    const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
    send({
      type: 'room:join',
      roomCode: cleaned,
      idToken,
      displayName: profile.displayName,
      avatarColor: profile.avatarColor,
    });
  };

  const buildCurrentSubmission = () => {
    const c = roomState?.currentChallenge;
    if (!c) return {};
    if (c.kind === 'sql-race') return { sql: sqlDraft };
    if (c.kind === 'cyber-triage') return { decisions: packetDecisions };
    return { code: codeDraft };
  };

  const handleRunTests = () => {
    if (submittedThisRound || roomState?.status !== 'active') return;
    send({
      type: 'match:test',
      submission: buildCurrentSubmission(),
    });
  };

  const handleSubmitSolution = () => {
    if (submittedThisRound || roomState?.status !== 'active') return;
    setSubmittedThisRound(true);
    send({
      type: 'match:submit',
      submission: buildCurrentSubmission(),
    });
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const me = useMemo(() => {
    if (!roomState) return null;
    return roomState.players.find((p) => p.uid === profile.uid) ?? roomState.players[0] ?? null;
  }, [roomState, profile.uid]);

  const opponent = useMemo(() => {
    if (!roomState || !me) return null;
    return roomState.players.find((p) => p.id !== me.id) ?? null;
  }, [roomState, me]);

  // Active Battle Room Stage
  if (roomState) {
    const c = roomState.currentChallenge;
    const totalScore = (me?.score ?? 0) + (opponent?.score ?? 0);
    const myShare = totalScore > 0 ? Math.round(((me?.score ?? 0) / totalScore) * 100) : 50;
    const timeRemainingSec = c
      ? Math.max(0, Math.ceil((c.startedAt + c.durationMs - nowMs) / 1000))
      : 0;
    const timerPercent = c
      ? Math.max(0, Math.min(100, ((c.startedAt + c.durationMs - nowMs) / c.durationMs) * 100))
      : 0;

    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6" data-testid="multiplayer-room">
        {(warningOpen || isRestricted) && (
          <AltTabModal
            violations={localViolations}
            restrictedUntil={localRestrictedUntil}
            nowMs={nowMs}
            onDismissWarning={() => setWarningOpen(false)}
            onExitRestricted={() => {
              send({ type: 'room:leave' });
              onExitRestricted();
            }}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-400">
            <span className="text-cyan-400 font-semibold">
              Room <span className="font-mono tracking-wider">{roomState.roomCode}</span>
            </span>
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            <span className="capitalize">{roomState.mode}</span>
            {roomState.vsBot && (
              <>
                <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                <span className="text-amber-400">Practice vs. Bot</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => send({ type: 'room:leave' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26303D] text-xs font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave Match
          </button>
        </div>

        {/* Live Head-to-Head Score & Progress Bar */}
        <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4 items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: me?.avatarColor ?? '#06b6d4' }}
                />
                <span className="text-sm font-semibold text-slate-100 truncate">{me?.name ?? 'You'}</span>
              </div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-cyan-400">
                {me?.score ?? 0}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                {me?.progressLabel || 'Ready'}
              </div>
            </div>

            <div className="text-right space-y-1">
              <div className="flex items-center justify-end gap-2">
                <span className="text-sm font-semibold text-slate-100 truncate">
                  {opponent ? opponent.name : 'Waiting for opponent'}
                </span>
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: opponent?.avatarColor ?? '#334155' }}
                />
              </div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-rose-400">
                {opponent?.score ?? 0}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                {opponent ? opponent.progressLabel : 'Share room code'}
              </div>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-rose-500/40 overflow-hidden flex">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${myShare}%` }}
            />
          </div>
        </section>

        {/* Waiting Room */}
        {roomState.status === 'waiting' && (
          <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-8 sm:p-10 text-center space-y-5">
            <Users className="w-8 h-8 text-cyan-400 mx-auto" />
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold text-slate-100">Waiting for Challenger</h1>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Share this room code with another ICTE student to start the live coding and cybersecurity duel.
              </p>
            </div>
            <div className="inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-[#090B0E] border border-[#2C3644]">
              <span className="font-mono text-2xl font-bold tracking-widest text-cyan-400">
                {roomState.roomCode}
              </span>
              <button
                type="button"
                onClick={() => copyCode(roomState.roomCode)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#171C24] cursor-pointer"
                aria-label="Copy room code"
              >
                {copiedCode ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </section>
        )}

        {/* Countdown */}
        {roomState.status === 'countdown' && (
          <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-12 text-center space-y-3">
            <p className="text-xs font-medium text-cyan-400">Both operatives locked in</p>
            <div className="font-mono-tabular text-7xl font-bold text-slate-50">{roomState.countdown}</div>
            <p className="text-sm text-slate-400">Loading practical arena...</p>
          </section>
        )}

        {/* Active Hands-On Battle Stage */}
        {(roomState.status === 'active' || roomState.status === 'reveal') && c && (
          <div className="space-y-5">
            {/* Timer & Challenge Header */}
            <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                <div className="inline-flex items-center gap-2 text-slate-400">
                  {c.kind === 'cyber-triage' || c.kind === 'cyber-patch' ? (
                    <Shield className="w-4 h-4 text-emerald-400" />
                  ) : c.kind === 'sql-race' ? (
                    <Database className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Code2 className="w-4 h-4 text-cyan-400" />
                  )}
                  <span>
                    Round <span className="text-slate-100 font-semibold font-mono">{c.index + 1}/{c.total}</span>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className={TOPIC_META[c.topic].accentText}>
                    {c.kind === 'cyber-triage'
                      ? 'Firewall Triage'
                      : c.kind === 'cyber-patch'
                        ? 'Security Patch'
                        : c.kind === 'sql-race'
                          ? 'SQL Query Race'
                          : 'Code Fix'}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="capitalize">{c.difficulty}</span>
                </div>
                <span className={`font-mono text-sm font-semibold ${timeRemainingSec <= 8 ? 'text-rose-400' : 'text-slate-200'}`}>
                  {roomState.status === 'reveal' ? 'Round Complete' : `${timeRemainingSec}s`}
                </span>
              </div>

              <div className="h-1.5 w-full bg-[#1C232D] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${timeRemainingSec <= 8 ? 'bg-rose-500' : 'bg-cyan-400'}`}
                  style={{ width: `${roomState.status === 'reveal' ? 0 : timerPercent}%` }}
                />
              </div>

              <div className="pt-1 space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">{c.title}</h1>
                <p className="text-sm text-slate-300 leading-relaxed">{c.prompt}</p>
              </div>

              {showHint && (
                <pre className="p-3 rounded-lg bg-[#090B0E] border border-amber-500/35 text-xs font-mono text-amber-200 overflow-x-auto">
                  {c.hint}
                </pre>
              )}
            </section>

            {/* CODE FIX / SECURITY PATCH WORKSPACE */}
            {(c.kind === 'code-fix' || c.kind === 'cyber-patch') && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-7 rounded-xl bg-[#11151B] border border-[#232B36] p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <label htmlFor="battle-code-editor" className="font-medium text-slate-200">
                      Live {c.language || 'Code'} Editor
                    </label>
                    <button
                      type="button"
                      onClick={() => setCodeDraft(c.starterCode ?? '')}
                      disabled={submittedThisRound || roomState.status === 'reveal'}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>

                  <textarea
                    id="battle-code-editor"
                    value={codeDraft}
                    onChange={(e) => setCodeDraft(e.target.value)}
                    disabled={submittedThisRound || roomState.status === 'reveal'}
                    rows={10}
                    spellCheck={false}
                    className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 p-4 font-mono text-xs sm:text-sm text-cyan-100 leading-relaxed disabled:opacity-70 resize-y"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRunTests}
                        disabled={submittedThisRound || roomState.status === 'reveal'}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-100 text-sm font-medium hover:border-cyan-500/60 disabled:opacity-50 cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>Run Tests</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSubmitSolution}
                        disabled={submittedThisRound || roomState.status === 'reveal'}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-sm font-semibold hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{submittedThisRound ? 'Submitted' : 'Submit Patch'}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
                    </button>
                  </div>
                </section>

                {/* Live Server Test Results */}
                <aside className="lg:col-span-5 rounded-xl bg-[#11151B] border border-[#232B36] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-100">Automated Checks</h2>
                    {evaluation && (
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {evaluation.passedCount}/{evaluation.totalCount} passed
                      </span>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {(evaluation ? evaluation.tests : c.testLabels.map((label) => ({ label, passed: null as boolean | null, detail: 'Run Tests to verify.' }))).map((tc, i) => (
                      <div
                        key={i}
                        className={`rounded-lg border p-3 text-xs space-y-1 ${
                          tc.passed === true
                            ? 'bg-emerald-500/10 border-emerald-500/45 text-emerald-100'
                            : tc.passed === false
                              ? 'bg-rose-500/10 border-rose-500/45 text-rose-100'
                              : 'bg-[#0D1117] border-[#1E2530] text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-medium">
                          {tc.passed === true && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          {tc.passed === false && <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                          <span>{tc.label}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">{tc.detail}</p>
                      </div>
                    ))}
                  </div>

                  {evaluation && (
                    <p className={`text-xs font-medium ${evaluation.passed ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {evaluation.feedback}
                    </p>
                  )}
                </aside>
              </div>
            )}

            {/* SQL QUERY RACE WORKSPACE */}
            {c.kind === 'sql-race' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <aside className="lg:col-span-5 space-y-3">
                  {LAB_TABLES.map((tbl) => (
                    <div key={tbl.name} className="rounded-xl bg-[#11151B] border border-[#232B36] overflow-hidden">
                      <div className="px-3.5 py-2 border-b border-[#1E2530] flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-slate-200">{tbl.name}</span>
                        <span className="text-slate-500">{tbl.columns.join(', ')}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] text-left font-mono tabular-nums">
                          <tbody className="divide-y divide-[#1A2029] text-slate-300">
                            {tbl.rows.slice(0, 3).map((r, ri) => (
                              <tr key={ri}>
                                {tbl.columns.map((col) => (
                                  <td key={col} className="px-3 py-1.5 whitespace-nowrap">{String(r[col])}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </aside>

                <section className="lg:col-span-7 space-y-4">
                  <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-5 space-y-4">
                    <label htmlFor="battle-sql-editor" className="block text-sm font-medium text-slate-200">
                      Live SQL Query Editor
                    </label>
                    <textarea
                      id="battle-sql-editor"
                      value={sqlDraft}
                      onChange={(e) => setSqlDraft(e.target.value)}
                      disabled={submittedThisRound || roomState.status === 'reveal'}
                      rows={5}
                      spellCheck={false}
                      className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-amber-400 p-4 font-mono text-sm text-cyan-100 leading-relaxed disabled:opacity-70"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleRunTests}
                          disabled={submittedThisRound || roomState.status === 'reveal'}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-100 text-sm font-medium hover:border-amber-500/60 disabled:opacity-50 cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          <span>Test Query</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSubmitSolution}
                          disabled={submittedThisRound || roomState.status === 'reveal'}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="w-4 h-4" />
                          <span>{submittedThisRound ? 'Submitted' : 'Submit Query'}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowHint((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
                      </button>
                    </div>
                  </div>

                  {evaluation && (
                    <div className={`rounded-xl border overflow-hidden ${evaluation.passed ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-amber-500/40 bg-amber-500/5'}`}>
                      <div className="px-4 py-2.5 border-b border-[#1E2530] text-xs font-medium flex items-center justify-between">
                        <span className={evaluation.passed ? 'text-emerald-400' : 'text-amber-300'}>
                          {evaluation.feedback}
                        </span>
                        {evaluation.sqlPreview?.ok && (
                          <span className="font-mono text-slate-400">{evaluation.sqlPreview.rows.length} rows</span>
                        )}
                      </div>
                      {evaluation.sqlPreview?.ok && (
                        <div className="overflow-x-auto bg-[#0B0E13]">
                          <table className="w-full text-xs text-left font-mono tabular-nums">
                            <thead className="bg-[#11151B] text-slate-400 border-b border-[#1E2530]">
                              <tr>
                                {evaluation.sqlPreview.columns.map((col) => (
                                  <th key={col} className="px-3.5 py-2">{col}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1A2029] text-slate-200">
                              {evaluation.sqlPreview.rows.map((r, ri) => (
                                <tr key={ri}>
                                  {evaluation.sqlPreview!.columns.map((col) => (
                                    <td key={col} className="px-3.5 py-2 whitespace-nowrap">{String(r[col] ?? '')}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* CYBERSECURITY LIVE FIREWALL TRIAGE WORKSPACE */}
            {c.kind === 'cyber-triage' && c.packets && (
              <section className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {c.packets.map((pkt) => {
                    const chosen = packetDecisions[pkt.id];
                    return (
                      <article
                        key={pkt.id}
                        className={`rounded-xl border p-4 bg-[#11151B] flex flex-col justify-between gap-4 ${
                          chosen === 'allow'
                            ? 'border-emerald-500/50'
                            : chosen === 'block'
                              ? 'border-rose-500/50'
                              : 'border-[#232B36]'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-mono">
                            <span className="text-cyan-400 font-semibold">{pkt.method}</span>
                            <span className="text-slate-500">{pkt.sourceIp}</span>
                          </div>
                          <div className="text-xs font-mono text-slate-100 break-all">{pkt.endpoint}</div>
                          <pre className="p-2.5 rounded-lg bg-[#090B0E] border border-[#1E2530] text-[11px] font-mono text-slate-300 whitespace-pre-wrap break-all">
                            {pkt.payload}
                          </pre>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={submittedThisRound || roomState.status === 'reveal'}
                            onClick={() => setPacketDecisions((prev) => ({ ...prev, [pkt.id]: 'allow' }))}
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                              chosen === 'allow'
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-[#171C24] border-[#2B3746] text-emerald-300 hover:border-emerald-500/60'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Allow
                          </button>
                          <button
                            type="button"
                            disabled={submittedThisRound || roomState.status === 'reveal'}
                            onClick={() => setPacketDecisions((prev) => ({ ...prev, [pkt.id]: 'block' }))}
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                              chosen === 'block'
                                ? 'bg-rose-500 text-slate-950 border-rose-400'
                                : 'bg-[#171C24] border-[#2B3746] text-rose-300 hover:border-rose-500/60'
                            }`}
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Block
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    Rules configured: <span className="font-mono text-slate-200">{Object.keys(packetDecisions).length}/{c.packets.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs text-slate-300 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {showHint ? 'Hide Hint' : 'Hint'}
                    </button>
                    <button
                      type="button"
                      disabled={submittedThisRound || roomState.status === 'reveal'}
                      onClick={handleSubmitSolution}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>{submittedThisRound ? 'Rules Committed' : 'Commit Firewall Rules'}</span>
                    </button>
                  </div>
                </div>

                {evaluation && (
                  <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {evaluation.tests.map((t, i) => (
                      <div key={i} className={`text-xs space-y-1 p-3 rounded-lg border ${t.passed ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-rose-500/40 bg-rose-500/10'}`}>
                        <div className={`font-semibold inline-flex items-center gap-1.5 ${t.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {t.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          <span>{t.passed ? 'Accurate' : 'Missed'}</span>
                        </div>
                        <div className="text-slate-300 break-all">{t.detail}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Round Reveal Banner */}
            {roomState.roundResult && (
              <div className="rounded-xl bg-[#11151B] border border-cyan-500/35 p-5 space-y-1.5">
                <div className="text-xs font-semibold text-cyan-400">Round Debrief</div>
                <p className="text-sm text-slate-200 leading-relaxed">{roomState.roundResult.explanation}</p>
                <p className="text-xs font-mono text-slate-400">Reference: {roomState.roundResult.solutionHint}</p>
              </div>
            )}
          </div>
        )}

        {/* Finished Match Summary */}
        {roomState.status === 'finished' && (
          <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-8 text-center space-y-5" data-testid="multiplayer-summary">
            <p className="text-xs font-medium text-cyan-400">Battle Complete</p>
            <h2 className="font-display text-4xl font-bold text-slate-50">
              {roomState.winnerUid === 'tie'
                ? 'Draw Match'
                : roomState.winnerUid === me?.uid
                  ? 'Victory'
                  : 'Defeat'}
            </h2>
            <p className="text-sm text-slate-400 tabular-nums">
              Final score: <span className="text-cyan-400 font-semibold">{me?.score ?? 0}</span> vs.{' '}
              <span className="text-rose-400 font-semibold">{opponent?.score ?? 0}</span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => send({ type: 'room:rematch' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Rematch
              </button>
              <button
                type="button"
                onClick={() => send({ type: 'room:leave' })}
                className="px-5 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-200 text-sm font-medium hover:border-slate-500 cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </section>
        )}
      </main>
    );
  }

  // Lobby View
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <section className="relative overflow-hidden rounded-xl border border-[#232B36] bg-[#0D1117] min-h-[220px] flex items-center">
        {!bannerFailed && (
          <img
            src="/src/assets/images/multiplayer_arena_1797742902006.jpg"
            alt="Dual terminal multiplayer battle arena"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#090B0E] via-[#090B0E]/82 to-[#090B0E]/55"
          aria-hidden="true"
        />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between w-full gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="text-xs text-slate-400 tabular-nums">
              <span className={connected ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                {connected ? 'Live server connected' : 'Connecting...'}
              </span>
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span>{onlinePlayers} online</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span>{activeMatches} active battles</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-50">
              Hands-On Battle Arena
            </h1>
            <p className="text-sm sm:text-base text-slate-300">
              Race head-to-head patching real code, writing SQL queries, and blocking live HTTP attacks with server-graded tests.
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-slate-100">Create a Practical Duel</h2>
            <p className="text-sm text-slate-400">
              Choose a hands-on arena, invite a classmate by room code, or test solo against the labeled AI bot.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`text-left p-4 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                  mode === opt.id
                    ? 'bg-cyan-500/10 border-cyan-500/60'
                    : 'bg-[#0D1117] border-[#232B36] hover:border-[#344152]'
                }`}
              >
                <div className="text-sm font-semibold text-slate-100">{opt.label}</div>
                <div className="text-xs text-slate-400">{opt.desc}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!connected}
              onClick={() => createRoom(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              <span>Create Battle Room</span>
            </button>

            <button
              type="button"
              disabled={!connected}
              onClick={() => createRoom(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-100 font-medium text-sm hover:border-cyan-500/50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <span>Practice vs. Cyber Bot</span>
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-slate-100">Join by Room Code</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJoinRoom(joinCode);
              }}
              className="flex gap-2"
            >
              <label htmlFor="room-code-input" className="sr-only">
                Room code
              </label>
              <input
                id="room-code-input"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="Enter 6-char code"
                className="flex-1 min-w-0 rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3.5 py-2.5 font-mono text-sm text-slate-100 uppercase tracking-wider"
              />
              <button
                type="submit"
                disabled={!connected}
                className="px-4 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-100 font-semibold text-sm hover:border-cyan-500/60 disabled:opacity-50 cursor-pointer shrink-0"
              >
                Join
              </button>
            </form>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#1E2530]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Open Lobby Rooms</h3>
              <span className="text-xs text-slate-500 tabular-nums">{openRooms.length} open</span>
            </div>

            {openRooms.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center bg-[#0D1117] border border-[#1E2530] rounded-lg">
                No open rooms right now. Create one to wait for a challenger.
              </p>
            ) : (
              <div className="divide-y divide-[#1E2530] border border-[#1E2530] rounded-lg overflow-hidden">
                {openRooms.map((room) => (
                  <div key={room.roomCode} className="p-3.5 bg-[#0D1117] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-100 truncate">
                        {room.hostName}
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        {room.roomCode} · <span className="capitalize font-sans">{room.mode}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleJoinRoom(room.roomCode)}
                      className="px-3 py-1.5 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-xs font-semibold hover:bg-cyan-500 hover:text-slate-950 transition-colors cursor-pointer shrink-0"
                    >
                      Challenge
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
