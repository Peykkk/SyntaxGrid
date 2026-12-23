import { ArrowLeft, FileText, Mail, ShieldCheck, Trash2 } from 'lucide-react';

export const TERMS_SECTIONS = [
  {
    title: '1. Educational Purpose',
    body: 'SyntaxGrid provides interactive ICTE learning quizzes, SQL sandboxes, coding exercises, and simulated firewall defense scenarios strictly for authorized educational practice.',
  },
  {
    title: '2. Responsible Cybersecurity Conduct',
    body: 'All security scenarios run inside isolated simulations. You agree not to apply offensive payloads or attack techniques against any real system, network, or account without explicit written permission.',
  },
  {
    title: '3. Accounts, Privacy & Linked Providers',
    body: 'Your display name, XP, streak, badges, and leaderboard ranking are visible to other learners. Email addresses stay private to you and site administrators. You may optionally link Google, Microsoft, GitHub, or Facebook to your account.',
  },
  {
    title: '4. Fair Play & User Content',
    body: 'Do not upload offensive, copyrighted, or malicious images as profile or cover photos, and do not exploit multiplayer rooms, automate submissions, or harass other students.',
  },
  {
    title: '5. Availability & Data',
    body: 'This platform is provided as-is for learning. Cloud progress is stored in Firebase Firestore; you may sign out or update your profile bio and photos at any time.',
  },
];

const PRIVACY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'When you sign in or create an account via Email/Password, Google, Microsoft, GitHub, or Facebook, SyntaxGrid stores your Firebase user ID, email address, display name, optional bio, optional profile picture and cover photo, role, XP, streaks, topic accuracy, badges, and match history.',
  },
  {
    title: '2. How We Use Your Data',
    body: 'We use your account data solely to authenticate you, save your quiz and lab progress across sessions, run real-time multiplayer battles, display the public leaderboard, and show your customizable student profile.',
  },
  {
    title: '3. Public vs. Private Information',
    body: 'Your display name, avatar accent color, XP, level, daily streak, accuracy, badge count, and multiplayer wins appear on the public leaderboard. Your email address and linked OAuth credentials remain private and are never shown to other students.',
  },
  {
    title: '4. Third-Party Services & Storage',
    body: 'Authentication and cloud data storage are powered by Google Firebase (Firebase Authentication and Cloud Firestore). Uploaded profile and cover images are resized and compressed in your browser before saving. Interface preferences (like reduced motion or default difficulty) are stored locally in your browser.',
  },
  {
    title: '5. Cookies & Local Storage',
    body: 'SyntaxGrid uses browser local storage only to remember your Terms & Conditions acceptance, learning preferences, and completed practice lab markers. We do not sell personal information or run third-party advertising trackers.',
  },
  {
    title: '6. Changes to This Policy',
    body: 'We may update this Privacy Policy as new learning features are added. Material changes will be reflected on this page with an updated effective date.',
  },
];

interface LegalPageProps {
  onBack: () => void;
  onSwitchDoc: () => void;
}

export function PrivacyPolicyView({ onBack, onSwitchDoc }: LegalPageProps) {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to SyntaxGrid</span>
        </button>
        <button
          type="button"
          onClick={onSwitchDoc}
          className="inline-flex items-center gap-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>View Terms & Conditions</span>
        </button>
      </div>

      <article className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-10 space-y-8">
        <header className="flex items-start gap-4 border-b border-[#1E2530] pb-6">
          <div className="w-11 h-11 rounded-lg bg-cyan-500/12 border border-cyan-500/35 flex items-center justify-center text-cyan-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-50">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              SyntaxGrid ICTE Learning Platform · Effective December 19, 2026
            </p>
          </div>
        </header>

        <div className="space-y-6">
          {PRIVACY_SECTIONS.map((section) => (
            <section key={section.title} className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-100">{section.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{section.body}</p>
            </section>
          ))}

          <section
            id="data-deletion"
            className="rounded-lg bg-[#0D1117] border border-[#232B36] p-5 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm">
              <Trash2 className="w-4 h-4 text-rose-400" />
              <h2>User Data Deletion Instructions</h2>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              You can remove your bio, profile picture, and cover photo anytime from your Profile page. To request permanent deletion of your SyntaxGrid account, leaderboard entry, and stored progress—including accounts connected via Google, Microsoft, GitHub, or Facebook—email the platform administrator from your registered address:
            </p>
            <a
              href="mailto:ralphalen6@gmail.com?subject=SyntaxGrid%20Data%20Deletion%20Request"
              className="inline-flex items-center gap-2 text-sm font-medium text-cyan-400 hover:text-cyan-300"
            >
              <Mail className="w-4 h-4" />
              <span>ralphalen6@gmail.com</span>
            </a>
            <p className="text-xs text-slate-500">
              Please include your account email and display name. Verified deletion requests are processed within 30 days.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}

export function TermsView({ onBack, onSwitchDoc }: LegalPageProps) {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to SyntaxGrid</span>
        </button>
        <button
          type="button"
          onClick={onSwitchDoc}
          className="inline-flex items-center gap-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>View Privacy Policy</span>
        </button>
      </div>

      <article className="rounded-xl bg-[#11151B] border border-[#232B36] p-6 sm:p-10 space-y-8">
        <header className="flex items-start gap-4 border-b border-[#1E2530] pb-6">
          <div className="w-11 h-11 rounded-lg bg-cyan-500/12 border border-cyan-500/35 flex items-center justify-center text-cyan-400 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-50">
              Terms & Conditions
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              SyntaxGrid platform rules, responsible cybersecurity conduct, and fair-play policy.
            </p>
          </div>
        </header>

        <div className="space-y-6">
          {TERMS_SECTIONS.map((section) => (
            <section key={section.title} className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-100">{section.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
