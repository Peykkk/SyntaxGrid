import { CheckSquare, ShieldCheck, Square, Terminal, X } from 'lucide-react';
import { useState } from 'react';
import { TERMS_SECTIONS } from './LegalViews';

interface TermsModalProps {
  mode: 'gate' | 'review';
  onAccept?: () => void;
  onClose?: () => void;
  onOpenPrivacy?: () => void;
}

export function TermsModal({ mode, onAccept, onClose, onOpenPrivacy }: TermsModalProps) {
  const [checked, setChecked] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05070A]/90 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
      data-testid="terms-modal"
    >
      <div className="w-full max-w-2xl rounded-xl bg-[#11151B] border border-[#2C3644] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#1E2530] flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/12 border border-cyan-500/35 flex items-center justify-center text-cyan-400 shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <h2 id="terms-modal-title" className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
                Terms & Conditions
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {mode === 'gate'
                  ? 'Please read and accept the SyntaxGrid terms before using the platform.'
                  : 'SyntaxGrid platform rules, privacy summary, and fair-play policy.'}
              </p>
            </div>
          </div>

          {mode === 'review' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close terms and conditions"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#171C24] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Scrollable Terms body */}
        <div className="px-6 py-5 overflow-y-auto space-y-4 text-sm text-slate-300 leading-relaxed">
          {TERMS_SECTIONS.map((section) => (
            <section key={section.title} className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-100">{section.title}</h3>
              <p className="text-xs sm:text-sm text-slate-400">{section.body}</p>
            </section>
          ))}
        </div>

        {/* Footer action */}
        <div className="px-6 py-4 border-t border-[#1E2530] bg-[#0D1117] space-y-4">
          {mode === 'gate' ? (
            <>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => setChecked((v) => !v)}
                className="w-full flex items-start gap-3 text-left text-xs sm:text-sm text-slate-200 cursor-pointer group"
              >
                {checked ? (
                  <CheckSquare className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-5 h-5 text-slate-500 group-hover:text-slate-300 shrink-0 mt-0.5" />
                )}
                <span>
                  I have read and agree to the SyntaxGrid Terms & Conditions, Privacy Summary, and Responsible Cybersecurity Conduct rules.
                </span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3">
                {onOpenPrivacy ? (
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="text-xs text-slate-400 hover:text-cyan-400 underline underline-offset-2 cursor-pointer"
                  >
                    Read full Privacy Policy
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={!checked}
                  onClick={onAccept}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:bg-[#1E2530] disabled:text-slate-500 disabled:border disabled:border-[#2C3644] disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Agree & Enter SyntaxGrid</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
