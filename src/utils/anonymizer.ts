import type { FlaggedPattern } from '../types/auth';
import type { ScanRecord } from '../types/scan';
import { extractHostnameFromUrl } from './validators';

export const SCAM_CATEGORIES = [
  'Advance Fee / Registration Scam',
  'Lookalike Portal / Impersonation',
  'Telegram / Off-Platform Hiring',
  'Unrealistic Stipend / Task Scam',
  'Credential / OTP Phishing',
  'Other Suspicious Pattern',
] as const;

export type ScamCategory = (typeof SCAM_CATEGORIES)[number];

/**
 * Masks potentially identifying fragments (emails, phone numbers, UPI IDs, long IDs)
 * before storing anonymized user notes in the public/moderation collection.
 */
export function redactPii(text: string): string {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '[redacted]@$1')
    .replace(/[a-zA-Z0-9._%+-]+@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|paytm|upi)/gi, '[redacted-upi]')
    .replace(/(?:\+?\d[\d\s\-()]{7,}\d)/g, '[redacted-number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 320);
}

/**
 * Extracts only the domain portion from an email string (never the local username).
 */
export function extractEmailDomainOnly(email: string | undefined): string {
  if (!email || !email.includes('@')) return '';
  const parts = email.trim().toLowerCase().split('@');
  const domain = parts[parts.length - 1] ?? '';
  return domain.replace(/[^a-z0-9.-]/g, '').slice(0, 120);
}

/**
 * Infers the closest scam category from detected warning signs and rule IDs.
 */
export function inferScamCategory(scan: ScanRecord): ScamCategory {
  const combined = scan.warningSigns.map((w) => `${w.title} ${w.detail}`).join(' ').toLowerCase();
  if (/otp|password|cvv|banking|remote-access|anydesk/.test(combined)) {
    return 'Credential / OTP Phishing';
  }
  if (/fee|deposit|registration|training fee|upi|payment/.test(combined)) {
    return 'Advance Fee / Registration Scam';
  }
  if (/lookalike|wixsite|site builder|domain|impersonat|mismatch/.test(combined)) {
    return 'Lookalike Portal / Impersonation';
  }
  if (/telegram|whatsapp|messaging-app/.test(combined)) {
    return 'Telegram / Off-Platform Hiring';
  }
  if (/stipend|pay|guaranteed|typing job|task/.test(combined)) {
    return 'Unrealistic Stipend / Task Scam';
  }
  return 'Other Suspicious Pattern';
}

export function isScanEligibleForFlagging(scan: ScanRecord): boolean {
  return scan.riskLevel === 'High' || scan.riskLevel === 'Critical';
}

/**
 * Constructs a strictly anonymized FlaggedPattern payload containing zero raw
 * messages, phone numbers, email usernames, or uploaded document contents.
 */
export function buildAnonymizedPattern(params: {
  scan: ScanRecord;
  submittedByUid: string;
  category?: string;
  summaryNote?: string;
  id?: string;
  submittedAt?: string;
}): FlaggedPattern {
  const { scan, submittedByUid } = params;
  const emailDomain = extractEmailDomainOnly(scan.inputSnapshot.recruiterEmail || scan.subjectLabel);
  const urlHost = scan.inputSnapshot.url ? extractHostnameFromUrl(scan.inputSnapshot.url) ?? '' : '';
  const suspiciousDomain = (urlHost || emailDomain || 'unspecified-source').slice(0, 180);

  const warningTags = Array.from(
    new Set(scan.warningSigns.map((w) => w.title.trim().slice(0, 80)).filter(Boolean))
  ).slice(0, 8);

  const fallbackNote = `${scan.riskLevel}-risk ${
    scan.type === 'message' ? 'recruitment message' : scan.type === 'document' ? 'offer letter' : 'job portal URL'
  } pattern (${scan.warningSigns.length} indicator(s) detected).`;

  return {
    id: params.id ?? `pat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: (params.category?.trim() || inferScamCategory(scan)).slice(0, 120),
    suspiciousDomain,
    emailDomain,
    riskScore: Math.max(0, Math.min(100, Math.round(scan.riskScore))),
    riskLevel: scan.riskLevel,
    warningTags,
    summaryNote: redactPii(params.summaryNote?.trim() || fallbackNote),
    status: 'pending',
    submittedByUid,
    submittedAt: params.submittedAt ?? new Date().toISOString(),
  };
}

export interface AdminPatternStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  topCategories: Array<{ category: string; count: number }>;
  topDomains: Array<{ domain: string; count: number }>;
}

export function computeAdminPatternStats(patterns: FlaggedPattern[]): AdminPatternStats {
  const categoryMap = new Map<string, number>();
  const domainMap = new Map<string, number>();

  let pending = 0;
  let approved = 0;
  let rejected = 0;

  for (const p of patterns) {
    if (p.status === 'pending') pending += 1;
    else if (p.status === 'approved') approved += 1;
    else if (p.status === 'rejected') rejected += 1;

    categoryMap.set(p.category, (categoryMap.get(p.category) ?? 0) + 1);
    const domainKey = p.suspiciousDomain || p.emailDomain || 'unknown';
    if (domainKey && domainKey !== 'unspecified-source') {
      domainMap.set(domainKey, (domainMap.get(domainKey) ?? 0) + 1);
    }
  }

  const topCategories = Array.from(categoryMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topDomains = Array.from(domainMap.entries())
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    total: patterns.length,
    pending,
    approved,
    rejected,
    topCategories,
    topDomains,
  };
}

export function canAccessAdminDashboard(role: string | undefined): boolean {
  return role === 'admin';
}
