import { LogIn, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { LeaderboardEntry } from '../data/types';

type SortKey = 'totalXp' | 'multiplayerWins' | 'streakDays' | 'accuracy';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
  currentUid: string | null;
  isAuthenticated: boolean;
  onSignIn: () => void;
}

const SORT_TABS: { id: SortKey; label: string }[] = [
  { id: 'totalXp', label: 'Global XP' },
  { id: 'multiplayerWins', label: 'Battle Wins' },
  { id: 'streakDays', label: 'Daily Streaks' },
  { id: 'accuracy', label: 'Accuracy' },
];

export function LeaderboardView({
  entries,
  loading,
  error,
  currentUid,
  isAuthenticated,
  onSignIn,
}: LeaderboardViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>('totalXp');

  const sorted = useMemo(() => {
    return [...entries].sort((a, b) => b[sortKey] - a[sortKey] || b.totalXp - a.totalXp);
  }, [entries, sortKey]);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-bold tracking-tight text-slate-50">
            Real-Time Leaderboard
          </h1>
          <p className="text-sm text-slate-400">
            Live public rankings synced directly from player scores, battle wins, and active streaks.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Leaderboard sorting"
          className="inline-flex items-center p-1 rounded-lg bg-[#11151B] border border-[#232B36] self-start md:self-auto overflow-x-auto max-w-full"
        >
          {SORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={sortKey === tab.id}
              onClick={() => setSortKey(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortKey === tab.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {!isAuthenticated && (
        <div className="rounded-xl bg-[#11151B] border border-[#232B36] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-300">
            Sign in with Google to publish your XP, streak, and multiplayer victories to the live leaderboard.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in to Rank</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <section className="rounded-xl bg-[#11151B] border border-[#232B36] overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading live rankings...</div>
        ) : sorted.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-slate-200">Rankings Are Open</h2>
            <p className="text-sm text-slate-400 max-w-sm mx-auto">
              Be the first ICTE student to sign in, complete a quiz sprint, and claim the top slot on the live board.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0D1117] border-b border-[#1E2530] text-xs font-medium text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 w-16">Rank</th>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5 text-right">Level</th>
                  <th className="px-5 py-3.5 text-right">XP</th>
                  <th className="px-5 py-3.5 text-right">Wins</th>
                  <th className="px-5 py-3.5 text-right">Streak</th>
                  <th className="px-5 py-3.5 text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2029]">
                {sorted.map((entry, idx) => {
                  const isMe = entry.uid === currentUid;
                  return (
                    <tr
                      key={entry.uid}
                      className={isMe ? 'bg-cyan-500/8' : 'hover:bg-[#141922] transition-colors'}
                    >
                      <td className="px-5 py-3.5 font-mono-tabular text-sm font-semibold text-slate-300">
                        #{idx + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <span
                            className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                            style={{ backgroundColor: entry.avatarColor }}
                          >
                            {entry.displayName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="font-medium text-slate-100 truncate">
                              {entry.displayName}
                              {isMe && <span className="ml-2 text-xs text-cyan-400">(You)</span>}
                            </div>
                            <div className="text-xs text-slate-500 capitalize">
                              {entry.role} · {entry.unlockedBadgeCount} badges
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-tabular text-slate-200">
                        Lv. {entry.level}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-tabular font-semibold text-cyan-400">
                        {entry.totalXp.toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-tabular text-slate-200">
                        {entry.multiplayerWins}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-tabular text-amber-400">
                        {entry.streakDays}d
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-tabular text-emerald-400">
                        {entry.accuracy}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
