import { ArrowRight, Code2, Database, Lock, Map as MapIcon, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getTracksByTopic,
  type SpecializationTopic,
  type SpecializationTrack,
} from '../data/specializations';
import type { Difficulty, QuizQuestion } from '../data/types';
import { getMapLevelUnlockInfo } from '../game/learningMap';
import { DIFFICULTY_LEVELS } from '../game/quizSession';

interface SpecializationModalProps {
  topic: SpecializationTopic;
  selectedLevel: Difficulty;
  masteredItemIds?: string[];
  customQuestions: QuizQuestion[];
  onChangeLevel: (level: Difficulty) => void;
  onStartTrack: (track: SpecializationTrack, level: Difficulty) => void;
  onStartGeneral: (topic: SpecializationTopic, level: Difficulty) => void;
  onOpenMap: (topic: SpecializationTopic) => void;
  onClose: () => void;
}

const ACCENT_STYLES: Record<SpecializationTrack['accent'], string> = {
  cyan: 'border-cyan-500/40 bg-cyan-500/12 text-cyan-300',
  emerald: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
  amber: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  rose: 'border-rose-500/40 bg-rose-500/12 text-rose-300',
  violet: 'border-violet-500/40 bg-violet-500/12 text-violet-300',
};

export function SpecializationModal({
  topic,
  selectedLevel,
  masteredItemIds,
  customQuestions,
  onChangeLevel,
  onStartTrack,
  onStartGeneral,
  onOpenMap,
  onClose,
}: SpecializationModalProps) {
  const [query, setQuery] = useState('');
  const tracks = useMemo(() => getTracksByTopic(topic), [topic]);
  const isProg = topic === 'programming';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [tracks, query]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isProg ? 'Choose Programming Language' : 'Choose Database Technology'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-[#232B36] bg-[#0F1319] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#1E2530] flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                  isProg
                    ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-400'
                    : 'border-amber-500/40 bg-amber-500/12 text-amber-400'
                }`}
              >
                {isProg ? <Code2 className="w-5 h-5" /> : <Database className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-50">
                  {isProg ? 'Programming Languages' : 'Database Technologies'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  {isProg
                    ? 'Pick a specific language to focus on from Beginner to Advanced.'
                    : 'Choose SQL, NoSQL, document, cache, or graph engines to master.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close picker"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#1A212B] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isProg ? 'Search Python, Java, C#, Rust...' : 'Search MySQL, PostgreSQL, MongoDB...'}
                className="w-full rounded-lg bg-[#090B0E] border border-[#232B36] focus:border-cyan-400 pl-9 pr-3 py-2 text-sm text-slate-100"
              />
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-[#090B0E] border border-[#232B36] self-start sm:self-auto">
              {DIFFICULTY_LEVELS.map((lvl) => {
                const unlock = getMapLevelUnlockInfo(lvl.id, masteredItemIds, customQuestions);
                const activeCls =
                  lvl.id === 'beginner'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : lvl.id === 'intermediate'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-rose-500 text-slate-950 font-semibold';
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={!unlock.unlocked}
                    title={unlock.reason ?? undefined}
                    onClick={() => onChangeLevel(lvl.id)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      !unlock.unlocked
                        ? 'text-slate-600 cursor-not-allowed'
                        : selectedLevel === lvl.id
                          ? `${activeCls} cursor-pointer`
                          : 'text-slate-400 hover:text-slate-100 cursor-pointer'
                    }`}
                  >
                    {!unlock.unlocked && <Lock className="w-3 h-3" />}
                    <span>{lvl.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400">
              No matching {isProg ? 'languages' : 'databases'} found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filtered.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onStartTrack(track, selectedLevel)}
                  className="group text-left rounded-xl border border-[#232B36] bg-[#11151B] hover:border-cyan-500/60 p-4 flex flex-col gap-2.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center justify-center min-w-[2.25rem] h-8 px-2 rounded-md border font-mono text-xs font-bold ${ACCENT_STYLES[track.accent]}`}
                    >
                      {track.badge}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">{track.category}</span>
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-slate-100 group-hover:text-cyan-300 transition-colors">
                      {track.name}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed mt-0.5">{track.description}</p>
                  </div>
                  {track.sampleSyntax && (
                    <code className="block truncate rounded bg-[#090B0E] border border-[#1E2530] px-2.5 py-1.5 font-mono text-[10px] text-slate-300">
                      {track.sampleSyntax}
                    </code>
                  )}
                  <div className="mt-auto pt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 capitalize">
                    <span>Start {selectedLevel}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:px-6 border-t border-[#1E2530] bg-[#0B0E13] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpenMap(topic)}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-cyan-400 cursor-pointer"
          >
            <MapIcon className="w-4 h-4 text-cyan-400" />
            <span>Open {isProg ? 'Programming' : 'Database'} Learning Map</span>
          </button>
          <button
            type="button"
            onClick={() => onStartGeneral(topic, selectedLevel)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171C24] border border-[#2C3644] hover:border-cyan-500/60 text-xs font-semibold text-slate-100 cursor-pointer"
          >
            <span>All {isProg ? 'Programming' : 'Database'} Mix</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
