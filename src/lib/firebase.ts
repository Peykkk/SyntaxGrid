import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  FacebookAuthProvider,
  getAdditionalUserInfo,
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  linkWithPopup,
  OAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  unlink,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LeaderboardEntry, MultiplayerMode, QuizQuestion, UserProfile, UserRole } from '../data/types';
import { createEmptyLevelStats } from '../game/adaptiveLearning';
import { createInitialProfile } from '../game/engine';
import { normalizeMasteredItemIds } from '../game/learningMap';
import { normalizePhoneKey } from '../utils/countryCodes';
import { normalizeImageUrl } from '../utils/profileMedia';
import {
  buildLeaderboardPayload,
  buildUserProgressPayload,
  extractRawFirestoreError,
  formatFirestoreSaveError,
  isDuplicateAccountFirestoreError,
  sanitizeBadgeEarnedAt,
  sanitizeLevelStats,
  sanitizeTopicStats,
} from './profileSanitize';

export { formatFirestoreSaveError };

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ralphalen6@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
const githubProvider = new GithubAuthProvider();
const facebookProvider = new FacebookAuthProvider();
const microsoftProvider = new OAuthProvider('microsoft.com');
microsoftProvider.setCustomParameters({ prompt: 'select_account' });

import type { LinkedProviderId } from '../utils/authProviders';
export type { LinkedProviderId };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error(
    'Firestore Error:',
    JSON.stringify({
      operationType,
      path,
      error: errInfo.error,
      signedIn: Boolean(auth.currentUser),
    })
  );
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function formatAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Double-check your credentials and try again.';
    case 'auth/email-already-in-use':
      return (
        (error instanceof Error && error.message && !/^Firebase:/i.test(error.message)
          ? error.message
          : null) ?? 'An account with this email already exists or is already linked. Duplicate accounts are not allowed—please sign in instead.'
      );
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Allow popups for this site and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet in Firebase Authentication. Enable it in Firebase Console or use Google / Email sign-in.';
    case 'auth/account-exists-with-different-credential':
      return 'This email already has an account or is linked to another sign-in method. Duplicate accounts are not allowed—sign in with your existing method first, then link this provider on your Profile page.';
    case 'auth/provider-already-linked':
      return 'That provider is already linked to your account.';
    case 'auth/credential-already-in-use':
      return 'That external account is already linked to another SyntaxGrid user. Duplicate accounts are not allowed.';
    default:
      return error instanceof Error ? error.message.replace(/^Firebase:\s*/i, '') : 'Authentication failed. Please try again.';
  }
}

export interface PendingSignUpProfile {
  displayName: string;
  school: string;
  country: string;
  phoneNumber: string;
}

let pendingSignUpProfile: PendingSignUpProfile | null = null;
let rejectUnregisteredOAuth = false;

export function isRejectingUnregisteredOAuth(): boolean {
  return rejectUnregisteredOAuth;
}

function makeAuthError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

