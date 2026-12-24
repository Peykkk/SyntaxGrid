import {
  Camera,
  CheckCircle2,
  Globe,
  GraduationCap,
  ImagePlus,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Phone,
  Plus,
  Save,
  Shield,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Difficulty, QuizQuestion, TopicId, UserProfile, UserRole } from '../data/types';
import { analyzeWeakSpots } from '../game/adaptiveLearning';
import {
  AVATAR_COLORS,
  BADGE_DEFINITIONS,
  calculateLevelFromXp,
  getLastSevenDaysKeys,
  TOPIC_META,
} from '../game/engine';
import {
  getMapLevelUnlockInfo,
  getOverallLearningProgress,
} from '../game/learningMap';
import {
  createCustomQuestion,
  deleteCustomQuestion,
  fetchAllUsersForAdmin,
  fetchUserMatches,
  formatAuthError,
  linkAccountProvider,
  updateUserRoleByAdmin,
  type LinkedProviderId,
  type StoredMatchRecord,
} from '../lib/firebase';
import {
  COUNTRY_DIAL_CODES,
  findCountryEntry,
  formatPhoneWithCountry,
  getCountryDialCode,
  getCountryPhoneExample,
  stripKnownDialCode,
  validatePhoneForCountry,
} from '../utils/countryCodes';
import {
  compressImageFile,
  isSafeImageUrl,
  MAX_BIO_LENGTH,
  PRESET_COVER_PHOTOS,
  sanitizeBio,
  validateCountry,
  validateSchool,
} from '../utils/profileMedia';
import { isGmailAddress } from '../utils/authProviders';
import { FacebookMark, GithubMark, GoogleMark, MicrosoftMark } from './AuthView';
import { BadgeIcon } from './BadgeIcon';
import { SchoolCombobox } from './SchoolCombobox';

export interface ProfileCustomizationUpdate {
  displayName: string;
  avatarColor: string;
  bio: string;
  photoUrl: string;
  coverPhotoUrl: string;
  school: string;
  country: string;
  phoneNumber: string;
}

interface ProfileViewProps {
  profile: UserProfile;
  isAuthenticated: boolean;
  linkedProviders: string[];
  linkedProviderAccounts?: Record<string, string>;
  onProvidersChanged: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateIdentity: (update: ProfileCustomizationUpdate) => Promise<{ ok: boolean; error?: string }>;
  onStartTopic: (topic: TopicId) => void;
  onOpenMap: (topic?: TopicId) => void;
  customQuestions: QuizQuestion[];
  onQuestionsChanged: () => void;
}

const TOPIC_IDS: TopicId[] = ['programming', 'cybersecurity', 'database', 'it'];

