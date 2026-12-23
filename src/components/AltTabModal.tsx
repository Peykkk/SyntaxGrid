import { AlertTriangle, Clock, ShieldAlert } from 'lucide-react';
import { formatRemainingCooldown } from '../game/adaptiveLearning';

interface AltTabModalProps {
  violations: number;
  restrictedUntil: number;
  nowMs: number;
  onDismissWarning: () => void;
  onExitRestricted: () => void;
}

export function AltTabModal({
  violations,
  restrictedUntil,
  nowMs,
  onDismissWarning,
  onExitRestricted,
}: AltTabModalProps) {
  const isRestricted = restrictedUntil > nowMs;
  const remainingLabel = formatRemainingCooldown(restrictedUntil, nowMs);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alt-tab-title"
      data-testid="alt-tab-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070A]/85 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#11151B] border border-rose-500/50 p-6 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isRestricted
                ? 'bg-rose-500/15 border border-rose-500/40 text-rose-400'
                : 'bg-amber-500/15 border border-amber-500/40 text-amber-400'
            }`}
          >
            {isRestricted ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <div className="space-y-1">
            <h2 id="alt-tab-title" className="font-display text-2xl font-bold text-slate-50">
              {isRestricted ? 'Focus Restriction Active' : 'Tab Switch Detected'}
            </h2>
            <p className="text-xs text-slate-400">
              Strike <span className="font-mono font-semibold text-rose-400">{violations}</span>
              {!isRestricted && ' · 3 strikes trigger a 3–5 minute restriction'}
            </p>
          </div>
        </div>

        {isRestricted ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300 leading-relaxed">
              You switched away from the active session {violations} times. Quizzes and Multiplayer battles are temporarily locked to maintain fair practice.
            </p>
            <div className="rounded-lg bg-[#090B0E] border border-rose-500/35 p-4 flex items-center justify-between">
              <span className="text-xs text-slate-400 inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-rose-400" />
                Time remaining
              </span>
              <span className="font-mono text-2xl font-bold text-rose-400 tabular-nums">
                {remainingLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={onExitRestricted}
              className="w-full py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer"
            >
              Return to Home
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-300 leading-relaxed">
              Please stay focused on this tab during quizzes and multiplayer battles. Leaving the window {Math.max(1, 3 - violations)} more {3 - violations === 1 ? 'time' : 'times'} will restrict Quiz and Multiplayer access for 3 minutes.
            </p>
            <button
              type="button"
              onClick={onDismissWarning}
              className="w-full py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 cursor-pointer"
            >
              I Understand, Resume
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
