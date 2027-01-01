export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export type AllowedDocumentMime = (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

export interface UrlValidationResult {
  valid: boolean;
  normalized?: string;
  hostname?: string;
  error?: string;
}

export function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const clean = lower.replace(/^\[|\]$/g, '');
  if (/^127\./.test(clean)) return true;
  if (/^10\./.test(clean)) return true;
  if (/^169\.254\./.test(clean)) return true;
  if (/^192\.168\./.test(clean)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
  if (/^fe80:/i.test(clean) || /^fc/i.test(clean) || /^fd/i.test(clean)) return true;
  return false;
}

export function validateJobUrl(raw: string): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a job listing or company URL to verify.' };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: 'URL exceeds the 2,048-character limit.' };
  }
  if (/^(javascript|data|vbscript|file|ftp|blob):/i.test(trimmed)) {
    return { valid: false, error: 'Unsupported scheme. Only public http:// or https:// URLs are allowed.' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'URLs cannot contain spaces.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Enter a valid full URL starting with https:// (for example, https://careers.example.com/role).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs with embedded credentials are blocked for safety.' };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { valid: false, error: 'Local, loopback, and private network addresses cannot be verified.' };
  }
  if (!parsed.hostname.includes('.') || parsed.hostname.startsWith('.') || parsed.hostname.endsWith('.')) {
    return { valid: false, error: 'Enter a valid public domain name (e.g., example.com).' };
  }

  return {
    valid: true,
    normalized: parsed.toString(),
    hostname: parsed.hostname.toLowerCase(),
  };
}

export function validateEmailOptional(raw: string): { valid: boolean; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true };
  if (trimmed.length > 254) {
    return { valid: false, error: 'Email address is too long.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(trimmed)) {
    return { valid: false, error: 'Enter a valid email address or leave this field blank.' };
  }
  return { valid: true };
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateOfferDocument(file: { name: string; type: string; size: number }): FileValidationResult {
  const allowedSet = new Set<string>(ALLOWED_DOCUMENT_MIME_TYPES);
  if (!allowedSet.has(file.type)) {
    return {
      valid: false,
      error: 'Unsupported file format. Upload a PDF, PNG, JPEG, or WebP offer letter.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the 10 MB limit.`,
    };
  }
  return { valid: true };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getSafeExternalHref(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractEmails(text: string): string[] {
  const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
  return Array.from(new Set(matches.map((e) => e.toLowerCase())));
}

export function extractHostnameFromUrl(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}
