import { Award, Bug, Cpu, Database, Flame, Shield, Swords, Terminal } from 'lucide-react';
import type { BadgeDefinition } from '../data/types';

interface BadgeIconProps {
  icon: BadgeDefinition['icon'];
  accent: BadgeDefinition['accent'];
  unlocked: boolean;
}

const ACCENT_MAP: Record<BadgeDefinition['accent'], string> = {
  cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  amber: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
  rose: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
  violet: 'text-violet-400 bg-violet-500/10 border-violet-500/30',
};

export function BadgeIcon({ icon, accent, unlocked }: BadgeIconProps) {
  const cls = unlocked
    ? ACCENT_MAP[accent]
    : 'text-slate-600 bg-[#0D1117] border-[#1F2733]';

  const iconCls = 'w-5 h-5';
  return (
    <div className={`w-11 h-11 rounded-lg border flex items-center justify-center shrink-0 ${cls}`}>
      {icon === 'terminal' && <Terminal className={iconCls} />}
      {icon === 'shield' && <Shield className={iconCls} />}
      {icon === 'database' && <Database className={iconCls} />}
      {icon === 'flame' && <Flame className={iconCls} />}
      {icon === 'swords' && <Swords className={iconCls} />}
      {icon === 'bug' && <Bug className={iconCls} />}
      {icon === 'award' && <Award className={iconCls} />}
      {icon === 'cpu' && <Cpu className={iconCls} />}
    </div>
  );
}
