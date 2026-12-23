import { Code2, Cpu, Database, Shield, Terminal } from 'lucide-react';

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = 'Initializing ICTE arena...' }: LoadingScreenProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#090B0E] cyber-grid-bg flex flex-col items-center justify-center px-6 text-center"
      data-testid="loading-screen"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center w-36 h-36 mb-7">
        {/* Subtle orbiting IT icon nodes */}
        <span
          className="absolute inset-0 rounded-full border border-cyan-500/20 animate-spin"
          style={{ animationDuration: '12s' }}
          aria-hidden="true"
        />
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 p-2 rounded-lg bg-[#11151B] border border-[#232B36] text-cyan-400">
          <Terminal className="w-4 h-4" />
        </span>
        <span className="absolute top-1/2 -right-2 -translate-y-1/2 p-2 rounded-lg bg-[#11151B] border border-[#232B36] text-emerald-400">
          <Shield className="w-4 h-4" />
        </span>
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 p-2 rounded-lg bg-[#11151B] border border-[#232B36] text-amber-400">
          <Database className="w-4 h-4" />
        </span>
        <span className="absolute top-1/2 -left-2 -translate-y-1/2 p-2 rounded-lg bg-[#11151B] border border-[#232B36] text-rose-400">
          <Code2 className="w-4 h-4" />
        </span>

        {/* Center CPU emblem */}
        <div className="w-16 h-16 rounded-2xl bg-[#11151B] border border-cyan-500/50 flex items-center justify-center shadow-[0_0_28px_rgba(6,182,212,0.18)]">
          <Cpu className="w-8 h-8 text-cyan-400 animate-pulse" />
        </div>
      </div>

      <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-50">
        SyntaxGrid
      </h1>
      <p className="mt-2 text-sm text-slate-400 max-w-sm">
        Interactive Programming, Cybersecurity & Database Arena
      </p>

      <div className="mt-7 w-56 h-1.5 rounded-full bg-[#1C232D] overflow-hidden">
        <div className="h-full w-2/3 rounded-full bg-cyan-400 animate-pulse" />
      </div>
      <p className="mt-3 text-xs font-mono text-slate-500">{message}</p>
    </div>
  );
}
