export type LinkedProviderId = 'google.com' | 'github.com' | 'facebook.com' | 'microsoft.com';

export interface ProviderDataLike {
  providerId?: string | null;
  email?: string | null;
}

export function isGmailAddress(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex <= 0) return false;
  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  if (!local || /\s/.test(local)) return false;
  return domain === 'gmail.com' || domain === 'googlemail.com';
}

export function extractLinkedProviderIds(
  providerData: ReadonlyArray<ProviderDataLike>,
  extraProviderId?: string | null
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of providerData) {
    const id = typeof entry.providerId === 'string' ? entry.providerId.trim().toLowerCase() : '';
    if (id && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  const extra = typeof extraProviderId === 'string' ? extraProviderId.trim().toLowerCase() : '';
  if (extra && !seen.has(extra)) {
    result.push(extra);
  }
  return result;
}

export function extractLinkedProviderAccounts(
  providerData: ReadonlyArray<ProviderDataLike>
): Record<string, string> {
  const accounts: Record<string, string> = {};
  for (const entry of providerData) {
    const id = typeof entry.providerId === 'string' ? entry.providerId.trim().toLowerCase() : '';
    const email = typeof entry.email === 'string' ? entry.email.trim().toLowerCase() : '';
    if (id && email && !accounts[id]) {
      accounts[id] = email;
    }
  }
  return accounts;
}

export function formatProviderLabel(providerId: string): string {
  switch (providerId.toLowerCase()) {
    case 'google.com':
      return 'Google';
    case 'microsoft.com':
      return 'Microsoft';
    case 'github.com':
      return 'GitHub';
    case 'facebook.com':
      return 'Facebook';
    case 'password':
      return 'Email & Password';
    default:
      return providerId;
  }
}
