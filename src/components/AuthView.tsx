import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  Shield,
  Swords,
  User,
} from 'lucide-react';
import { useState } from 'react';
import {
  formatAuthError,
  linkAccountProvider,
  reloadCurrentUser,
  resendVerificationEmail,
  sendPreSignupVerificationCode,
  sendVerificationCodeEmail,
  signInWithEmail,
  signInWithFacebook,
  signInWithGithub,
  signInWithGoogle,
  signInWithMicrosoft,
  signUpWithEmail,
  verifyEmailCode,
  verifyPreSignupCode,
  type LinkedProviderId,
  type VerificationCodeDeliveryResult,
} from '../lib/firebase';
import { isGmailAddress } from '../utils/authProviders';
import {
  COUNTRY_DIAL_CODES,
  formatPhoneWithCountry,
  getCountryDialCode,
  getCountryPhoneExample,
  stripKnownDialCode,
  validatePhoneForCountry,
} from '../utils/countryCodes';
import {
  validateCountry,
  validateEmailAddress,
  validatePassword,
  validateSchool,
} from '../utils/profileMedia';
import { validateSignupPasswordFormat } from '../utils/passwordStrength';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { SchoolCombobox } from './SchoolCombobox';

interface AuthViewProps {
  initialMode?: 'signin' | 'signup';
  gateNotice?: string | null;
  onSuccess: (linkedProviderId?: LinkedProviderId) => void;
  onProvidersChanged?: () => void;
  onBack: () => void;
}

export function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

export function GithubMark() {
  return (
    <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

export function FacebookMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  );
}

export function MicrosoftMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="9.2" height="9.2" fill="#F25022" />
      <rect x="12.8" y="2" width="9.2" height="9.2" fill="#7FBA00" />
      <rect x="2" y="12.8" width="9.2" height="9.2" fill="#00A4EF" />
      <rect x="12.8" y="12.8" width="9.2" height="9.2" fill="#FFB900" />
    </svg>
  );
}

