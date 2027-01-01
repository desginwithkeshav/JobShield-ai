import type { ScanType } from '../types/scan';
import { getSafeExternalHref } from './validators';

export interface ExtensionHandoffPayload {
  id: string;
  targetTab: ScanType;
  scanText?: string;
  sourceUrl?: string;
  safeSourceHref?: string | null;
  sourceTitle?: string;
}

const MAX_SCAN_TEXT_LENGTH = 30000;
const MAX_TITLE_LENGTH = 180;
const MAX_URL_LENGTH = 2048;

function sanitizeInlineText(raw: string, maxLength: number): string {
  // Strip ASCII control characters to keep UI banners and logs clean.
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Parses URL query params injected by the JobShield Chrome Extension.
 * Never throws on malformed input and sanitizes sourceUrl so unsafe schemes
 * (e.g. javascript:, data:) are never treated as navigable links or pre-filled URLs.
 */
export function parseExtensionHandoff(search: string): ExtensionHandoffPayload | null {
  if (!search || search.trim().length <= 1) return null;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return null;
  }

  const rawText = params.get('scanText')?.trim() ?? '';
  const rawUrl = params.get('sourceUrl')?.trim() ?? '';
  const rawTitle = params.get('sourceTitle')?.trim() ?? '';

  if (!rawText && !rawUrl) {
    return null;
  }

  const scanText = rawText ? rawText.slice(0, MAX_SCAN_TEXT_LENGTH) : undefined;
  const boundedUrl = rawUrl ? rawUrl.slice(0, MAX_URL_LENGTH) : undefined;
  const safeSourceHref = getSafeExternalHref(boundedUrl);
  const sourceUrl = safeSourceHref ?? (boundedUrl && !/^(javascript|data|vbscript|file|blob):/i.test(boundedUrl) ? sanitizeInlineText(boundedUrl, MAX_URL_LENGTH) : undefined);
  const sourceTitle = rawTitle ? sanitizeInlineText(rawTitle, MAX_TITLE_LENGTH) : undefined;

  // If neither usable scanText nor safe sourceUrl remains, ignore the handoff.
  if (!scanText && !sourceUrl) {
    return null;
  }

  return {
    id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    targetTab: scanText ? 'message' : 'url',
    scanText,
    sourceUrl,
    safeSourceHref,
    sourceTitle,
  };
}

/**
 * Removes extension handoff query parameters from the current URL while
 * preserving unrelated query parameters and hash fragments.
 */
export function stripExtensionQueryParams(href: string): string {
  try {
    const parsed = new URL(href);
    parsed.searchParams.delete('scanText');
    parsed.searchParams.delete('sourceUrl');
    parsed.searchParams.delete('sourceTitle');
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

export const SAMPLE_EXTENSION_HANDOFF: Omit<ExtensionHandoffPayload, 'id'> = {
  targetTab: 'message',
  sourceTitle: 'WhatsApp Web — HR Desk Group (Simulated Extension Capture)',
  sourceUrl: 'https://web.whatsapp.com/',
  safeSourceHref: 'https://web.whatsapp.com/',
  scanText:
    'Badi bharti! Ghar baithe daily income ₹3,500–₹6,000 paise kamaye — simple like subscribe earn part-time task. Add contacts in our Telegram group to unlock bonus. Turant apply karein, form fee / joining fee ₹499 UPI bheje within 2 hours slot confirmation ke liye. Call/WhatsApp kare: hr.fastjobs.desk@gmail.com (TCS Remote Hiring).',
};
