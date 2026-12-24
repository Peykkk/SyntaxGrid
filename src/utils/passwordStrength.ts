export type PasswordStrengthLabel = 'Weak' | 'Fair' | 'Good' | 'Strong';

export interface PasswordStrengthChecks {
  length: boolean;
  upper: boolean;
  lower: boolean;
  number: boolean;
  special: boolean;
  noCommon: boolean;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: PasswordStrengthLabel;
  percent: number;
  checks: PasswordStrengthChecks;
  missingRequirements: string[];
}

const COMMON_WEAK_PATTERNS = [
  'password',
  '123456',
  '12345678',
  'qwerty',
  'letmein',
  'admin123',
  'iloveyou',
  'welcome',
  'abc123',
  'syntaxgrid',
];

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const lowerPwd = password.toLowerCase();
  const hasRepeatedRun = /(.)\1{3,}/.test(password);
  const hasCommonWord = COMMON_WEAK_PATTERNS.some((p) => lowerPwd.includes(p));

  const checks: PasswordStrengthChecks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9\s]/.test(password),
    noCommon: password.length > 0 && !hasCommonWord && !hasRepeatedRun,
  };

  const missingRequirements: string[] = [];
  if (!checks.length) missingRequirements.push('at least 8 characters');
  if (!checks.upper) missingRequirements.push('an uppercase letter');
  if (!checks.lower) missingRequirements.push('a lowercase letter');
  if (!checks.number) missingRequirements.push('a number');
  if (!checks.special) missingRequirements.push('a special symbol (!@#$%...)');
  if (password.length > 0 && !checks.noCommon) missingRequirements.push('avoid common words or repeated characters');

  if (!password) {
    return {
      score: 0,
      label: 'Weak',
      percent: 0,
      checks,
      missingRequirements,
    };
  }

  let points = 0;
  if (checks.length) points += 1;
  if (password.length >= 12) points += 1;
  if (checks.upper && checks.lower) points += 1;
  if (checks.number) points += 1;
  if (checks.special) points += 1;
  if (!checks.noCommon) points = Math.max(0, points - 2);

  let score: 0 | 1 | 2 | 3 | 4 = 1;
  let label: PasswordStrengthLabel = 'Weak';
  let percent = 25;

  if (points >= 5 && checks.length && checks.upper && checks.lower && checks.number && checks.special && checks.noCommon) {
    score = 4;
    label = 'Strong';
    percent = 100;
  } else if (points >= 4 && checks.length && checks.noCommon) {
    score = 3;
    label = 'Good';
    percent = 75;
  } else if (points >= 2) {
    score = 2;
    label = 'Fair';
    percent = 50;
  }

  return { score, label, percent, checks, missingRequirements };
}

export function validateSignupPasswordFormat(password: string): string | null {
  if (!password) return 'Enter your password.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  const result = evaluatePasswordStrength(password);
  if (
    !result.checks.length ||
    !result.checks.upper ||
    !result.checks.lower ||
    !result.checks.number ||
    !result.checks.special
  ) {
    return `Password must include ${result.missingRequirements.join(', ')}.`;
  }
  if (!result.checks.noCommon) {
    return 'Choose a less predictable password without common words or repeated characters.';
  }
  return null;
}