export async function computeEmailHash(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computePhoneHash(phone: string, country?: string): Promise<string> {
  const key = normalizePhoneKey(phone, country);
  if (!key) return '';
  const data = new TextEncoder().encode(`phone:${key}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function isPhoneClaimTakenByOther(phone: string, currentUid: string, country?: string): Promise<boolean> {
  const hash = await computePhoneHash(phone, country);
  if (!hash) return false;
  try {
    const snap = await getDoc(doc(db, 'phoneClaims', hash));
    return snap.exists() && snap.data().uid !== currentUid;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'permission-denied') return true;
    return false;
  }
}

async function isEmailClaimTakenByOther(email: string, currentUid: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || normalized.endsWith('@unknown.local')) return false;
  try {
    const hash = await computeEmailHash(normalized);
    const snap = await getDoc(doc(db, 'emailClaims', hash));
    return snap.exists() && snap.data().uid !== currentUid;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    // permission-denied on our own emailHash means the existing claim belongs to a different uid
    if (code === 'permission-denied') return true;
    return false;
  }
}

async function backfillEmailClaimIfMissing(uid: string, email: string | null): Promise<void> {
  const normalized = (email ?? '').trim().toLowerCase();
  if (!normalized || normalized.endsWith('@unknown.local')) return;
  try {
    const hash = await computeEmailHash(normalized);
    const claimRef = doc(db, 'emailClaims', hash);
    const existing = await getDoc(claimRef);
    if (!existing.exists()) {
      await setDoc(claimRef, { uid, createdAt: serverTimestamp() });
    }
  } catch {
    // ignore if claim already exists for this user or rules block backfill
  }
}

function getOAuthProvider(providerId: LinkedProviderId) {
  if (providerId === 'google.com') return googleProvider;
  if (providerId === 'github.com') return githubProvider;
  if (providerId === 'microsoft.com') return microsoftProvider;
  return facebookProvider;
}

async function signInWithOAuthProvider(
  providerId: LinkedProviderId,
  mode: 'signin' | 'signup' = 'signup'
) {
  const provider = getOAuthProvider(providerId);
  rejectUnregisteredOAuth = true;
  try {
    const cred = await signInWithPopup(auth, provider);
    const info = getAdditionalUserInfo(cred);
    let docExists = false;
    try {
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      docExists = snap.exists();
    } catch {
      docExists = false;
    }

    if (mode === 'signin') {
      if (info?.isNewUser || !docExists) {
        if (info?.isNewUser) {
          await deleteUser(cred.user).catch(() => {});
        }
        await signOut(auth).catch(() => {});
        throw makeAuthError(
          'auth/unregistered-account',
          'This account is not registered or linked to SyntaxGrid yet. Switch to Sign Up to register first, or sign in with your existing method and link this provider in your Profile.'
        );
      }
      return cred;
    }

    // mode === 'signup': reject duplicate account creation when account or email already exists
    if (docExists) {
      await signOut(auth).catch(() => {});
      throw makeAuthError(
        'auth/email-already-in-use',
        'An account with this email already exists or is already linked. Duplicate accounts are not allowed—switch to Sign In instead.'
      );
    }

    if (cred.user.email && (await isEmailClaimTakenByOther(cred.user.email, cred.user.uid))) {
      if (info?.isNewUser) {
        await deleteUser(cred.user).catch(() => {});
      }
      await signOut(auth).catch(() => {});
      throw makeAuthError(
        'auth/email-already-in-use',
        'An account with this email already exists or is already linked. Duplicate accounts are not allowed—sign in with your existing method first.'
      );
    }

    // Atomically create profile + emailClaims reservation before leaving Sign Up flow
    try {
      await ensureUserProfile({
        uid: cred.user.uid,
        email: cred.user.email,
        displayName: cred.user.displayName,
        photoURL: cred.user.photoURL,
        emailVerified: cred.user.emailVerified,
      });
    } catch (ensureErr) {
      if (info?.isNewUser) {
        await deleteUser(cred.user).catch(() => {});
      }
      await signOut(auth).catch(() => {});
      if (isDuplicateAccountFirestoreError(ensureErr)) {
        throw makeAuthError(
          'auth/email-already-in-use',
          'Could not create account because this email is already registered or linked. Duplicate accounts are not allowed—switch to Sign In instead.'
        );
      }
      throw new Error(formatFirestoreSaveError(ensureErr));
    }

    if (!cred.user.providerData.some((p) => p.providerId === providerId)) {
      await cred.user.reload().catch(() => {});
    }

    if (!cred.user.emailVerified && cred.user.email) {
      await Promise.allSettled([
        sendEmailVerification(cred.user),
        sendVerificationCodeEmail(),
      ]);
    }
    return cred;
  } finally {
    rejectUnregisteredOAuth = false;
  }
}

export async function signInWithGoogle(mode: 'signin' | 'signup' = 'signup') {
  return signInWithOAuthProvider('google.com', mode);
}

export async function signInWithGithub(mode: 'signin' | 'signup' = 'signup') {
  return signInWithOAuthProvider('github.com', mode);
}

export async function signInWithFacebook(mode: 'signin' | 'signup' = 'signup') {
  return signInWithOAuthProvider('facebook.com', mode);
}

export async function signInWithMicrosoft(mode: 'signin' | 'signup' = 'signup') {
  return signInWithOAuthProvider('microsoft.com', mode);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export interface PreSignupVerifyResult {
  verified: boolean;
  email?: string;
  verificationToken?: string;
  expiresAt?: number;
  message?: string;
}

export async function sendPreSignupVerificationCode(params: {
  email: string;
  displayName?: string;
}): Promise<VerificationCodeDeliveryResult> {
  const normalizedEmail = params.email.trim().toLowerCase();
  try {
    const res = await fetch('/api/verification/pre-signup/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalizedEmail,
        displayName: (params.displayName ?? '').trim().slice(0, 40),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<VerificationCodeDeliveryResult>;
    return {
      delivered: Boolean(res.ok && data.delivered),
      configured: data.configured !== false,
      message: typeof data.message === 'string' ? data.message : undefined,
      expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : undefined,
      retryAfterSeconds: typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
    };
  } catch {
    return {
      delivered: false,
      configured: false,
      message: 'Could not reach the verification service right now.',
    };
  }
}

export async function verifyPreSignupCode(params: {
  email: string;
  code: string;
}): Promise<PreSignupVerifyResult> {
  try {
    const res = await fetch('/api/verification/pre-signup/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email.trim().toLowerCase(),
        code: params.code.trim(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<PreSignupVerifyResult>;
    return {
      verified: Boolean(res.ok && data.verified && typeof data.verificationToken === 'string'),
      email: typeof data.email === 'string' ? data.email : undefined,
      verificationToken: typeof data.verificationToken === 'string' ? data.verificationToken : undefined,
      expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : undefined,
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  } catch {
    return {
      verified: false,
      message: 'Unable to verify code right now. Please try again.',
    };
  }
}

async function consumePreSignupToken(params: {
  email: string;
  verificationToken: string;
}): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await fetch('/api/verification/pre-signup/consume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email.trim().toLowerCase(),
        verificationToken: params.verificationToken.trim(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    return {
      ok: Boolean(res.ok && data.ok),
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  } catch {
    return {
      ok: false,
      message: 'Could not confirm your email verification token. Please try again.',
    };
  }
}

export async function signUpWithEmail(params: {
  displayName: string;
  email: string;
  password: string;
  school: string;
  country: string;
  phoneNumber: string;
  verificationToken: string;
}) {
  const safeName = params.displayName.trim().slice(0, 40) || 'ICTE Student';
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanToken = params.verificationToken.trim();
  if (!cleanToken) {
    throw new Error('Verify your 6-digit email verification code before creating your account.');
  }

  // Strictly verify & burn the single-use server token BEFORE creating any Firebase Auth user or Firestore doc
  const consumeRes = await consumePreSignupToken({
    email: normalizedEmail,
    verificationToken: cleanToken,
  });
  if (!consumeRes.ok) {
    throw new Error(
      consumeRes.message ?? 'Your 6-digit email verification code must be verified before signing up.'
    );
  }

  pendingSignUpProfile = {
    displayName: safeName,
    school: params.school.trim().slice(0, 120),
    country: params.country.trim().slice(0, 80),
    phoneNumber: params.phoneNumber.trim().slice(0, 32),
  };
  rejectUnregisteredOAuth = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, params.password);
    const info = getAdditionalUserInfo(cred);

    if (await isEmailClaimTakenByOther(normalizedEmail, cred.user.uid)) {
      if (info?.isNewUser) {
        await deleteUser(cred.user).catch(() => {});
      }
      await signOut(auth).catch(() => {});
      throw makeAuthError(
        'auth/email-already-in-use',
        'An account with this email already exists or is already linked. Duplicate accounts are not allowed—please sign in instead.'
      );
    }

    if (params.phoneNumber.trim() && (await isPhoneClaimTakenByOther(params.phoneNumber, cred.user.uid, params.country))) {
      if (info?.isNewUser) {
        await deleteUser(cred.user).catch(() => {});
      }
      await signOut(auth).catch(() => {});
      throw makeAuthError(
        'auth/phone-already-in-use',
        'This phone number is already registered to another SyntaxGrid account. Please use a different phone number.'
      );
    }

    await updateProfile(cred.user, { displayName: safeName }).catch(() => {});

    try {
      await ensureUserProfile({
        uid: cred.user.uid,
        email: cred.user.email ?? normalizedEmail,
        displayName: safeName,
        photoURL: cred.user.photoURL,
        emailVerified: cred.user.emailVerified,
      });
    } catch (ensureErr) {
      if (info?.isNewUser) {
        await deleteUser(cred.user).catch(() => {});
      }
      await signOut(auth).catch(() => {});
      if (isDuplicateAccountFirestoreError(ensureErr)) {
        throw makeAuthError(
          'auth/email-already-in-use',
          'An account with this email or phone number already exists. Duplicate accounts are not allowed.'
        );
      }
      throw new Error(formatFirestoreSaveError(ensureErr));
    }

    // Account is now legitimately created after 6-digit verification; also send official Firebase verification link
    let verificationSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    return {
      cred,
      verificationSent,
      codeDelivery: { delivered: true, configured: true } as VerificationCodeDeliveryResult,
    };
  } catch (err) {
    pendingSignUpProfile = null;
    throw err;
  } finally {
    rejectUnregisteredOAuth = false;
  }
}

export interface LinkAccountOptions {
  emailHint?: string;
  expectedEmail?: string;
}

export async function linkAccountProvider(
  providerId: LinkedProviderId,
  options?: LinkAccountOptions
) {
  if (!auth.currentUser) {
    throw new Error('Sign in first to link another provider.');
  }
  const emailHint = options?.emailHint?.trim().toLowerCase();
  const provider =
    providerId === 'google.com' && emailHint
      ? (() => {
          const hintedGoogle = new GoogleAuthProvider();
          hintedGoogle.setCustomParameters({ prompt: 'select_account', login_hint: emailHint });
          return hintedGoogle;
        })()
      : getOAuthProvider(providerId);

  const cred = await linkWithPopup(auth.currentUser, provider);
  await cred.user.reload().catch(() => {});

  const linkedEntry = cred.user.providerData.find((p) => p.providerId === providerId);
  const linkedEmail = (linkedEntry?.email ?? '').trim().toLowerCase();

  const expectedEmail = options?.expectedEmail?.trim().toLowerCase();
  if (expectedEmail && linkedEmail && linkedEmail !== expectedEmail) {
    await unlink(cred.user, providerId).catch(() => {});
    await cred.user.reload().catch(() => {});
    throw makeAuthError(
      'auth/email-mismatch',
      `Please select the Google account matching ${expectedEmail} (you selected ${linkedEmail}).`
    );
  }

  let verificationEmailSent = false;
  if (cred.user.email && !cred.user.emailVerified) {
    const [linkRes, codeRes] = await Promise.allSettled([
      sendEmailVerification(cred.user),
      sendVerificationCodeEmail(),
    ]);
    verificationEmailSent =
      linkRes.status === 'fulfilled' ||
      (codeRes.status === 'fulfilled' && codeRes.value.delivered);
  }
  return { cred, verificationEmailSent, linkedEmail };
}

export interface VerificationCodeDeliveryResult {
  delivered: boolean;
  configured: boolean;
  message?: string;
  expiresAt?: number;
  retryAfterSeconds?: number;
}

export async function sendVerificationCodeEmail(): Promise<VerificationCodeDeliveryResult> {
  const current = auth.currentUser;
  if (!current) {
    return { delivered: false, configured: false, message: 'Sign in first to request a verification code.' };
  }
  try {
    const idToken = await current.getIdToken();
    const res = await fetch('/api/verification/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });
    const data = (await res.json().catch(() => ({}))) as Partial<VerificationCodeDeliveryResult>;
    return {
      delivered: Boolean(data.delivered),
      configured: data.configured !== false,
      message: typeof data.message === 'string' ? data.message : undefined,
      expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : undefined,
      retryAfterSeconds: typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
    };
  } catch {
    return {
      delivered: false,
      configured: false,
      message: 'Could not reach the verification service right now.',
    };
  }
}

export interface VerificationStatusResult {
  configured: boolean;
  emailVerified: boolean;
  codeVerified: boolean;
  hasActiveCode: boolean;
}

export async function getVerificationStatus(): Promise<VerificationStatusResult | null> {
  const current = auth.currentUser;
  if (!current) return null;
  try {
    const idToken = await current.getIdToken();
    const res = await fetch('/api/verification/status', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as Partial<VerificationStatusResult> | null;
    if (!data) return null;
    return {
      configured: Boolean(data.configured),
      emailVerified: Boolean(data.emailVerified),
      codeVerified: Boolean(data.codeVerified),
      hasActiveCode: Boolean(data.hasActiveCode),
    };
  } catch {
    return null;
  }
}

export async function verifyEmailCode(code: string): Promise<{ verified: boolean; message?: string }> {
  const current = auth.currentUser;
  if (!current) {
    return { verified: false, message: 'Sign in first to verify your email code.' };
  }
  try {
    const idToken = await current.getIdToken();
    const res = await fetch('/api/verification/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code: code.trim() }),
    });
    const data = (await res.json().catch(() => ({}))) as { verified?: boolean; message?: string };
    return {
      verified: Boolean(res.ok && data.verified),
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  } catch {
    return { verified: false, message: 'Unable to verify code right now. Try again.' };
  }
}

export async function sendPasswordReset(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) {
    throw new Error('Sign in first to verify your email address.');
  }
  return sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentUser(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await auth.currentUser.reload();
  return Boolean(auth.currentUser.emailVerified);
}

export async function signOutUser() {
  return signOut(auth);
}

function toSafeLeaderboardDoc(profile: UserProfile) {
  return {
    ...buildLeaderboardPayload(profile),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      const fallback = createInitialProfile({
        uid: user.uid,
        email: (data.email ?? user.email ?? `${user.uid}@unknown.local`).trim().toLowerCase(),
        displayName: data.displayName ?? user.displayName ?? 'ICTE Student',
      });
      // Ensure pre-existing accounts also reserve their email hash against duplicates
      void backfillEmailClaimIfMissing(user.uid, user.email ?? data.email ?? null);
      return {
        ...fallback,
        ...data,
        uid: user.uid,
        email: data.email ?? fallback.email,
        role: data.role === 'admin' || data.role === 'instructor' ? data.role : 'student',
        topicStats: sanitizeTopicStats(data.topicStats),
        levelStats: sanitizeLevelStats(data.levelStats),
        masteredItemIds: normalizeMasteredItemIds(data.masteredItemIds),
        badgeEarnedAt: sanitizeBadgeEarnedAt(data.badgeEarnedAt),
        activityDates: Array.isArray(data.activityDates) ? data.activityDates : [],
        unlockedBadges: Array.isArray(data.unlockedBadges) ? data.unlockedBadges : [],
        lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : '',
        school: typeof data.school === 'string' ? data.school : '',
        country: typeof data.country === 'string' ? data.country : '',
        phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
        bio: typeof data.bio === 'string' ? data.bio : '',
        photoUrl: typeof data.photoUrl === 'string' ? normalizeImageUrl(data.photoUrl) : '',
        coverPhotoUrl: typeof data.coverPhotoUrl === 'string' ? normalizeImageUrl(data.coverPhotoUrl) : '',
        altTabViolations: typeof data.altTabViolations === 'number' ? data.altTabViolations : 0,
        restrictedUntil: typeof data.restrictedUntil === 'number' ? data.restrictedUntil : 0,
      };
    }

    const extra = pendingSignUpProfile;
    pendingSignUpProfile = null;

    const normalizedEmail = (user.email ?? '').trim().toLowerCase();
    const hasRealEmail = normalizedEmail.length >= 3 && !normalizedEmail.endsWith('@unknown.local');
    const isBootstrappedAdmin =
      user.emailVerified && normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const initial: UserProfile = {
      ...createInitialProfile({
        uid: user.uid,
        email: hasRealEmail ? normalizedEmail : `${user.uid}@unknown.local`,
        displayName: extra?.displayName ?? user.displayName ?? 'ICTE Student',
        isBootstrappedAdmin,
      }),
      levelStats: createEmptyLevelStats(),
      masteredItemIds: [],
      badgeEarnedAt: {},
      school: extra?.school ?? '',
      country: extra?.country ?? '',
      phoneNumber: extra?.phoneNumber ?? '',
      altTabViolations: 0,
      restrictedUntil: 0,
      bio: '',
      photoUrl: normalizeImageUrl(user.photoURL ?? ''),
      coverPhotoUrl: '',
      termsAcceptedAt: new Date().toISOString(),
    };

    const batch = writeBatch(db);
    if (hasRealEmail) {
      const emailHash = await computeEmailHash(normalizedEmail);
      batch.set(doc(db, 'emailClaims', emailHash), {
        uid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    if (initial.phoneNumber) {
      const phoneHash = await computePhoneHash(initial.phoneNumber, initial.country);
      if (phoneHash) {
        batch.set(doc(db, 'phoneClaims', phoneHash), {
          uid: user.uid,
          createdAt: serverTimestamp(),
        });
      }
    }
    batch.set(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', user.uid), toSafeLeaderboardDoc(initial));
    await batch.commit();
    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserProgressAndLeaderboard(profile: UserProfile): Promise<void> {
  const current = auth.currentUser;
  const uid = current?.uid;
  if (!uid) {
    throw new Error('Your session expired. Sign in again to save your changes.');
  }
  if (uid !== profile.uid) {
    throw new Error('Your account is still loading. Please wait a moment and try saving again.');
  }
  const path = `users/${uid}`;
  const payload = buildUserProgressPayload(profile);
  const safeLeaderboard = toSafeLeaderboardDoc({
    ...profile,
    displayName: payload.displayName,
    avatarColor: payload.avatarColor,
  });

  try {
    const existingSnap = await getDoc(doc(db, 'users', uid)).catch(() => null);
    const prevPhone =
      existingSnap?.exists() && typeof existingSnap.data().phoneNumber === 'string'
        ? existingSnap.data().phoneNumber
        : '';
    const prevCountry =
      existingSnap?.exists() && typeof existingSnap.data().country === 'string'
        ? existingSnap.data().country
        : undefined;
    const prevPhoneHash = prevPhone ? await computePhoneHash(prevPhone, prevCountry) : '';
    const nextPhoneHash = payload.phoneNumber
      ? await computePhoneHash(payload.phoneNumber, payload.country)
      : '';

    if (nextPhoneHash && nextPhoneHash !== prevPhoneHash) {
      const taken = await isPhoneClaimTakenByOther(payload.phoneNumber, uid, payload.country);
      if (taken) {
        throw makeAuthError(
          'auth/phone-already-in-use',
          'That phone number is already registered to another SyntaxGrid account.'
        );
      }
    }

    const batch = writeBatch(db);
    if (nextPhoneHash && nextPhoneHash !== prevPhoneHash) {
      batch.set(doc(db, 'phoneClaims', nextPhoneHash), {
        uid,
        createdAt: serverTimestamp(),
      });
    }
    if (prevPhoneHash && prevPhoneHash !== nextPhoneHash) {
      batch.delete(doc(db, 'phoneClaims', prevPhoneHash));
    }
    batch.update(doc(db, 'users', uid), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', uid), safeLeaderboard, {
      merge: true,
    });
    await batch.commit();
  } catch (error) {
    const errCode = (error as { code?: string })?.code ?? '';
    if (errCode === 'auth/phone-already-in-use') {
      throw error;
    }
    const { code, message } = extractRawFirestoreError(error);
    const isNotFound = code === 'not-found' || /no document to update|not-found/i.test(message);
    if (isNotFound && current) {
      try {
        const normalizedEmail = (current.email ?? '').trim().toLowerCase();
        const hasRealEmail = normalizedEmail.length >= 3 && !normalizedEmail.endsWith('@unknown.local');
        const batch = writeBatch(db);
        if (hasRealEmail) {
          const emailHash = await computeEmailHash(normalizedEmail);
          const claimRef = doc(db, 'emailClaims', emailHash);
          const claimSnap = await getDoc(claimRef).catch(() => null);
          if (!claimSnap || !claimSnap.exists()) {
            batch.set(claimRef, { uid, createdAt: serverTimestamp() });
          }
        }
        batch.set(doc(db, 'users', uid), {
          uid,
          email: hasRealEmail ? normalizedEmail : `${uid}@unknown.local`,
          role: profile.role === 'admin' && current.emailVerified && normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
            ? 'admin'
            : 'student',
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'leaderboard', uid), safeLeaderboard, { merge: true });
        await batch.commit();
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('totalXp', '>=', 0),
    orderBy('totalXp', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as LeaderboardEntry);
      onData(list);
    },
    (error) => {
      console.error('Leaderboard listener error:', error);
      onError('Unable to load live leaderboard right now.');
    }
  );
}

export async function fetchCustomQuestions(): Promise<QuizQuestion[]> {
  const path = 'questions';
  try {
    const q = query(
      collection(db, path),
      where('topic', 'in', ['programming', 'cybersecurity', 'database', 'it']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as QuizQuestion), isCustom: true }));
  } catch (error) {
    console.warn('Could not fetch custom questions:', error);
    return [];
  }
}

export async function createCustomQuestion(
  question: Omit<QuizQuestion, 'id' | 'authorId' | 'isCustom'>
): Promise<QuizQuestion> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = `cq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `questions/${id}`;
  try {
    const payload = {
      id,
      topic: question.topic,
      difficulty: question.difficulty,
      prompt: question.prompt.trim().slice(0, 500),
      codeSnippet: question.codeSnippet.slice(0, 1200),
      options: question.options.map((o) => o.trim().slice(0, 200)) as [string, string, string, string],
      correctIndex: Math.max(0, Math.min(3, Math.floor(question.correctIndex))),
      explanation: question.explanation.trim().slice(0, 600),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'questions', id), payload);
    return { ...question, id, authorId: uid, isCustom: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomQuestion(questionId: string): Promise<void> {
  const path = `questions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'questions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleByAdmin(targetUid: string, nextRole: UserRole): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', targetUid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMultiplayerMatch(params: {
  mode: MultiplayerMode;
  roomCode: string;
  winnerUid: string;
  player1Uid: string;
  player1Name: string;
  player1Score: number;
  player2Uid: string;
  player2Name: string;
  player2Score: number;
  roundsPlayed: number;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = `match_${Date.now()}_${params.roomCode}`;
  const path = `matches/${id}`;
  try {
    await setDoc(doc(db, 'matches', id), {
      id,
      mode: params.mode,
      roomCode: params.roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8),
      winnerUid: params.winnerUid.slice(0, 128),
      player1Uid: params.player1Uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128),
      player1Name: params.player1Name.trim().slice(0, 40) || 'Player 1',
      player1Score: Math.max(0, Math.floor(params.player1Score)),
      player2Uid: params.player2Uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128),
      player2Name: params.player2Name.trim().slice(0, 40) || 'Player 2',
      player2Score: Math.max(0, Math.floor(params.player2Score)),
      roundsPlayed: Math.max(1, Math.min(20, Math.floor(params.roundsPlayed))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Match record save skipped:', error);
  }
}

export interface StoredMatchRecord {
  id: string;
  mode: MultiplayerMode;
  roomCode: string;
  winnerUid: string;
  player1Uid: string;
  player1Name: string;
  player1Score: number;
  player2Uid: string;
  player2Name: string;
  player2Score: number;
  roundsPlayed: number;
}

export async function fetchUserMatches(uid: string): Promise<StoredMatchRecord[]> {
  const path = 'matches';
  try {
    const q = query(collection(db, path), where('player1Uid', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StoredMatchRecord);
  } catch {
    return [];
  }
}
