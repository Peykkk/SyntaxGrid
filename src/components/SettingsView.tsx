import {
  CheckCircle2,
  FileText,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Difficulty, QuizQuestion, UserProfile } from '../data/types';
import { getMapLevelUnlockInfo } from '../game/learningMap';
import {
  formatAuthError,
  getVerificationStatus,
  resendVerificationEmail,
  sendPasswordReset,
  sendVerificationCodeEmail,
  type VerificationStatusResult,
} from '../lib/firebase';
import type { UserPreferences } from '../utils/preferences';

interface SettingsViewProps {
  profile: UserProfile;
  customQuestions: QuizQuestion[];
  isAuthenticated: boolean;
  emailVerified: boolean;
  hasPasswordProvider: boolean;
  preferences: UserPreferences;
  termsAcceptedAt: string | null;
  completedLabCount: number;
  onChangePreferences: (next: UserPreferences) => void;
  onResetLabHistory: () => void;
  onOpenProfile: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const LEVELS: { id: Difficulty; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export function SettingsView({
  profile,
  customQuestions,
  isAuthenticated,
  emailVerified,
  hasPasswordProvider,
  preferences,
  termsAcceptedAt,
  completedLabCount,
  onChangePreferences,
  onResetLabHistory,
  onOpenProfile,
  onOpenTerms,
  onOpenPrivacy,
  onSignIn,
  onSignOut,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState<'reset' | 'verify' | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<VerificationStatusResult | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setVerifyStatus(null);
      return;
    }
    let active = true;
    void getVerificationStatus().then((status) => {
      if (active) setVerifyStatus(status);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, profile.uid, emailVerified]);

  const toggle = (key: 'showHintsByDefault' | 'reduceMotion' | 'compactLayout') => {
    onChangePreferences({ ...preferences, [key]: !preferences[key] });
  };

  const handlePasswordReset = async () => {
    if (!profile.email) return;
    setAuthMsg(null);
    setAuthErr(null);
    setAuthBusy('reset');
    try {
      await sendPasswordReset(profile.email);
      setAuthMsg(`Password reset email sent to ${profile.email}.`);
    } catch (err) {
      setAuthErr(formatAuthError(err));
    } finally {
      setAuthBusy(null);
    }
  };

  const handleResendVerification = async () => {
    setAuthMsg(null);
    setAuthErr(null);
    setAuthBusy('verify');
    try {
      const [linkRes, codeRes] = await Promise.allSettled([
        resendVerificationEmail(),
        sendVerificationCodeEmail(),
      ]);
      const codeResult = codeRes.status === 'fulfilled' ? codeRes.value : null;
      const codeSent = Boolean(codeResult?.delivered);
      const linkSent = linkRes.status === 'fulfilled';
      if (codeSent && linkSent) {
        setAuthMsg(`6-digit code and Firebase verification link sent to ${profile.email}.`);
      } else if (codeSent) {
        setAuthMsg(`6-digit verification code sent to ${profile.email}.`);
      } else if (linkSent) {
        setAuthMsg(
          codeResult && !codeResult.configured
            ? `Firebase verification email link sent to ${profile.email}. (Custom 6-digit code email delivery is not configured on the server yet.)`
            : `Firebase verification email link sent to ${profile.email}.`
        );
      } else {
        setAuthErr(codeResult?.message ?? 'Could not send verification email right now. Please try again shortly.');
      }
      if (codeResult) {
        setVerifyStatus((prev) =>
          prev ? { ...prev, configured: codeResult.configured } : prev
        );
      }
    } catch (err) {
      setAuthErr(formatAuthError(err));
    } finally {
      setAuthBusy(null);
    }
  };

  const handleConfirmResetLabs = () => {
    onResetLabHistory();
    setConfirmReset(false);
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 2500);
  };

  const formattedTermsDate = termsAcceptedAt
    ? new Date(termsAcceptedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Not recorded';

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-50">
          Settings
        </h1>
        <p className="text-sm text-slate-400">
          Customize your learning preferences, account security, and legal documents.
        </p>
      </div>

      {/* Learning Preferences */}
      <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-6">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Learning & Display
          </h2>
        </div>

        {/* Default Difficulty */}
        <div className="space-y-2.5">
          <div className="text-sm font-medium text-slate-200">Default Difficulty Level</div>
          <p className="text-xs text-slate-400">
            Used whenever you start a new Quiz or enter Randomized Practice Labs.
          </p>
          <div className="grid grid-cols-3 gap-2 max-w-md pt-1">
            {LEVELS.map((lvl) => {
              const unlock = getMapLevelUnlockInfo(lvl.id, profile.masteredItemIds, customQuestions);
              const active = preferences.defaultLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlock.unlocked}
                  title={unlock.reason ?? undefined}
                  onClick={() => onChangePreferences({ ...preferences, defaultLevel: lvl.id })}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    !unlock.unlocked
                      ? 'bg-[#090B0E] border-[#1B212A] text-slate-600 cursor-not-allowed'
                      : active
                        ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300 cursor-pointer'
                        : 'bg-[#0D1117] border-[#232B36] text-slate-400 hover:text-slate-200 cursor-pointer'
                  }`}
                >
                  {!unlock.unlocked && <Lock className="w-3 h-3" />}
                  {lvl.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div className="divide-y divide-[#1E2530] border-t border-[#1E2530]">
          <ToggleRow
            title="Show hints by default"
            description="Automatically expand challenge hints in Quizzes and Labs when available."
            checked={preferences.showHintsByDefault}
            onToggle={() => toggle('showHintsByDefault')}
          />
          <ToggleRow
            title="Reduce motion & animations"
            description="Minimize spinning loaders and transition effects across SyntaxGrid."
            checked={preferences.reduceMotion}
            onToggle={() => toggle('reduceMotion')}
          />
          <ToggleRow
            title="Compact layout density"
            description="Tighten vertical spacing on content panels for smaller screens."
            checked={preferences.compactLayout}
            onToggle={() => toggle('compactLayout')}
          />
        </div>

        {/* Reset Local Lab History */}
        <div className="pt-4 border-t border-[#1E2530] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-200">
              Completed Lab Markers ({completedLabCount})
            </div>
            <p className="text-xs text-slate-400">
              Clears the local checkmark list on this device so you can replay labs fresh. XP is not removed.
            </p>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleConfirmResetLabs}
                className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400 cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={completedLabCount === 0}
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-medium text-slate-200 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{resetDone ? 'Markers Cleared' : 'Clear Lab Markers'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Account & Security */}
      <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-4 h-4 text-cyan-400" />
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Account & Security
          </h2>
        </div>

        {isAuthenticated ? (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4 rounded-lg bg-[#0D1117] border border-[#1E2530] p-4 text-xs">
              <div>
                <div className="text-slate-500 uppercase tracking-wider text-[11px]">Signed in as</div>
                <div className="text-sm font-medium text-slate-100 mt-0.5 truncate">{profile.email}</div>
              </div>
              <div>
                <div className="text-slate-500 uppercase tracking-wider text-[11px]">Firebase Email Link</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-sm font-medium">
                  {emailVerified ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Verified
                    </span>
                  ) : (
                    <span className="text-amber-400">Not verified yet</span>
                  )}
                </div>
              </div>
              {verifyStatus && (
                <div className="sm:col-span-2 pt-3 border-t border-[#1E2530] text-[11px] text-slate-400 leading-relaxed">
                  {verifyStatus.configured ? (
                    <span>
                      6-digit code email delivery is enabled.
                      {verifyStatus.codeVerified && !emailVerified
                        ? ' Your 6-digit code is confirmed for this server session, but you still need to click the Firebase email link for official verified features.'
                        : ''}
                    </span>
                  ) : (
                    <span className="text-amber-300/90">
                      6-digit code email delivery is not configured yet (add <span className="font-mono text-amber-200">RESEND_API_KEY</span> + <span className="font-mono text-amber-200">EMAIL_FROM</span> or SMTP credentials in Secrets). Use the Firebase email link to verify your account in the meantime.
                    </span>
                  )}
                </div>
              )}
            </div>

            {authMsg && <p className="text-xs text-emerald-400">{authMsg}</p>}
            {authErr && <p className="text-xs text-rose-400">{authErr}</p>}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenProfile}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-semibold text-slate-200 hover:border-cyan-500/60 cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>Edit Profile & Linked Accounts</span>
              </button>

              {!emailVerified && (
                <button
                  type="button"
                  disabled={authBusy !== null}
                  onClick={handleResendVerification}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-semibold text-slate-200 hover:border-cyan-500/60 disabled:opacity-50 cursor-pointer"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  <span>{authBusy === 'verify' ? 'Sending...' : 'Resend Verification Email'}</span>
                </button>
              )}

              {hasPasswordProvider && (
                <button
                  type="button"
                  disabled={authBusy !== null}
                  onClick={handlePasswordReset}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-semibold text-slate-200 hover:border-cyan-500/60 disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{authBusy === 'reset' ? 'Sending...' : 'Send Password Reset Email'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-semibold text-rose-300 hover:border-rose-500/60 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg bg-[#0D1117] border border-[#1E2530] p-4">
            <p className="text-sm text-slate-400">
              Sign in or create an account to manage email verification, password resets, and linked OAuth providers.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Sign Up</span>
            </button>
          </div>
        )}
      </section>

      {/* Legal & Privacy */}
      <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Legal & Privacy
          </h2>
        </div>

        <p className="text-xs text-slate-400">
          Terms & Conditions accepted: <span className="text-slate-200 font-medium">{formattedTermsDate}</span>
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onOpenTerms}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-semibold text-slate-200 hover:border-cyan-500/60 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-cyan-400" />
            <span>Read Terms & Conditions</span>
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-semibold text-slate-200 hover:border-cyan-500/60 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Read Privacy Policy & Data Deletion</span>
          </button>
        </div>
      </section>
    </main>
  );
}

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({ title, description, checked, onToggle }: ToggleRowProps) {
  return (
    <div className="py-4 flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <div className="text-sm font-medium text-slate-200">{title}</div>
        <p className="text-xs text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative w-11 h-6 rounded-full border transition-colors shrink-0 cursor-pointer ${
          checked
            ? 'bg-cyan-500 border-cyan-400'
            : 'bg-[#090B0E] border-[#2C3644]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full transition-transform ${
            checked
              ? 'translate-x-5 bg-slate-950'
              : 'translate-x-0 bg-slate-400'
          }`}
        />
      </button>
    </div>
  );
}