export function AuthView({
  initialMode = 'signin',
  gateNotice,
  onSuccess,
  onProvidersChanged,
  onBack,
}: AuthViewProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [school, setSchool] = useState('');
  const [country, setCountry] = useState('Philippines');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [autoLinkGoogle, setAutoLinkGoogle] = useState(true);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suggestSignIn, setSuggestSignIn] = useState(false);

  // Real email verification step shown after Sign Up
  const [awaitingVerification, setAwaitingVerification] = useState<{
    email: string;
    sent: boolean;
    codeDelivery: VerificationCodeDeliveryResult;
  } | null>(null);
  const [googleLinkStatus, setGoogleLinkStatus] = useState<{
    state: 'linked' | 'error';
    message: string;
  } | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [codeVerified, setCodeVerified] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState<'check' | 'resend' | 'code' | 'send-code' | 'link-google' | null>(null);
  const [preSignupState, setPreSignupState] = useState<{
    email: string;
    delivered: boolean;
    configured: boolean;
    feedback: string | null;
    verificationToken: string | null;
  } | null>(null);

  const selectedDialCode = getCountryDialCode(country) ?? '';
  const phoneExample = getCountryPhoneExample(country);
  const fullPhoneNumber = formatPhoneWithCountry(phoneLocal, country);
  const normalizedInputEmail = email.trim().toLowerCase();
  const isGmailSignup = mode === 'signup' && isGmailAddress(normalizedInputEmail);
  const isPreSignupVerifiedForEmail = Boolean(
    preSignupState && preSignupState.email === normalizedInputEmail && preSignupState.verificationToken
  );

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    setPhoneLocal((prev) => stripKnownDialCode(prev, getCountryDialCode(nextCountry)));
  };

  const handlePhoneLocalChange = (raw: string) => {
    setPhoneLocal(stripKnownDialCode(raw, selectedDialCode || null).slice(0, 24));
  };

  const handleEmailInputChange = (nextEmail: string) => {
    setEmail(nextEmail);
    if (preSignupState && preSignupState.email !== nextEmail.trim().toLowerCase()) {
      setPreSignupState(null);
      setVerificationCode('');
      setCodeVerified(false);
    }
  };

  const handleResetPreSignupEmail = () => {
    setPreSignupState(null);
    setVerificationCode('');
    setCodeVerified(false);
    setErrorMsg(null);
  };

  const validateSignupFormFields = (): string | null => {
    if (displayName.trim().length < 2) {
      return 'Display name must be at least 2 characters.';
    }
    const schoolErr = validateSchool(school, true);
    if (schoolErr) return schoolErr;
    const countryErr = validateCountry(country, true);
    if (countryErr) return countryErr;
    const phoneErr = validatePhoneForCountry(fullPhoneNumber, country, true);
    if (phoneErr) return phoneErr;
    const emailErr = validateEmailAddress(email);
    if (emailErr) return emailErr;
    return validateSignupPasswordFormat(password);
  };

  // Sends a 6-digit code to the user's inbox WITHOUT creating any Firebase account or signing them in.
  // Refreshing the page during this step leaves the user completely unregistered and signed out.
  const handleSendSignupCode = async () => {
    setErrorMsg(null);
    setSuggestSignIn(false);

    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }

    const targetEmail = email.trim().toLowerCase();
    setBusyProvider('send-code');
    try {
      const res = await sendPreSignupVerificationCode({
        email: targetEmail,
        displayName: displayName.trim(),
      });
      setCodeVerified(false);
      if (res.delivered) {
        setPreSignupState({
          email: targetEmail,
          delivered: true,
          configured: res.configured,
          verificationToken: null,
          feedback: `6-digit code sent to ${targetEmail}. Enter it in the box above before clicking Sign Up — your account is not created until the code is verified.`,
        });
      } else {
        setPreSignupState(null);
        setErrorMsg(res.message ?? 'Could not send the verification code right now. Please try again.');
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleVerifyPreSignupInline = async () => {
    setErrorMsg(null);
    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    const cleanedCode = verificationCode.replace(/\D/g, '').slice(0, 6);
    if (cleanedCode.length !== 6) {
      setErrorMsg('Enter the 6-digit verification code sent to your email.');
      return;
    }

    const targetEmail = email.trim().toLowerCase();
    setBusyProvider('verify-code');
    try {
      const res = await verifyPreSignupCode({ email: targetEmail, code: cleanedCode });
      if (res.verified && res.verificationToken) {
        setCodeVerified(true);
        setPreSignupState({
          email: targetEmail,
          delivered: true,
          configured: true,
          verificationToken: res.verificationToken,
          feedback: 'Email verified! Click Create Account below to finish registering.',
        });
      } else {
        setErrorMsg(res.message ?? 'Incorrect verification code. Please check the 6 digits and try again.');
      }
    } finally {
      setBusyProvider(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuggestSignIn(false);

    if (mode === 'signup') {
      const validationErr = validateSignupFormFields();
      if (validationErr) {
        setErrorMsg(validationErr);
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const cleanedCode = verificationCode.replace(/\D/g, '').slice(0, 6);
      let activeToken =
        preSignupState && preSignupState.email === normalizedEmail ? preSignupState.verificationToken : null;

      // Require a verified 6-digit code BEFORE creating any account
      if (!activeToken) {
        if (!preSignupState || preSignupState.email !== normalizedEmail || !preSignupState.delivered) {
          setErrorMsg('Click Send Code first and verify the 6-digit code sent to your email before creating your account.');
          return;
        }
        if (cleanedCode.length !== 6) {
          setErrorMsg('Enter the 6-digit verification code from your email before signing up.');
          return;
        }

        setBusyProvider('email');
        try {
          const verifyRes = await verifyPreSignupCode({ email: normalizedEmail, code: cleanedCode });
          if (!verifyRes.verified || !verifyRes.verificationToken) {
            setErrorMsg(verifyRes.message ?? 'Verification code did not match. Double-check the 6 digits and try again.');
            return;
          }
          activeToken = verifyRes.verificationToken;
          setCodeVerified(true);
          setPreSignupState({
            email: normalizedEmail,
            delivered: true,
            configured: true,
            verificationToken: activeToken,
            feedback: 'Email verified! Creating your account...',
          });
        } catch (err) {
          setErrorMsg(formatAuthError(err));
          return;
        } finally {
          setBusyProvider(null);
        }
      }

      setBusyProvider('email');
      try {
        const res = await signUpWithEmail({
          displayName,
          email: normalizedEmail,
          password,
          school,
          country,
          phoneNumber: fullPhoneNumber,
          verificationToken: activeToken,
        });
        setCodeVerified(true);

        let nextGoogleStatus: { state: 'linked' | 'error'; message: string } | null = null;
        if (isGmailAddress(normalizedEmail) && autoLinkGoogle) {
          try {
            await linkAccountProvider('google.com', {
              emailHint: normalizedEmail,
              expectedEmail: normalizedEmail,
            });
            onProvidersChanged?.();
            nextGoogleStatus = {
              state: 'linked',
              message: 'Google account linked automatically! It now shows as Connected in your Profile.',
            };
          } catch (linkErr) {
            nextGoogleStatus = {
              state: 'error',
              message: `${formatAuthError(linkErr)} You can retry linking Google below or anytime in your Profile.`,
            };
          }
        }
        setGoogleLinkStatus(nextGoogleStatus);
        onProvidersChanged?.();

        setVerifyFeedback(
          'Your 6-digit email code was verified and your account is now registered! You can also click the Firebase email link in your inbox for official verified status (used for multiplayer match history and instructor/admin features).'
        );
        setAwaitingVerification({
          email: res.cred.user.email ?? normalizedEmail,
          sent: res.verificationSent,
          codeDelivery: res.codeDelivery,
        });
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/email-already-in-use' || code === 'auth/account-exists-with-different-credential') {
          setSuggestSignIn(true);
        }
        // Clear spent token if server/firebase rejected signup so user retries cleanly
        setPreSignupState((prev) => (prev ? { ...prev, verificationToken: null } : prev));
        setCodeVerified(false);
        setErrorMsg(formatAuthError(err));
      } finally {
        setBusyProvider(null);
      }
      return;
    }

    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    const passErr = validatePassword(password);
    if (passErr) {
      setErrorMsg(passErr);
      return;
    }

    setBusyProvider('email');
    try {
      await signInWithEmail(email, password);
      onSuccess();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleProvider = async (provider: 'google' | 'github' | 'facebook' | 'microsoft') => {
    setErrorMsg(null);
    setSuggestSignIn(false);
    setBusyProvider(provider);
    try {
      let providerId: LinkedProviderId = 'google.com';
      if (provider === 'google') {
        await signInWithGoogle(mode);
        providerId = 'google.com';
      } else if (provider === 'github') {
        await signInWithGithub(mode);
        providerId = 'github.com';
      } else if (provider === 'microsoft') {
        await signInWithMicrosoft(mode);
        providerId = 'microsoft.com';
      } else {
        await signInWithFacebook(mode);
        providerId = 'facebook.com';
      }
      onSuccess(providerId);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        mode === 'signup' &&
        (code === 'auth/email-already-in-use' || code === 'auth/account-exists-with-different-credential')
      ) {
        setSuggestSignIn(true);
      }
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleCheckVerified = async () => {
    setVerifyFeedback(null);
    setVerifyBusy('check');
    try {
      const verified = await reloadCurrentUser();
      if (verified) {
        onSuccess();
      } else {
        setVerifyFeedback('Email is not verified yet. Open the link in your inbox or spam folder, then try again.');
      }
    } catch (err) {
      setVerifyFeedback(formatAuthError(err));
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyFeedback(null);
    const cleaned = verificationCode.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setVerifyFeedback('Enter the 6-digit verification code sent to your email.');
      return;
    }
    setVerifyBusy('code');
    try {
      const res = await verifyEmailCode(cleaned);
      if (res.verified) {
        setCodeVerified(true);
        setVerifyFeedback(
          '6-digit code confirmed for this server session. Click the Firebase email link too so your account gains official verified status for multiplayer match history and instructor/admin features.'
        );
      } else {
        setVerifyFeedback(res.message ?? 'Verification code did not match. Please try again.');
      }
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleSendCodeAgain = async () => {
    setVerifyFeedback(null);
    setVerifyBusy('send-code');
    try {
      const res = await sendVerificationCodeEmail();
      setAwaitingVerification((prev) => (prev ? { ...prev, codeDelivery: res } : prev));
      setVerifyFeedback(
        res.delivered
          ? 'A new 6-digit verification code was sent to your email.'
          : (res.message ?? 'Email code service is not configured yet. Use the verification link below.')
      );
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleResendVerification = async () => {
    setVerifyFeedback(null);
    setVerifyBusy('resend');
    try {
      await resendVerificationEmail();
      setVerifyFeedback('Verification link sent again. Check your inbox and spam folder.');
    } catch (err) {
      setVerifyFeedback(formatAuthError(err));
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleRetryGoogleLink = async () => {
    if (!awaitingVerification) return;
    setVerifyBusy('link-google');
    try {
      await linkAccountProvider('google.com', {
        emailHint: awaitingVerification.email,
        expectedEmail: awaitingVerification.email,
      });
      onProvidersChanged?.();
      setGoogleLinkStatus({
        state: 'linked',
        message: 'Google account linked! It now shows as Connected in your Profile.',
      });
    } catch (err) {
      setGoogleLinkStatus({
        state: 'error',
        message: formatAuthError(err),
      });
    } finally {
      setVerifyBusy(null);
    }
  };

  if (awaitingVerification) {
    const codeDelivered = awaitingVerification.codeDelivery.delivered;
    const codeConfigured = awaitingVerification.codeDelivery.configured;

    return (
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-12 space-y-6" data-testid="auth-verify-view">
        <section className="rounded-xl border border-[#232B36] bg-[#11151B] p-7 sm:p-9 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/12 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <MailCheck className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold text-slate-50">
              Verify Your Email
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {codeDelivered ? (
                <>
                  We sent a 6-digit verification code to{' '}
                  <span className="text-cyan-400 font-medium">{awaitingVerification.email}</span>. Enter it below to confirm your account.
                </>
              ) : awaitingVerification.sent ? (
                <>
                  We sent a verification email link to{' '}
                  <span className="text-cyan-400 font-medium">{awaitingVerification.email}</span>. Open the link in your inbox (or spam folder) to confirm your account.
                </>
              ) : (
                <>
                  Your account for{' '}
                  <span className="text-cyan-400 font-medium">{awaitingVerification.email}</span> was created. Use the buttons below to resend your verification email.
                </>
              )}
            </p>
          </div>

          <form onSubmit={handleVerifyCode} className="space-y-3 rounded-lg border border-[#232B36] bg-[#0B0E13] p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="auth-verify-code" className="text-xs font-medium text-slate-300">
                6-Digit Verification Code
              </label>
              {codeVerified ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Code confirmed
                </span>
              ) : (
                <button
                  type="button"
                  disabled={verifyBusy !== null}
                  onClick={handleSendCodeAgain}
                  className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 disabled:opacity-50 cursor-pointer"
                >
                  {verifyBusy === 'send-code' ? 'Sending...' : codeDelivered ? 'Resend code' : 'Send 6-digit code'}
                </button>
              )}
            </div>
            {codeVerified ? (
              <p className="text-xs text-slate-400 leading-relaxed">
                Your 6-digit code is verified for this session. Note: this does not set Firebase&apos;s official <span className="text-slate-200 font-medium">email_verified</span> claim (which clears on server restart unless you click the Firebase link below).
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="auth-verify-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="flex-1 rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-slate-100"
                />
                <button
                  type="submit"
                  disabled={verifyBusy !== null || verificationCode.length !== 6}
                  className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                >
                  {verifyBusy === 'code' ? 'Verifying...' : 'Verify Code'}
                </button>
              </div>
            )}
            {!codeVerified && !codeConfigured && awaitingVerification.codeDelivery.message && (
              <p className="text-[11px] text-amber-300/90 leading-relaxed">
                {awaitingVerification.codeDelivery.message}
              </p>
            )}
          </form>

          {verifyFeedback && (
            <div className="rounded-lg border border-[#2C3644] bg-[#0D1117] px-3.5 py-2.5 text-xs text-slate-300">
              {verifyFeedback}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={verifyBusy !== null}
              onClick={handleCheckVerified}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-100 font-semibold text-sm hover:border-emerald-500/60 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{verifyBusy === 'check' ? 'Checking...' : "I've Clicked the Email Link"}</span>
            </button>
            <button
              type="button"
              disabled={verifyBusy !== null}
              onClick={handleResendVerification}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-sm font-medium text-slate-200 hover:border-cyan-500/60 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{verifyBusy === 'resend' ? 'Sending...' : 'Resend Link'}</span>
            </button>
          </div>

          {googleLinkStatus && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
                googleLinkStatus.state === 'linked'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <span className="inline-flex items-start gap-2 leading-relaxed">
                <GoogleMark />
                <span>{googleLinkStatus.message}</span>
              </span>
              {googleLinkStatus.state === 'error' && (
                <button
                  type="button"
                  disabled={verifyBusy !== null}
                  onClick={handleRetryGoogleLink}
                  className="px-3 py-1.5 rounded-md bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  {verifyBusy === 'link-google' ? 'Linking...' : 'Link Google'}
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onSuccess(googleLinkStatus?.state === 'linked' ? 'google.com' : undefined)}
            className="w-full text-center text-xs text-slate-400 hover:text-cyan-400 cursor-pointer pt-1"
          >
            Continue to SyntaxGrid and verify later
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6" data-testid="auth-view">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Home</span>
      </button>

      {gateNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex items-center gap-3">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{gateNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-[#232B36] bg-[#11151B]">
        {/* Left: Brand & benefits panel */}
        <aside className="lg:col-span-5 bg-[#0C1016] border-b lg:border-b-0 lg:border-r border-[#1E2530] p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/12 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Cpu className="w-6 h-6" />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50 leading-tight">
              Access SyntaxGrid
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sign in with a registered or linked account, or create a student account to save progress, badges, weak-spot insights, and multiplayer rankings in the cloud.
            </p>
          </div>

          <ul className="space-y-3 text-xs sm:text-sm text-slate-300">
            <li className="flex items-center gap-3">
              <Code2 className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>MCQ, True/False, Fill-Blank, Enumeration & Categorize</span>
            </li>
            <li className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Adaptive difficulty & weak-spot analysis</span>
            </li>
            <li className="flex items-center gap-3">
              <Database className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Cloud-synced progress, badges & level unlocks</span>
            </li>
            <li className="flex items-center gap-3">
              <Swords className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Real-time multiplayer duels & leaderboard</span>
            </li>
          </ul>
        </aside>

        {/* Right: Sign In / Sign Up Form & Social Providers */}
        <section className="lg:col-span-7 p-7 sm:p-9 space-y-5">
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-1 rounded-lg bg-[#090B0E] border border-[#232B36]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setSuggestSignIn(false);
              }}
              className={`py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setSuggestSignIn(false);
              }}
              className={`py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3.5" noValidate>
            {mode === 'signup' && (
              <>
                <div className="space-y-1">
                  <label htmlFor="auth-name" className="text-xs font-medium text-slate-400">
                    Full Name / Display Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value.slice(0, 40))}
                      placeholder="Alex Rivera"
                      autoComplete="name"
                      className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 pl-9 pr-3.5 py-2.5 text-sm text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="auth-country" className="text-xs font-medium text-slate-400">
                      Country
                    </label>
                    <div className="relative">
                      <Globe className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="auth-country"
                        value={country}
                        onChange={(e) => handleCountryChange(e.target.value)}
                        autoComplete="country-name"
                        className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 pl-9 pr-3 py-2.5 text-sm text-slate-100 cursor-pointer"
                      >
                        {COUNTRY_DIAL_CODES.map((entry) => (
                          <option key={entry.code} value={entry.name}>
                            {entry.name} ({entry.dialCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="auth-school" className="text-xs font-medium text-slate-400">
                      School / University
                    </label>
                    <SchoolCombobox
                      id="auth-school"
                      country={country}
                      value={school}
                      onChange={setSchool}
                      placeholder="Search or type your school"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="auth-phone" className="font-medium text-slate-400">
                      Phone Number
                    </label>
                    {selectedDialCode && (
                      <span className="font-mono text-[11px] text-cyan-400">
                        {country} · {selectedDialCode}
                      </span>
                    )}
                  </div>
                  <div className="flex rounded-lg bg-[#090B0E] border border-[#232B36] focus-within:border-cyan-400 overflow-hidden">
                    <span
                      data-testid="auth-phone-dial-code"
                      className="inline-flex items-center gap-1.5 px-3 bg-[#11151B] border-r border-[#232B36] font-mono text-sm font-semibold text-cyan-300 shrink-0 select-none"
                    >
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span>{selectedDialCode || '+'}</span>
                    </span>
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phoneLocal}
                      onChange={(e) => handlePhoneLocalChange(e.target.value)}
                      placeholder={phoneExample}
                      autoComplete="tel-national"
                      className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="auth-email" className="font-medium text-slate-400">
                  Email Address
                </label>
                {mode === 'signup' && isPreSignupVerifiedForEmail && (
                  <button
                    type="button"
                    onClick={handleResetPreSignupEmail}
                    className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Change email
                  </button>
                )}
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  disabled={mode === 'signup' && isPreSignupVerifiedForEmail}
                  onChange={(e) => handleEmailInputChange(e.target.value)}
                  placeholder="student@university.edu"
                  autoComplete="email"
                  className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 disabled:opacity-60 pl-9 pr-3.5 py-2.5 text-sm text-slate-100"
                />
              </div>
              {isGmailSignup && (
                <label className="flex items-start gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/8 px-3 py-2 text-[11px] text-cyan-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoLinkGoogle}
                    onChange={(e) => setAutoLinkGoogle(e.target.checked)}
                    className="mt-0.5 accent-cyan-400 cursor-pointer"
                  />
                  <span className="leading-relaxed">
                    <span className="font-semibold text-cyan-300">Gmail detected</span> — automatically link your Google account right after creating your account so Google Sign-In works immediately.
                  </span>
                </label>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-password" className="text-xs font-medium text-slate-400">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? '8+ chars with A-Z, a-z, 0-9 & symbol' : 'Enter your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 disabled:opacity-60 pl-9 pr-10 py-2.5 text-sm text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'signup' && <PasswordStrengthMeter password={password} />}
            </div>

            {mode === 'signup' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="auth-signup-code" className="font-medium text-slate-400">
                    Verification Code <span className="text-slate-500 font-normal">(required before sign up)</span>
                  </label>
                  {isPreSignupVerifiedForEmail ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified
                    </span>
                  ) : preSignupState?.delivered ? (
                    <span className="text-[11px] font-medium text-cyan-400">Code sent</span>
                  ) : null}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <MailCheck className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-code"
                      data-testid="auth-signup-verification-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      disabled={isPreSignupVerifiedForEmail}
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 disabled:opacity-60 pl-9 pr-3.5 py-2.5 font-mono text-sm tracking-[0.25em] text-slate-100"
                    />
                  </div>
                  {!isPreSignupVerifiedForEmail && preSignupState?.delivered && verificationCode.length === 6 && (
                    <button
                      type="button"
                      disabled={busyProvider !== null}
                      onClick={handleVerifyPreSignupInline}
                      className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                    >
                      {busyProvider === 'verify-code' ? 'Checking...' : 'Verify Code'}
                    </button>
                  )}
                  {!isPreSignupVerifiedForEmail && (
                    <button
                      type="button"
                      disabled={busyProvider !== null}
                      onClick={handleSendSignupCode}
                      className="px-4 py-2.5 rounded-lg bg-[#171C24] border border-[#2C3644] hover:border-cyan-500/60 text-xs font-semibold text-cyan-300 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                    >
                      {busyProvider === 'send-code'
                        ? 'Sending...'
                        : preSignupState?.delivered
                          ? 'Resend Code'
                          : 'Send Code'}
                    </button>
                  )}
                </div>
                {preSignupState?.feedback ? (
                  <p
                    className={`text-[11px] leading-relaxed ${
                      isPreSignupVerifiedForEmail
                        ? 'text-emerald-300/90'
                        : preSignupState.delivered
                          ? 'text-cyan-300/90'
                          : 'text-amber-300/90'
                    }`}
                  >
                    {preSignupState.feedback}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Click <span className="text-slate-300 font-medium">Send Code</span>, enter the 6-digit code sent to your email, and verify it first. No account is created until your code is confirmed.
                  </p>
                )}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed flex flex-col gap-2"
              >
                <span>{errorMsg}</span>
                {suggestSignIn && mode === 'signup' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg(null);
                      setSuggestSignIn(false);
                    }}
                    className="self-start text-cyan-300 hover:text-cyan-200 font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Switch to Sign In
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busyProvider !== null || (mode === 'signup' && !isPreSignupVerifiedForEmail && verificationCode.length !== 6)}
              className="w-full py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {busyProvider === 'email'
                ? mode === 'signup'
                  ? isPreSignupVerifiedForEmail
                    ? 'Creating account...'
                    : 'Verifying code & creating account...'
                  : 'Signing in...'
                : mode === 'signup'
                  ? isPreSignupVerifiedForEmail
                    ? 'Create Account'
                    : verificationCode.length === 6
                      ? 'Verify Code & Create Account'
                      : 'Verify 6-Digit Code to Sign Up'
                  : 'Sign In'}
            </button>
          </form>

          <div className="relative flex items-center gap-3 text-xs text-slate-500">
            <span className="flex-1 h-px bg-[#1E2530]" />
            <span>{mode === 'signin' ? 'or sign in with linked account' : 'or register with'}</span>
            <span className="flex-1 h-px bg-[#1E2530]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={() => handleProvider('google')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#2B3746] text-sm font-medium text-slate-100 hover:border-cyan-500/60 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <GoogleMark />
              <span>{busyProvider === 'google' ? '...' : 'Google'}</span>
            </button>

            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={() => handleProvider('microsoft')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#2B3746] text-sm font-medium text-slate-100 hover:border-cyan-500/60 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <MicrosoftMark />
              <span>{busyProvider === 'microsoft' ? '...' : 'Microsoft'}</span>
            </button>

            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={() => handleProvider('github')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#2B3746] text-sm font-medium text-slate-100 hover:border-cyan-500/60 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <GithubMark />
              <span>{busyProvider === 'github' ? '...' : 'GitHub'}</span>
            </button>

            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={() => handleProvider('facebook')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#2B3746] text-sm font-medium text-slate-100 hover:border-cyan-500/60 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FacebookMark />
              <span>{busyProvider === 'facebook' ? '...' : 'Facebook'}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            {mode === 'signin'
              ? 'Unregistered or unlinked Google, Microsoft, GitHub, and Facebook accounts are rejected on Sign In. Register via Sign Up first.'
              : 'Duplicate accounts using an already registered or linked email are blocked. After registering, link additional providers anytime in Profile settings.'}
          </p>
        </section>
      </div>
    </main>
  );
}
