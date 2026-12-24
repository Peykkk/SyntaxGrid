import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const result = evaluatePasswordStrength(password);

  const labelColor =
    result.score === 4
      ? 'text-emerald-400'
      : result.score === 3
        ? 'text-cyan-400'
        : result.score === 2
          ? 'text-amber-400'
          : 'text-rose-400';

  const barColor =
    result.score === 4
      ? 'bg-emerald-400'
      : result.score === 3
        ? 'bg-cyan-400'
        : result.score === 2
          ? 'bg-amber-400'
          : 'bg-rose-400';

  const checklist = [
    { key: 'length', ok: result.checks.length, label: '8+ chars' },
    { key: 'upper', ok: result.checks.upper, label: 'Uppercase (A-Z)' },
    { key: 'lower', ok: result.checks.lower, label: 'Lowercase (a-z)' },
    { key: 'number', ok: result.checks.number, label: 'Number (0-9)' },
    { key: 'special', ok: result.checks.special, label: 'Symbol (!@#$)' },
  ];

  return (
    <div className="space-y-2 pt-1" data-testid="password-strength-meter">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500">Password strength</span>
        <span className={`font-semibold ${password ? labelColor : 'text-slate-500'}`}>
          {password ? result.label : 'Enter password'}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              password && result.score >= step ? barColor : 'bg-[#1D2430]'
            }`}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-1">
        {checklist.map((item) => (
          <span
            key={item.key}
            className={`inline-flex items-center gap-1 text-[10px] ${
              item.ok ? 'text-emerald-400' : 'text-slate-500'
            }`}
          >
            {item.ok ? (
              <Check className="w-3 h-3 shrink-0" />
            ) : (
              <Circle className="w-2.5 h-2.5 shrink-0 opacity-60" />
            )}
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
