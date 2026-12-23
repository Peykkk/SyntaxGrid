import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Clock,
  Code2,
  Cpu,
  Database,
  FlaskConical,
  Play,
  Shield,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TopicId } from '../data/types';
import {
  getTimeUntilUtcMidnight,
  type EvaluatedDailyTask,
} from '../game/dailyTasks';

interface DailyTasksCardProps {
  tasks: EvaluatedDailyTask[];
  variant?: 'grid' | 'compact';
  onStartTask: (task: EvaluatedDailyTask) => void;
  onClaimTask: (taskId: string) => void;
}

function TaskIcon({ task }: { task: EvaluatedDailyTask }) {
  if (task.kind === 'lab') return <FlaskConical className="w-4 h-4 text-emerald-400" />;
  if (task.kind === 'correct') return <Target className="w-4 h-4 text-amber-400" />;
  if (task.kind === 'session') return <Zap className="w-4 h-4 text-cyan-400" />;
  if (task.kind === 'topic') {
    const t: TopicId | undefined = task.focusTopic;
    if (t === 'programming') return <Code2 className="w-4 h-4 text-cyan-400" />;
    if (t === 'cybersecurity') return <Shield className="w-4 h-4 text-emerald-400" />;
    if (t === 'database') return <Database className="w-4 h-4 text-amber-400" />;
    return <Cpu className="w-4 h-4 text-rose-400" />;
  }
  return <Play className="w-4 h-4 text-cyan-400" />;
}

export function DailyTasksCard({
  tasks,
  variant = 'grid',
  onStartTask,
  onClaimTask,
}: DailyTasksCardProps) {
  const [countdown, setCountdown] = useState(() => getTimeUntilUtcMidnight());

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getTimeUntilUtcMidnight()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const doneCount = tasks.filter((t) => t.completed).length;
  const claimedCount = tasks.filter((t) => t.claimed).length;
  const totalBonusXp = tasks.reduce((sum, t) => sum + t.xpReward, 0);
  const overallPercent = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  if (variant === 'compact') {
    return (
      <section
        className="rounded-xl border border-[#232B36] bg-[#11151B] p-5 space-y-4"
        data-testid="daily-tasks-panel"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>Daily Tasks</span>
            </div>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {doneCount}/{tasks.length} done · up to +{totalBonusXp} XP
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-400">
            <Clock className="w-3 h-3 text-slate-500" />
            {countdown}
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-[#1C232D] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${Math.max(doneCount > 0 ? 6 : 0, overallPercent)}%` }}
          />
        </div>

        <div className="space-y-2.5">
          {tasks.map((task) => {
            const readyToClaim = task.completed && !task.claimed;
            return (
              <div
                key={task.id}
                className={`rounded-lg border p-3 space-y-2 transition-colors ${
                  task.claimed
                    ? 'border-emerald-500/25 bg-[#0C1214]'
                    : readyToClaim
                      ? 'border-cyan-400/50 bg-cyan-500/8'
                      : 'border-[#1E2530] bg-[#0B0E13]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-[#161C25] border border-[#232B36] flex items-center justify-center shrink-0">
                      <TaskIcon task={task} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {task.title}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {task.current}/{task.target} · <span className="text-cyan-300 font-mono">+{task.xpReward} XP</span>
                      </div>
                    </div>
                  </div>

                  {task.claimed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Done
                    </span>
                  ) : readyToClaim ? (
                    <button
                      type="button"
                      onClick={() => onClaimTask(task.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0 transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      Claim
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartTask(task)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#161C25] border border-[#2A3442] hover:border-cyan-400/60 hover:text-cyan-300 text-slate-200 font-medium text-[11px] cursor-pointer shrink-0 transition-colors"
                    >
                      Go
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="h-1 w-full rounded-full bg-[#1C232D] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      task.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.max(task.current > 0 ? 6 : 0, task.progressPercent)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      className="space-y-5"
      aria-label="Daily tasks"
      data-testid="daily-tasks-panel"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400">
            <CalendarCheck2 className="w-4 h-4" />
            <span>Daily Tasks · Resets in {countdown}</span>
          </div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-100 mt-1">
            Today&apos;s Objectives
          </h2>
          <p className="text-sm text-slate-400 mt-0.5 tabular-nums">
            {doneCount}/{tasks.length} completed · {claimedCount}/{tasks.length} rewards claimed (up to +{totalBonusXp} bonus XP)
          </p>
        </div>

        <div className="w-full sm:w-56 space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-400">Daily progress</span>
            <span className="font-mono font-semibold text-cyan-300">{overallPercent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#1C232D] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(doneCount > 0 ? 5 : 0, overallPercent)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {tasks.map((task) => {
          const readyToClaim = task.completed && !task.claimed;
          return (
            <article
              key={task.id}
              className={`flex flex-col rounded-xl border p-5 space-y-4 transition-colors ${
                task.claimed
                  ? 'border-emerald-500/30 bg-[#0D1416]'
                  : readyToClaim
                    ? 'border-cyan-400/55 bg-[#111A22]'
                    : 'border-[#232B36] bg-[#11151B] hover:border-[#344152]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-[#161D27] border border-[#25303F] flex items-center justify-center">
                  <TaskIcon task={task} />
                </span>
                <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                  +{task.xpReward} XP
                </span>
              </div>

              <div className="space-y-1 flex-1">
                <h3 className="text-base font-bold text-slate-100 leading-snug">{task.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{task.description}</p>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-slate-400">Progress</span>
                  <span className="font-mono font-semibold text-slate-100">
                    {task.current}/{task.target}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#1C232D] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      task.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.max(task.current > 0 ? 6 : 0, task.progressPercent)}%` }}
                  />
                </div>

                {task.claimed ? (
                  <div className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs font-semibold text-emerald-300">
                    <Check className="w-3.5 h-3.5" />
                    <span>Reward Claimed</span>
                  </div>
                ) : readyToClaim ? (
                  <button
                    type="button"
                    onClick={() => onClaimTask(task.id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Claim +{task.xpReward} XP</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartTask(task)}
                    className="w-full inline-flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#171C24] border border-[#26303D] hover:border-cyan-500/60 hover:text-cyan-300 text-slate-100 font-medium text-xs cursor-pointer transition-colors"
                  >
                    <span>Start Objective</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
