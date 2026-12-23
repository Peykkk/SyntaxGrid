import {
  CheckCircle2,
  HelpCircle,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { BattleChallenge } from '../data/battleChallenges';
import {
  evaluateBattleSubmission,
  type BattleEvaluationResult,
  type BattleSubmissionPayload,
} from '../game/battleEvaluator';
import { LAB_TABLES } from '../game/sqlEvaluator';
import { soundEngine } from '../game/sound';

interface ChallengeWorkspaceProps {
  challenge: BattleChallenge;
  mode: 'quiz' | 'lab';
  locked?: boolean;
  onEvaluated?: (result: BattleEvaluationResult) => void;
  onSubmit?: (result: BattleEvaluationResult, payload?: BattleSubmissionPayload) => void;
}

const DEFAULT_SQL_STARTER = 'SELECT *\nFROM students\nLIMIT 5;';

export function ChallengeWorkspace({
  challenge,
  mode,
  locked = false,
  onEvaluated,
  onSubmit,
}: ChallengeWorkspaceProps) {
  const editorId = useId();
  const [codeDraft, setCodeDraft] = useState(challenge.starterCode ?? '');
  const [sqlDraft, setSqlDraft] = useState(DEFAULT_SQL_STARTER);
  const [packetDecisions, setPacketDecisions] = useState<Record<string, 'allow' | 'block'>>({});
  const [evaluation, setEvaluation] = useState<BattleEvaluationResult | null>(null);
  const [showHint, setShowHint] = useState(false);

  // Reset local editor state whenever challenge changes
  useEffect(() => {
    setCodeDraft(challenge.starterCode ?? '');
    setSqlDraft(DEFAULT_SQL_STARTER);
    setPacketDecisions({});
    setEvaluation(null);
    setShowHint(false);
  }, [challenge.id]);

  const buildPayload = (): BattleSubmissionPayload => {
    if (challenge.kind === 'sql-race') return { sql: sqlDraft };
    if (challenge.kind === 'cyber-triage') return { decisions: packetDecisions };
    return { code: codeDraft };
  };

  const runCheck = (isFinalSubmit: boolean) => {
    if (locked) return;
    const payload = buildPayload();
    const res = evaluateBattleSubmission(challenge, payload);
    setEvaluation(res);
    onEvaluated?.(res);

    if (isFinalSubmit) {
      onSubmit?.(res, payload);
    } else if (res.passed) {
      soundEngine.playCorrect(2);
      if (mode === 'lab') {
        onSubmit?.(res, payload);
      }
    } else {
      soundEngine.playWrong();
    }
  };

  const handleReset = () => {
    if (locked) return;
    if (challenge.kind === 'sql-race') setSqlDraft(DEFAULT_SQL_STARTER);
    else if (challenge.kind === 'cyber-triage') setPacketDecisions({});
    else setCodeDraft(challenge.starterCode ?? '');
    setEvaluation(null);
  };

  const totalPackets = challenge.packets?.length ?? 0;
  const configuredPackets = Object.keys(packetDecisions).length;
  const isDisabled = locked;

  if (challenge.kind === 'code-fix' || challenge.kind === 'cyber-patch') {
    const isPatch = challenge.kind === 'cyber-patch';
    const accentFocus = isPatch ? 'focus:border-emerald-400' : 'focus:border-cyan-400';
    const primaryBtn = isPatch
      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
      : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950';
    const testLabels = (challenge.testCases ?? []).map((t) => t.label);

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="challenge-workspace-code">
        <section className="lg:col-span-7 rounded-xl bg-[#11151B] border border-[#232B36] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <label htmlFor={editorId} className="font-medium text-slate-200">
              Live {challenge.language || 'Code'} Editor
            </label>
            <button
              type="button"
              onClick={handleReset}
              disabled={isDisabled}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <textarea
            id={editorId}
            value={codeDraft}
            onChange={(e) => setCodeDraft(e.target.value)}
            disabled={isDisabled}
            rows={9}
            spellCheck={false}
            className={`w-full rounded-lg bg-[#090B0E] border border-[#232B36] ${accentFocus} p-4 font-mono text-xs sm:text-sm text-cyan-100 leading-relaxed disabled:opacity-70 resize-y`}
          />

          {showHint && (
            <pre className="p-3 rounded-lg bg-[#090B0E] border border-amber-500/35 text-xs font-mono text-amber-200 overflow-x-auto whitespace-pre-wrap">
              {challenge.hint}
            </pre>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => runCheck(false)}
                disabled={isDisabled}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer transition-colors ${
                  mode === 'lab'
                    ? primaryBtn
                    : 'bg-[#171C24] border border-[#2C3644] text-slate-100 font-medium hover:border-cyan-500/60'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Run Tests</span>
              </button>

              {mode === 'quiz' && (
                <button
                  type="button"
                  onClick={() => runCheck(true)}
                  disabled={isDisabled}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer transition-colors ${primaryBtn}`}
                >
                  <Send className="w-4 h-4" />
                  <span>{locked ? 'Submitted' : isPatch ? 'Submit Patch' : 'Submit Solution'}</span>
                </button>
              )}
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
            {(evaluation
              ? evaluation.tests
              : testLabels.map((label) => ({
                  label,
                  passed: null as boolean | null,
                  detail: 'Run Tests to verify.',
                }))
            ).map((tc, i) => (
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
    );
  }

  if (challenge.kind === 'sql-race') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="challenge-workspace-sql">
        <aside className="lg:col-span-5 space-y-3">
          {LAB_TABLES.map((tbl) => (
            <div key={tbl.name} className="rounded-xl bg-[#11151B] border border-[#232B36] overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#1E2530] flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-slate-200">{tbl.name}</span>
                <span className="text-slate-500 truncate">{tbl.columns.join(', ')}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left font-mono tabular-nums">
                  <tbody className="divide-y divide-[#1A2029] text-slate-300">
                    {tbl.rows.slice(0, 3).map((r, ri) => (
                      <tr key={ri}>
                        {tbl.columns.map((col) => (
                          <td key={col} className="px-3 py-1.5 whitespace-nowrap">
                            {String(r[col])}
                          </td>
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
            <div className="flex items-center justify-between text-xs text-slate-400">
              <label htmlFor={editorId} className="font-medium text-slate-200">
                Live SQL Query Editor
              </label>
              <button
                type="button"
                onClick={handleReset}
                disabled={isDisabled}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <textarea
              id={editorId}
              value={sqlDraft}
              onChange={(e) => setSqlDraft(e.target.value)}
              disabled={isDisabled}
              rows={5}
              spellCheck={false}
              className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-amber-400 p-4 font-mono text-sm text-cyan-100 leading-relaxed disabled:opacity-70"
            />

            {showHint && (
              <pre className="p-3 rounded-lg bg-[#090B0E] border border-amber-500/35 text-xs font-mono text-amber-200 overflow-x-auto whitespace-pre-wrap">
                {challenge.hint}
              </pre>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runCheck(false)}
                  disabled={isDisabled}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50 cursor-pointer transition-colors ${
                    mode === 'lab'
                      ? 'bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400'
                      : 'bg-[#171C24] border border-[#2C3644] text-slate-100 hover:border-amber-500/60'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Test Query</span>
                </button>
                {mode === 'quiz' && (
                  <button
                    type="button"
                    onClick={() => runCheck(true)}
                    disabled={isDisabled}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    <span>{locked ? 'Submitted' : 'Submit Query'}</span>
                  </button>
                )}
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
            <div
              className={`rounded-xl border overflow-hidden ${
                evaluation.passed ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-amber-500/40 bg-amber-500/5'
              }`}
            >
              <div className="px-4 py-2.5 border-b border-[#1E2530] text-xs font-medium flex items-center justify-between gap-2">
                <span className={evaluation.passed ? 'text-emerald-400' : 'text-amber-300'}>
                  {evaluation.feedback}
                </span>
                {evaluation.sqlPreview?.ok && (
                  <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                    {evaluation.sqlPreview.rows.length} rows
                  </span>
                )}
              </div>
              {evaluation.sqlPreview?.ok && (
                <div className="overflow-x-auto bg-[#0B0E13]">
                  <table className="w-full text-xs text-left font-mono tabular-nums">
                    <thead className="bg-[#11151B] text-slate-400 border-b border-[#1E2530]">
                      <tr>
                        {evaluation.sqlPreview.columns.map((col) => (
                          <th key={col} className="px-3.5 py-2">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A2029] text-slate-200">
                      {evaluation.sqlPreview.rows.map((r, ri) => (
                        <tr key={ri}>
                          {evaluation.sqlPreview!.columns.map((col) => (
                            <td key={col} className="px-3.5 py-2 whitespace-nowrap">
                              {String(r[col] ?? '')}
                            </td>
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
    );
  }

  // cyber-triage
  return (
    <section className="space-y-4" data-testid="challenge-workspace-triage">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(challenge.packets ?? []).map((pkt, idx) => {
          const chosen = packetDecisions[pkt.id];
          const packetResult = evaluation?.tests[idx];
          return (
            <article
              key={pkt.id}
              className={`rounded-xl border p-4 bg-[#11151B] flex flex-col justify-between gap-4 ${
                packetResult
                  ? packetResult.passed
                    ? 'border-emerald-500/55'
                    : 'border-rose-500/55'
                  : chosen === 'allow'
                    ? 'border-emerald-500/45'
                    : chosen === 'block'
                      ? 'border-rose-500/45'
                      : 'border-[#232B36]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-cyan-400 font-semibold">{pkt.method}</span>
                  <span className="text-slate-500">{pkt.sourceIp}</span>
                </div>
                <div className="text-xs font-mono text-slate-100 break-all">{pkt.endpoint}</div>
                <pre className="p-2.5 rounded-lg bg-[#090B0E] border border-[#1E2530] text-[11px] font-mono text-slate-300 whitespace-pre-wrap break-words">
                  {pkt.payload}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => setPacketDecisions((prev) => ({ ...prev, [pkt.id]: 'allow' }))}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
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
                    disabled={isDisabled}
                    onClick={() => setPacketDecisions((prev) => ({ ...prev, [pkt.id]: 'block' }))}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                      chosen === 'block'
                        ? 'bg-rose-500 text-slate-950 border-rose-400'
                        : 'bg-[#171C24] border-[#2B3746] text-rose-300 hover:border-rose-500/60'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Block
                  </button>
                </div>

                {packetResult && (
                  <p
                    className={`text-[11px] leading-snug inline-flex items-start gap-1.5 ${
                      packetResult.passed ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {packetResult.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{packetResult.detail}</span>
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {showHint && (
        <pre className="p-3 rounded-lg bg-[#090B0E] border border-amber-500/35 text-xs font-mono text-amber-200 overflow-x-auto whitespace-pre-wrap">
          {challenge.hint}
        </pre>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#11151B] border border-[#232B36] px-5 py-3.5">
        <div className="text-xs text-slate-400 tabular-nums">
          Rules configured:{' '}
          <span className="font-mono font-semibold text-slate-100">
            {configuredPackets}/{totalPackets}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
          </button>

          <button
            type="button"
            onClick={() => runCheck(mode === 'quiz')}
            disabled={isDisabled || configuredPackets === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{locked ? 'Submitted' : 'Commit Firewall Rules'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