export function ProfileView({
  profile,
  isAuthenticated,
  linkedProviders,
  linkedProviderAccounts = {},
  onProvidersChanged,
  onSignIn,
  onSignOut,
  onUpdateIdentity,
  onStartTopic,
  onOpenMap,
  customQuestions,
  onQuestionsChanged,
}: ProfileViewProps) {
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const coverFileRef = useRef<HTMLInputElement | null>(null);

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [schoolInput, setSchoolInput] = useState(profile.school ?? '');
  const [countryInput, setCountryInput] = useState(profile.country ?? '');
  const [phoneInput, setPhoneInput] = useState(profile.phoneNumber ?? '');
  const [colorInput, setColorInput] = useState(profile.avatarColor);
  const [bioInput, setBioInput] = useState(profile.bio ?? '');
  const [photoInput, setPhotoInput] = useState(profile.photoUrl ?? '');
  const [coverInput, setCoverInput] = useState(profile.coverPhotoUrl ?? '');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState<'avatar' | 'cover' | null>(null);
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Linked providers state
  const [linkBusy, setLinkBusy] = useState<LinkedProviderId | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);

  // Match history
  const [matches, setMatches] = useState<StoredMatchRecord[]>([]);

  // Instructor / Admin question bank form
  const isStaff = isAuthenticated && (profile.role === 'instructor' || profile.role === 'admin');
  const isAdmin = isAuthenticated && profile.role === 'admin';
  const [qTopic, setQTopic] = useState<TopicId>('cybersecurity');
  const [qDiff, setQDiff] = useState<Difficulty>('intermediate');
  const [qPrompt, setQPrompt] = useState('');
  const [qCode, setQCode] = useState('');
  const [qOpts, setQOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplain, setQExplain] = useState('');
  const [qError, setQError] = useState<string | null>(null);
  const [qBusy, setQBusy] = useState(false);

  // Admin role management
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminError, setAdminError] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(profile.displayName);
    setSchoolInput(profile.school ?? '');
    setCountryInput(profile.country ?? '');
    setPhoneInput(profile.phoneNumber ?? '');
    setColorInput(profile.avatarColor);
    setBioInput(profile.bio ?? '');
    setPhotoInput(profile.photoUrl ?? '');
    setCoverInput(profile.coverPhotoUrl ?? '');
  }, [
    profile.displayName,
    profile.school,
    profile.country,
    profile.phoneNumber,
    profile.avatarColor,
    profile.bio,
    profile.photoUrl,
    profile.coverPhotoUrl,
  ]);

  useEffect(() => {
    if (!isAuthenticated) {
      setMatches([]);
      return;
    }
    void fetchUserMatches(profile.uid).then(setMatches);
  }, [isAuthenticated, profile.uid]);

  useEffect(() => {
    if (!isAdmin) {
      setAdminUsers([]);
      return;
    }
    fetchAllUsersForAdmin()
      .then(setAdminUsers)
      .catch(() => setAdminError('Could not load user directory.'));
  }, [isAdmin]);

  const levelInfo = calculateLevelFromXp(profile.totalXp);
  const last7Days = useMemo(() => getLastSevenDaysKeys(), []);
  const weakSpots = useMemo(() => analyzeWeakSpots(profile.topicStats, 2), [profile.topicStats]);
  const overallProgress = useMemo(
    () => getOverallLearningProgress(profile.masteredItemIds, customQuestions),
    [profile.masteredItemIds, customQuestions]
  );
  const intermediateUnlock = useMemo(
    () => getMapLevelUnlockInfo('intermediate', profile.masteredItemIds, customQuestions),
    [profile.masteredItemIds, customQuestions]
  );
  const advancedUnlock = useMemo(
    () => getMapLevelUnlockInfo('advanced', profile.masteredItemIds, customQuestions),
    [profile.masteredItemIds, customQuestions]
  );

  const handleUploadImage = async (kind: 'avatar' | 'cover', file: File | undefined) => {
    if (!file) return;
    setMediaError(null);
    setMediaBusy(kind);
    try {
      const dataUrl =
        kind === 'avatar'
          ? await compressImageFile(file, 192, 192, 0.78)
          : await compressImageFile(file, 960, 320, 0.72);
      if (kind === 'avatar') setPhotoInput(dataUrl);
      else setCoverInput(dataUrl);

      if (!editing && isAuthenticated) {
        const result = await onUpdateIdentity({
          displayName: profile.displayName,
          avatarColor: profile.avatarColor,
          bio: sanitizeBio(profile.bio ?? ''),
          photoUrl: kind === 'avatar' ? dataUrl : (profile.photoUrl ?? ''),
          coverPhotoUrl: kind === 'cover' ? dataUrl : (profile.coverPhotoUrl ?? ''),
          school: profile.school ?? '',
          country: profile.country ?? '',
          phoneNumber: profile.phoneNumber ?? '',
        });
        if (!result.ok) {
          setMediaError(result.error ?? 'Could not save uploaded image.');
          if (kind === 'avatar') setPhotoInput(profile.photoUrl ?? '');
          else setCoverInput(profile.coverPhotoUrl ?? '');
        } else {
          setSavedNotice(true);
          window.setTimeout(() => setSavedNotice(false), 2500);
        }
      }
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setMediaBusy(null);
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setMediaError(null);
    const cleaned = nameInput.trim();
    if (cleaned.length < 2) {
      setMediaError('Display name must be at least 2 characters.');
      return;
    }
    const schoolErr = validateSchool(schoolInput, false);
    if (schoolErr) {
      setMediaError(schoolErr);
      return;
    }
    const countryErr = validateCountry(countryInput, false);
    if (countryErr) {
      setMediaError(countryErr);
      return;
    }
    const formattedPhone = countryInput.trim()
      ? formatPhoneWithCountry(phoneInput, countryInput)
      : phoneInput.trim();
    const phoneErr = validatePhoneForCountry(formattedPhone, countryInput, false);
    if (phoneErr) {
      setMediaError(phoneErr);
      return;
    }
    if (!isSafeImageUrl(photoInput)) {
      setMediaError('Profile picture URL must start with https:// or be an uploaded image.');
      return;
    }
    if (!isSafeImageUrl(coverInput)) {
      setMediaError('Cover photo URL must start with https:// or be an uploaded image.');
      return;
    }
    setSavingIdentity(true);
    try {
      const result = await onUpdateIdentity({
        displayName: cleaned,
        avatarColor: colorInput,
        bio: sanitizeBio(bioInput),
        photoUrl: photoInput.trim(),
        coverPhotoUrl: coverInput.trim(),
        school: schoolInput.trim(),
        country: countryInput.trim(),
        phoneNumber: formattedPhone,
      });
      if (!result.ok) {
        setMediaError(result.error ?? 'Could not save your profile to the cloud. Please try again.');
        return;
      }
      setPhoneInput(formattedPhone);
      setSavedNotice(true);
      setEditing(false);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSavingIdentity(false);
    }
  };

  const handleLinkProvider = async (providerId: LinkedProviderId, label: string) => {
    setLinkError(null);
    setLinkSuccess(null);
    setLinkBusy(providerId);
    try {
      const options =
        providerId === 'google.com' && isGmailAddress(profile.email)
          ? { emailHint: profile.email, expectedEmail: profile.email }
          : undefined;
      const { verificationEmailSent } = await linkAccountProvider(providerId, options);
      onProvidersChanged();
      setLinkSuccess(
        verificationEmailSent
          ? `${label} account linked! A verification email was sent to your address — check your inbox.`
          : `${label} account linked successfully.`
      );
    } catch (err) {
      setLinkError(formatAuthError(err));
    } finally {
      setLinkBusy(null);
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setQError(null);
    if (qPrompt.trim().length < 10) {
      setQError('Prompt must be at least 10 characters.');
      return;
    }
    if (qOpts.some((o) => !o.trim())) {
      setQError('Fill out all 4 answer choices.');
      return;
    }
    if (qExplain.trim().length < 5) {
      setQError('Provide a short explanation.');
      return;
    }
    setQBusy(true);
    try {
      await createCustomQuestion({
        topic: qTopic,
        difficulty: qDiff,
        prompt: qPrompt.trim(),
        codeSnippet: qCode,
        options: qOpts,
        correctIndex: qCorrect,
        explanation: qExplain.trim(),
      });
      setQPrompt('');
      setQCode('');
      setQOpts(['', '', '', '']);
      setQExplain('');
      onQuestionsChanged();
    } catch (err) {
      setQError(err instanceof Error ? err.message : 'Unable to save question.');
    } finally {
      setQBusy(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await deleteCustomQuestion(id);
      onQuestionsChanged();
    } catch {
      setQError('Unable to delete question.');
    }
  };

  const handleRoleChange = async (targetUid: string, nextRole: UserRole) => {
    setAdminError(null);
    try {
      await updateUserRoleByAdmin(targetUid, nextRole);
      setAdminUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, role: nextRole } : u))
      );
    } catch {
      setAdminError('Failed to update role. Check permissions.');
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header Identity Card with Cover Photo, Profile Picture & Bio */}
      <section className="rounded-xl bg-[#11151B] border border-[#232B36] overflow-hidden">
        {/* Cover Photo Banner */}
        <div className="relative h-36 sm:h-48 w-full bg-[#0C1016] overflow-hidden">
          {coverInput && isSafeImageUrl(coverInput) ? (
            <img
              src={coverInput}
              alt="Profile cover photo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-[#0C141F] via-[#10202C] to-[#0D1117]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#11151B] via-[#11151B]/25 to-transparent" aria-hidden="true" />
          <button
            type="button"
            onClick={() => coverFileRef.current?.click()}
            className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090B0E]/85 border border-[#2C3644] text-xs font-medium text-slate-200 hover:border-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{mediaBusy === 'cover' ? 'Updating...' : 'Edit Cover'}</span>
          </button>
        </div>

        {/* Profile Identity Row */}
        <div className="px-6 sm:px-8 pb-6 sm:pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 -mt-12 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
            <div className="relative shrink-0 w-24 h-24">
              {photoInput && isSafeImageUrl(photoInput) ? (
                <img
                  src={photoInput}
                  alt={nameInput || profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 rounded-2xl object-cover border-4 border-[#11151B] bg-[#0D1117]"
                />
              ) : (
                <div
                  className="w-24 h-24 rounded-2xl border-4 border-[#11151B] flex items-center justify-center font-display text-4xl font-bold text-slate-950"
                  style={{ backgroundColor: colorInput }}
                >
                  {(nameInput || profile.displayName).slice(0, 1).toUpperCase()}
                </div>
              )}
              <button
                type="button"
                onClick={() => avatarFileRef.current?.click()}
                aria-label="Upload profile picture"
                className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-[#171C24] border border-[#2C3644] text-slate-200 hover:border-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5 min-w-0 pt-2">
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-50 truncate">
                {profile.displayName}
              </h1>
              <div className="text-xs text-slate-400">
                <span className="capitalize text-cyan-400 font-medium">{profile.role}</span>
                <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                <span>Level {levelInfo.level}</span>
                <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                <span>{isAuthenticated ? profile.email : 'Sign in to sync profile'}</span>
              </div>
              {profile.bio && (
                <p className="text-sm text-slate-300 max-w-xl leading-relaxed pt-0.5">
                  {profile.bio}
                </p>
              )}
              {(profile.school || profile.country || profile.phoneNumber) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 pt-1">
                  {profile.school && (
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-cyan-400" />
                      {profile.school}
                    </span>
                  )}
                  {profile.country && (
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                      {profile.country}
                    </span>
                  )}
                  {profile.phoneNumber && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-amber-400" />
                      {profile.phoneNumber}
                    </span>
                  )}
                </div>
              )}
              <div className="pt-2 max-w-sm space-y-1">
                <div className="flex justify-between text-xs text-slate-400 tabular-nums">
                  <span>Level progress</span>
                  <span>{levelInfo.currentLevelXp.toLocaleString()} / {levelInfo.nextLevelXp.toLocaleString()} XP</span>
                </div>
                <div className="h-1.5 w-full bg-[#1C232D] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-300"
                    style={{ width: `${levelInfo.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span>{editing ? 'Cancel Edit' : savedNotice ? 'Saved!' : 'Edit Profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-sm font-medium text-slate-200 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In / Sign Up</span>
              </button>
            )}
          </div>
        </div>
        {!editing && mediaError && (
          <div className="px-6 sm:px-8 pb-4">
            <p className="text-xs text-rose-400">{mediaError}</p>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Streak & Profile Editor */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-slate-100">Daily Streak</h2>
              <span className="font-mono-tabular text-xl font-semibold text-amber-400">
                {profile.streakDays} {profile.streakDays === 1 ? 'day' : 'days'}
              </span>
            </div>
            <p className="text-xs text-slate-400 tabular-nums">
              Longest streak: {profile.longestStreak} {profile.longestStreak === 1 ? 'day' : 'days'} · Answer any quiz or lab daily to keep it active.
            </p>
            <div className="grid grid-cols-7 gap-2 pt-1">
              {last7Days.map((day) => {
                const active = profile.activityDates.includes(day.key);
                return (
                  <div
                    key={day.key}
                    className={`rounded-lg border py-2.5 text-center text-xs font-medium ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                        : 'bg-[#0D1117] border-[#1E2530] text-slate-500'
                    }`}
                  >
                    {day.label}
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleSaveIdentity}
            className={`rounded-xl bg-[#11151B] border p-6 space-y-4 transition-colors ${
              editing ? 'border-cyan-500/60' : 'border-[#232B36]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-slate-100">Edit Profile</h2>
              {!editing && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Unlock Fields
                </button>
              )}
            </div>

            {/* Hidden file inputs triggered by cover & avatar buttons */}
            <input
              ref={avatarFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                setEditing(true);
                void handleUploadImage('avatar', e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={coverFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                setEditing(true);
                void handleUploadImage('cover', e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div className="space-y-1.5">
              <label htmlFor="display-name-input" className="text-xs font-medium text-slate-400">
                Display Name
              </label>
              <input
                id="display-name-input"
                type="text"
                value={nameInput}
                onFocus={() => setEditing(true)}
                onChange={(e) => setNameInput(e.target.value.slice(0, 40))}
                minLength={2}
                maxLength={40}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3.5 py-2 text-sm text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="school-input" className="text-xs font-medium text-slate-400">
                  School / University
                </label>
                <SchoolCombobox
                  id="school-input"
                  country={countryInput}
                  value={schoolInput}
                  onChange={setSchoolInput}
                  onFocus={() => setEditing(true)}
                  placeholder="Your school or university"
                  inputClassName="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 pl-9 pr-8 py-2 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="country-input" className="text-xs font-medium text-slate-400">
                  Country
                </label>
                <select
                  id="country-input"
                  value={countryInput}
                  onFocus={() => setEditing(true)}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    setCountryInput(nextCountry);
                    setPhoneInput((prev) => {
                      const local = stripKnownDialCode(prev, getCountryDialCode(nextCountry));
                      if (!nextCountry) return local;
                      return local ? formatPhoneWithCountry(local, nextCountry) : '';
                    });
                  }}
                  className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3.5 py-2 text-sm text-slate-100 cursor-pointer"
                >
                  <option value="">Select country</option>
                  {countryInput && !findCountryEntry(countryInput) && (
                    <option value={countryInput}>{countryInput}</option>
                  )}
                  {COUNTRY_DIAL_CODES.map((entry) => (
                    <option key={entry.code} value={entry.name}>
                      {entry.name} ({entry.dialCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="phone-input" className="font-medium text-slate-400">
                  Phone Number
                </label>
                {getCountryDialCode(countryInput) && (
                  <span className="font-mono text-[11px] text-cyan-400">
                    {countryInput} · {getCountryDialCode(countryInput)}
                  </span>
                )}
              </div>
              <div className="flex rounded-lg bg-[#090B0E] border border-[#232B36] focus-within:border-cyan-400 overflow-hidden">
                {getCountryDialCode(countryInput) && (
                  <span className="inline-flex items-center gap-1.5 px-3 bg-[#11151B] border-r border-[#232B36] font-mono text-sm font-semibold text-cyan-300 shrink-0 select-none">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span>{getCountryDialCode(countryInput)}</span>
                  </span>
                )}
                <input
                  id="phone-input"
                  type="tel"
                  value={
                    getCountryDialCode(countryInput)
                      ? stripKnownDialCode(phoneInput, getCountryDialCode(countryInput))
                      : phoneInput
                  }
                  onFocus={() => setEditing(true)}
                  onChange={(e) => {
                    const dial = getCountryDialCode(countryInput);
                    if (dial) {
                      const local = stripKnownDialCode(e.target.value, dial).slice(0, 24);
                      setPhoneInput(local ? formatPhoneWithCountry(local, countryInput) : '');
                    } else {
                      setPhoneInput(e.target.value.slice(0, 32));
                    }
                  }}
                  placeholder={getCountryPhoneExample(countryInput)}
                  className="flex-1 min-w-0 bg-transparent px-3.5 py-2 text-sm text-slate-100 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <label htmlFor="bio-input" className="font-medium">Bio</label>
                <span className="font-mono tabular-nums">{bioInput.length}/{MAX_BIO_LENGTH}</span>
              </div>
              <textarea
                id="bio-input"
                value={bioInput}
                onFocus={() => setEditing(true)}
                onChange={(e) => setBioInput(e.target.value.slice(0, MAX_BIO_LENGTH))}
                rows={3}
                placeholder="ICTE student focusing on full-stack development, SQL, and blue-team security..."
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3.5 py-2 text-sm text-slate-100 resize-y"
              />
            </div>

            {/* Profile Picture */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="avatar-url-input" className="font-medium text-slate-400">
                  Profile Picture
                </label>
                {photoInput && (
                  <button
                    type="button"
                    onClick={() => setPhotoInput('')}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  id="avatar-url-input"
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  value={photoInput.startsWith('data:') ? '' : photoInput}
                  onChange={(e) => setPhotoInput(e.target.value)}
                  placeholder={photoInput.startsWith('data:') ? 'Uploaded image ready — save to apply' : 'https://... or upload image'}
                  className="flex-1 min-w-0 rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  disabled={mediaBusy === 'avatar'}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-medium text-slate-200 hover:border-cyan-500/60 cursor-pointer shrink-0"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{mediaBusy === 'avatar' ? '...' : 'Upload'}</span>
                </button>
              </div>
            </div>

            {/* Cover Photo */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="cover-url-input" className="font-medium text-slate-400">
                  Cover Photo
                </label>
                {coverInput && (
                  <button
                    type="button"
                    onClick={() => setCoverInput('')}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  id="cover-url-input"
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  value={coverInput.startsWith('data:') ? '' : coverInput}
                  onChange={(e) => setCoverInput(e.target.value)}
                  placeholder={coverInput.startsWith('data:') ? 'Uploaded cover ready — save to apply' : 'https://... or pick preset below'}
                  className="flex-1 min-w-0 rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => coverFileRef.current?.click()}
                  disabled={mediaBusy === 'cover'}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] text-xs font-medium text-slate-200 hover:border-cyan-500/60 cursor-pointer shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{mediaBusy === 'cover' ? '...' : 'Upload'}</span>
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-1">
                {PRESET_COVER_PHOTOS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCoverInput(preset.url)}
                    className={`relative aspect-[16/7] rounded-md overflow-hidden border cursor-pointer transition-all ${
                      coverInput === preset.url
                        ? 'border-cyan-400 ring-1 ring-cyan-400'
                        : 'border-[#232B36] opacity-75 hover:opacity-100'
                    }`}
                    title={preset.label}
                    aria-label={`Use ${preset.label} cover photo`}
                  >
                    <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-400">Fallback Avatar Accent</span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColorInput(hex)}
                    className={`w-7 h-7 rounded-md cursor-pointer transition-transform ${
                      colorInput === hex ? 'ring-2 ring-slate-100 ring-offset-2 ring-offset-[#11151B] scale-105' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
              </div>
            </div>

            {mediaError && (
              <p className="text-xs text-rose-400">{mediaError}</p>
            )}

            <button
              type="submit"
              disabled={savingIdentity}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-sm font-semibold hover:bg-cyan-400 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <Save className="w-4 h-4" />
              <span>{savingIdentity ? 'Saving...' : savedNotice ? 'Profile Saved' : 'Save Profile'}</span>
            </button>
          </form>

          {/* Linked Accounts Card */}
          <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-cyan-400" />
              <h2 className="font-display text-2xl font-bold text-slate-100">Linked Accounts</h2>
            </div>
            <p className="text-xs text-slate-400">
              {isAuthenticated
                ? 'Connect Google, Microsoft, GitHub, or Facebook to sign in faster with any provider.'
                : 'Sign in first to link Google, Microsoft, GitHub, or Facebook to your account.'}
            </p>

            {linkError && <p className="text-xs text-rose-400">{linkError}</p>}
            {linkSuccess && <p className="text-xs text-emerald-400">{linkSuccess}</p>}

            <div className="space-y-2.5">
              {(
                [
                  { id: 'google.com', label: 'Google', icon: <GoogleMark /> },
                  { id: 'microsoft.com', label: 'Microsoft', icon: <MicrosoftMark /> },
                  { id: 'github.com', label: 'GitHub', icon: <GithubMark /> },
                  { id: 'facebook.com', label: 'Facebook', icon: <FacebookMark /> },
                ] as const
              ).map((p) => {
                const isLinked = linkedProviders.includes(p.id);
                const linkedEmail = linkedProviderAccounts[p.id];
                const isRecommendedGmail = p.id === 'google.com' && !isLinked && isGmailAddress(profile.email);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#1E2530]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {p.icon}
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-200">{p.label}</div>
                        {isLinked && linkedEmail ? (
                          <div className="text-[11px] text-slate-400 truncate">{linkedEmail}</div>
                        ) : isRecommendedGmail ? (
                          <div className="text-[11px] text-cyan-400/90">Recommended for your @gmail.com email</div>
                        ) : null}
                      </div>
                    </div>
                    {isLinked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Connected
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!isAuthenticated || linkBusy !== null}
                        onClick={() => handleLinkProvider(p.id, p.label)}
                        className="px-3 py-1 rounded-md bg-[#171C24] border border-[#2C3644] text-xs font-medium text-slate-200 hover:border-cyan-500/60 disabled:opacity-45 cursor-pointer shrink-0"
                      >
                        {linkBusy === p.id ? 'Linking...' : 'Link'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Level Unlocks, Weak Spot Analysis, Topic Progress */}
        <section className="lg:col-span-7 space-y-6">
          {/* Level Mastery Unlock Tracker */}
          <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-100">Level Unlock Mastery</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Complete 80% of Beginner learning map modules to unlock Intermediate, and 85% of Intermediate modules to unlock Advanced.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Intermediate Unlock', info: intermediateUnlock, bar: 'bg-amber-400' },
                { label: 'Advanced Unlock', info: advancedUnlock, bar: 'bg-rose-400' },
              ].map(({ label, info, bar }) => (
                <div key={label} className="rounded-lg bg-[#0D1117] border border-[#1E2530] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                      {info.unlocked ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      {label}
                    </span>
                    <span className="font-mono text-slate-300">
                      {info.currentPercent}% / {info.requiredPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#1C232D] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${info.unlocked ? 'bg-emerald-400' : bar}`}
                      style={{ width: `${Math.min(100, info.currentPercent)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {info.unlocked
                      ? 'Unlocked and ready to play.'
                      : `${info.completed}/${info.total} prerequisite modules mastered.`}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Weak Spot Analysis Card */}
          <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-rose-400" />
              <h2 className="font-display text-2xl font-bold text-slate-100">Weak Spot Focus</h2>
            </div>
            {weakSpots.length === 0 ? (
              <p className="text-sm text-slate-400">
                Answer at least 2 questions in any topic to activate adaptive weak-spot detection.
              </p>
            ) : (
              <div className="space-y-3">
                {weakSpots.slice(0, 2).map((ws) => {
                  const meta = TOPIC_META[ws.topic];
                  return (
                    <div
                      key={ws.topic}
                      className="rounded-lg bg-[#0D1117] border border-[#1E2530] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-100">{meta.title}</span>
                          <span
                            className={`font-mono font-semibold ${
                              ws.severity === 'critical'
                                ? 'text-rose-400'
                                : ws.severity === 'needs-focus'
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {ws.accuracy}% ({ws.correct}/{ws.answered})
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{ws.recommendation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartTopic(ws.topic)}
                        className="px-3.5 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer shrink-0"
                      >
                        Train Weak Spot
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-100">Category Progress Tracker</h2>
                <p className="text-sm text-slate-400">
                  Learning map completion across all four ICTE categories ({overallProgress.percent}% overall).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenMap()}
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Open Learning Map
              </button>
            </div>

            <div className="divide-y divide-[#1E2530]">
              {TOPIC_IDS.map((topicId) => {
                const meta = TOPIC_META[topicId];
                const stat = profile.topicStats[topicId];
                const catProg = overallProgress.byCategory[topicId];

                return (
                  <div key={topicId} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{meta.title}</div>
                        <div className="text-xs text-slate-400 tabular-nums">
                          <span className={meta.accentText}>{catProg.label}</span>
                          <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                          <span>{catProg.completed}/{catProg.total} modules ({catProg.percent}%)</span>
                          <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                          <span>{stat.xp} XP</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenMap(topicId)}
                          className="text-xs font-medium text-slate-400 hover:text-cyan-300 cursor-pointer"
                        >
                          Map
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartTopic(topicId)}
                          className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                        >
                          Practice
                        </button>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-[#1C232D] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.accentBar}`}
                        style={{ width: `${Math.max(catProg.completed > 0 ? 4 : 0, catProg.percent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Achievements / Badges */}
      <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">Badges & Achievements</h2>
            <p className="text-sm text-slate-400">Earned automatically and saved permanently to your cloud account.</p>
          </div>
          <span className="font-mono-tabular text-sm text-slate-300">
            {profile.unlockedBadges.length}/{BADGE_DEFINITIONS.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BADGE_DEFINITIONS.map((badge) => {
            const unlocked = profile.unlockedBadges.includes(badge.id);
            const earnedIso = profile.badgeEarnedAt?.[badge.id];
            const earnedLabel = earnedIso
              ? `Unlocked ${new Date(earnedIso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
              : 'Unlocked';
            return (
              <div
                key={badge.id}
                className={`rounded-lg border p-4 flex items-start gap-3 ${
                  unlocked
                    ? 'bg-[#141A23] border-[#2D3A4B]'
                    : 'bg-[#0C1015] border-[#1A2029] opacity-65'
                }`}
              >
                <BadgeIcon icon={badge.icon} accent={badge.accent} unlocked={unlocked} />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-semibold text-slate-100">{badge.title}</div>
                  <div className="text-xs text-slate-400 leading-snug">{badge.description}</div>
                  <div className={`text-[11px] pt-1 ${unlocked ? 'text-emerald-400 font-medium' : 'text-slate-500'}`}>
                    {unlocked ? earnedLabel : badge.criteria}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Multiplayer History */}
      {isAuthenticated && matches.length > 0 && (
        <section className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-slate-100">Recent Multiplayer Matches</h2>
          <div className="divide-y divide-[#1E2530] border border-[#1E2530] rounded-lg overflow-hidden">
            {matches.map((m) => (
              <div key={m.id} className="p-3.5 bg-[#0D1117] flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="text-slate-200">
                  <span className="font-medium">{m.player1Name}</span>
                  <span className="mx-2 text-slate-500">vs.</span>
                  <span className="font-medium">{m.player2Name}</span>
                </div>
                <div className="font-mono-tabular text-xs text-slate-400">
                  <span className="text-cyan-400">{m.player1Score}</span> - <span className="text-rose-400">{m.player2Score}</span> · <span className="capitalize font-sans">{m.mode}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ROLE-BASED CONSOLE: Instructor / Admin Question Bank */}
      {isStaff && (
        <section className="rounded-xl bg-[#11151B] border border-cyan-500/35 p-6 space-y-6">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Question Bank Console ({profile.role})
              </h2>
              <p className="text-xs text-slate-400">
                Role-protected panel to publish or remove custom ICTE questions in Firestore.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateQuestion} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="q-topic" className="text-xs font-medium text-slate-400">Topic</label>
              <select
                id="q-topic"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value as TopicId)}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] px-3 py-2 text-sm text-slate-100"
              >
                <option value="programming">Programming</option>
                <option value="cybersecurity">Cybersecurity</option>
                <option value="database">Database Management</option>
                <option value="it">IT Industry & Cloud</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="q-diff" className="text-xs font-medium text-slate-400">Difficulty</label>
              <select
                id="q-diff"
                value={qDiff}
                onChange={(e) => setQDiff(e.target.value as Difficulty)}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] px-3 py-2 text-sm text-slate-100"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="q-prompt" className="text-xs font-medium text-slate-400">Question Prompt</label>
              <input
                id="q-prompt"
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Ask a practical ICTE question..."
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] px-3.5 py-2 text-sm text-slate-100"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="q-code" className="text-xs font-medium text-slate-400">Code Snippet (optional)</label>
              <textarea
                id="q-code"
                value={qCode}
                onChange={(e) => setQCode(e.target.value)}
                rows={2}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] p-3 font-mono text-xs text-cyan-100"
              />
            </div>

            {qOpts.map((val, i) => (
              <div key={i} className="space-y-1.5">
                <label htmlFor={`q-opt-${i}`} className="text-xs font-medium text-slate-400">
                  Option {i + 1} {qCorrect === i && <span className="text-emerald-400">(Correct)</span>}
                </label>
                <input
                  id={`q-opt-${i}`}
                  value={val}
                  onChange={(e) => {
                    const next = [...qOpts] as [string, string, string, string];
                    next[i] = e.target.value;
                    setQOpts(next);
                  }}
                  className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] px-3 py-2 text-sm text-slate-100"
                />
              </div>
            ))}

            <div className="space-y-1.5">
              <label htmlFor="q-correct" className="text-xs font-medium text-slate-400">Correct Answer</label>
              <select
                id="q-correct"
                value={qCorrect}
                onChange={(e) => setQCorrect(Number(e.target.value))}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] px-3 py-2 text-sm text-slate-100"
              >
                <option value={0}>Option 1</option>
                <option value={1}>Option 2</option>
                <option value={2}>Option 3</option>
                <option value={3}>Option 4</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="q-explain" className="text-xs font-medium text-slate-400">Explanation</label>
              <input
                id="q-explain"
                value={qExplain}
                onChange={(e) => setQExplain(e.target.value)}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] px-3 py-2 text-sm text-slate-100"
              />
            </div>

            {qError && <p className="md:col-span-2 text-xs text-rose-400">{qError}</p>}

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={qBusy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{qBusy ? 'Publishing...' : 'Add Custom Question'}</span>
              </button>
            </div>
          </form>

          {customQuestions.length > 0 && (
            <div className="divide-y divide-[#1E2530] border border-[#1E2530] rounded-lg overflow-hidden">
              {customQuestions.map((cq) => (
                <div key={cq.id} className="p-3.5 bg-[#0D1117] flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm text-slate-100 truncate">{cq.prompt}</div>
                    <div className="text-xs text-slate-500 capitalize">
                      {cq.topic} · {cq.difficulty}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(cq.id)}
                    className="p-2 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    aria-label={`Delete question ${cq.prompt}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ADMIN-ONLY ROLE MANAGEMENT */}
      {isAdmin && (
        <section className="rounded-xl bg-[#11151B] border border-amber-500/35 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Admin Role Management
          </h2>
          {adminError && <p className="text-xs text-rose-400">{adminError}</p>}
          <div className="overflow-x-auto border border-[#1E2530] rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0D1117] border-b border-[#1E2530] text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2029]">
                {adminUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="px-4 py-3 text-slate-100 font-medium">{u.displayName}</td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        aria-label={`Role for ${u.displayName}`}
                        onChange={(e) => handleRoleChange(u.uid, e.target.value as UserRole)}
                        className="rounded-md bg-[#090B0E] border border-[#232B36] px-2.5 py-1 text-xs text-slate-100"
                      >
                        <option value="student">Student</option>
                        <option value="instructor">Instructor</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
