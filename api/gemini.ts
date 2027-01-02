import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '16mb',
    },
  },
};

export interface VercelRequestLike extends IncomingMessage {
  method?: string;
  headers: IncomingMessage['headers'];
  body?: unknown;
}

export interface VercelResponseLike extends ServerResponse {
  status?: (code: number) => VercelResponseLike;
  json?: (body: unknown) => void;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const PRODUCTION_ORIGIN = 'https://getjobshield.vercel.app';
const VERCEL_PREVIEW_HOST_RE = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i;
const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

class ApiRequestError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.statusCode = statusCode;
  }
}

function getHeaderValue(header: string | string[] | undefined): string {
  if (Array.isArray(header)) return header[0]?.trim() ?? '';
  return typeof header === 'string' ? header.trim() : '';
}

export function isAuthorizedOrigin(
  originHeader?: string | string[],
  refererHeader?: string | string[]
): { allowed: boolean; matchedOrigin?: string } {
  const origin = getHeaderValue(originHeader);
  const referer = getHeaderValue(refererHeader);
  const candidate = origin || referer;

  if (!candidate) {
    return { allowed: false };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { allowed: false };
  }

  if (parsed.origin === PRODUCTION_ORIGIN) {
    return { allowed: true, matchedOrigin: parsed.origin };
  }

  if (parsed.protocol === 'https:' && VERCEL_PREVIEW_HOST_RE.test(parsed.hostname)) {
    return { allowed: true, matchedOrigin: parsed.origin };
  }

  if (
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
    LOCALHOST_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    return { allowed: true, matchedOrigin: parsed.origin };
  }

  return { allowed: false };
}

function sendJson(res: VercelResponseLike, statusCode: number, payload: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    const nextRes = statusFn.call(res, statusCode);
    if (nextRes && typeof nextRes.json === 'function') {
      nextRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelRequestLike): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }

  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      throw new ApiRequestError(400, 'Request body must be a JSON object.');
    } catch (err) {
      if (err instanceof ApiRequestError) throw err;
      throw new ApiRequestError(400, 'Invalid JSON request body.');
    }
  }

  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      throw new ApiRequestError(400, 'Request body must be a JSON object.');
    } catch (err) {
      if (err instanceof ApiRequestError) throw err;
      throw new ApiRequestError(400, 'Invalid JSON request body.');
    }
  }

  const maxBodyBytes = 16 * 1024 * 1024;
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBodyBytes) {
        reject(new ApiRequestError(413, 'Request payload exceeds the maximum allowed size.'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve());
    req.on('error', () => reject(new ApiRequestError(400, 'Failed to read request body.')));
  });

  if (totalBytes === 0) {
    throw new ApiRequestError(400, 'Request body is required.');
  }

  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ApiRequestError(400, 'Request body must be a JSON object.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    throw new ApiRequestError(400, 'Invalid JSON request body.');
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new ApiRequestError(500, 'AI analysis service is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isPrivateOrLocalHost(hostname: string): boolean {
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

export function validateSafeHttpUrl(rawUrl: string): {
  valid: boolean;
  normalized?: string;
  hostname?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a URL to verify.' };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: 'URL exceeds the maximum supported length (2,048 characters).' };
  }
  if (/^(javascript|data|vbscript|file|ftp|blob):/i.test(trimmed)) {
    return { valid: false, error: 'Only public http:// and https:// URLs are permitted.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL format is invalid. Include https:// followed by a valid domain.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs containing embedded credentials are not accepted.' };
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    return { valid: false, error: 'Local, private, or internal network addresses cannot be verified.' };
  }
  if (!parsed.hostname.includes('.')) {
    return {
      valid: false,
      error: 'Please provide a fully qualified domain name (for example, https://careers.example.com).',
    };
  }
  return { valid: true, normalized: parsed.toString(), hostname: parsed.hostname };
}

const BASE_ANALYSIS_SYSTEM_INSTRUCTION = `You are JobShield AI, a cautious, evidence-based recruitment risk analyst protecting students and job seekers from internship and job scams.

STRICT SAFETY & TONE RULES:
- Never claim that a company, domain, or individual is definitively fraudulent or a proven scam without direct, concrete evidence. Use objective, risk-calibrated language such as "shows high-risk indicators", "exhibits common impersonation patterns", or "could not be independently verified".
- Never ask users for passwords, OTPs, bank account numbers, Aadhaar/SSN, or payment details.
- Base every warning sign on observable evidence from the provided text, document, or web search results.
- Always state your confidence level ("Low", "Medium", or "High") and explicitly note limitations (e.g., private links cannot be directly crawled, absence of public records does not prove fraud, or scanned image resolution limits).
- Do not fabricate facts, official domains, or scam reports.

Return accurate, well-structured JSON matching the requested schema.`;

const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    aiRiskScore: {
      type: 'number',
      description: 'Risk score from 0 (no risk indicators detected) to 100 (numerous severe scam indicators).',
    },
    summary: {
      type: 'string',
      description: '2-3 sentence objective summary using evidence-based risk language.',
    },
    evidenceBasedExplanation: {
      type: 'string',
      description: 'Detailed paragraph explaining why the risk score was assigned, referencing concrete evidence.',
    },
    warningSigns: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          evidence: { type: 'string', description: 'Short direct quote or observable detail.' },
          detail: { type: 'string', description: 'Why this indicator warrants caution.' },
        },
        required: ['title', 'severity', 'evidence', 'detail'],
      },
    },
    positiveSignals: {
      type: 'array',
      items: { type: 'string' },
      description: 'Observable reassuring signals, if any (e.g., structured interview stages, official corporate domain).',
    },
    recommendedSteps: {
      type: 'array',
      items: { type: 'string' },
      description: 'Concrete, safe verification actions the candidate should take next.',
    },
    confidence: {
      type: 'string',
      enum: ['Low', 'Medium', 'High'],
    },
    limitations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Explicit analysis limitations (what could not be verified or inspected).',
    },
    extractedHighlights: {
      type: 'object',
      properties: {
        roleTitle: { type: 'string' },
        companyName: { type: 'string' },
        compensationMentioned: { type: 'string' },
        contactChannel: { type: 'string' },
        feeMentioned: { type: 'string' },
      },
    },
  },
  required: [
    'aiRiskScore',
    'summary',
    'evidenceBasedExplanation',
    'warningSigns',
    'positiveSignals',
    'recommendedSteps',
    'confidence',
    'limitations',
  ],
};

function sanitizeRiskScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 50;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeSeverity(value: unknown): 'low' | 'medium' | 'high' | 'critical' {
  const s = String(value || '').toLowerCase();
  if (s === 'critical' || s === 'high' || s === 'medium' || s === 'low') {
    return s;
  }
  return 'medium';
}

function normalizeConfidence(value: unknown): 'Low' | 'Medium' | 'High' {
  const s = String(value || '').toLowerCase();
  if (s === 'high') return 'High';
  if (s === 'low') return 'Low';
  return 'Medium';
}

function parseJsonResponse(rawText: string | undefined): Record<string, unknown> {
  if (!rawText || !rawText.trim()) {
    throw new ApiRequestError(502, 'The AI model returned an empty response. Please try again.');
  }
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch?.[1]) {
      return JSON.parse(fenceMatch[1].trim()) as Record<string, unknown>;
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    }
    throw new ApiRequestError(502, 'Unable to parse structured risk assessment from the model response.');
  }
}

function sanitizeTextField(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  let s = value
    .replace(/```(?:json)?/gi, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  s = s.replace(/\s*[)\]}\\"']*\s*\{\s*"?[a-zA-Z_][a-zA-Z0-9_]*"?\s*(?:[:}\]]|$)[\s\S]*$/g, '');
  s = s.replace(/\s*\}\s*\{[\s\S]*$/g, '');
  s = s.replace(/\s*[)\]]\s*\}[\s\S]*$/g, '');
  s = s.replace(
    /\s*[,;]*\s*"(?:companyName|roleTitle|title|subject|summary|aiRiskScore|warningSigns|positiveSignals|recommendedSteps|limitations|extractedHighlights|domainVerification|compensationMentioned|contactChannel|feeMentioned)"\s*(?::|[,}\]]|$)[\s\S]*$/i,
    ''
  );
  s = s.replace(/\s*["'\\]*[{}]+\s*$/g, '');
  s = s.replace(/^[{}]+\s*["'\\]*\s*/g, '');
  s = s.replace(/\s{2,}/g, ' ').trim();
  while (s.endsWith(')')) {
    const openCount = (s.match(/\(/g) || []).length;
    const closeCount = (s.match(/\)/g) || []).length;
    if (closeCount > openCount) {
      s = s.slice(0, -1).trim();
    } else {
      break;
    }
  }
  s = s.replace(/\s*[-–—:,;|]+\s*$/g, '').trim();
  return (s || fallback).slice(0, maxLen);
}

function normalizeAnalysisPayload(
  parsed: Record<string, unknown>,
  extraSources?: Array<{ url: string; title?: string }>
) {
  const rawWarnings = Array.isArray(parsed.warningSigns) ? parsed.warningSigns : [];
  const warningSigns = rawWarnings
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      title: sanitizeTextField(item.title, 140, 'Unspecified Risk Indicator'),
      severity: normalizeSeverity(item.severity),
      evidence: String(item.evidence || 'Observed in provided input').slice(0, 400),
      detail: String(item.detail || 'Warrants independent verification before proceeding.').slice(0, 500),
    }));

  const positiveSignals = Array.isArray(parsed.positiveSignals)
    ? parsed.positiveSignals.map((s) => sanitizeTextField(s, 300)).filter(Boolean).slice(0, 10)
    : [];

  const recommendedSteps = Array.isArray(parsed.recommendedSteps)
    ? parsed.recommendedSteps.map((s) => sanitizeTextField(s, 300)).filter(Boolean).slice(0, 10)
    : [];

  const limitations = Array.isArray(parsed.limitations)
    ? parsed.limitations.map((s) => sanitizeTextField(s, 300)).filter(Boolean).slice(0, 10)
    : [];

  const extracted =
    parsed.extractedHighlights && typeof parsed.extractedHighlights === 'object'
      ? (parsed.extractedHighlights as Record<string, unknown>)
      : undefined;

  const domainVer =
    parsed.domainVerification && typeof parsed.domainVerification === 'object'
      ? (parsed.domainVerification as Record<string, unknown>)
      : undefined;

  return {
    aiRiskScore: sanitizeRiskScore(parsed.aiRiskScore),
    summary: sanitizeTextField(parsed.summary, 700, 'Analysis completed with limited contextual details.'),
    evidenceBasedExplanation: String(
      parsed.evidenceBasedExplanation ||
        'Review the individual indicators and verification steps below before sharing personal information or accepting terms.'
    ).slice(0, 2200),
    warningSigns,
    positiveSignals,
    recommendedSteps:
      recommendedSteps.length > 0
        ? recommendedSteps
        : [
            'Independently locate the organization’s official website and compare contact details.',
            'Confirm the role listing appears on the company’s official careers portal.',
            'Never send money, registration fees, OTPs, or banking credentials to secure an interview or offer.',
          ],
    confidence: normalizeConfidence(parsed.confidence),
    limitations:
      limitations.length > 0
        ? limitations
        : ['Automated risk analysis evaluates indicators and cannot definitively prove legitimacy or fraud.'],
    extractedHighlights: extracted
      ? {
          roleTitle: extracted.roleTitle ? sanitizeTextField(extracted.roleTitle, 140) || undefined : undefined,
          companyName: extracted.companyName ? sanitizeTextField(extracted.companyName, 140) || undefined : undefined,
          compensationMentioned: extracted.compensationMentioned
            ? sanitizeTextField(extracted.compensationMentioned, 140) || undefined
            : undefined,
          contactChannel: extracted.contactChannel
            ? sanitizeTextField(extracted.contactChannel, 140) || undefined
            : undefined,
          feeMentioned: extracted.feeMentioned ? sanitizeTextField(extracted.feeMentioned, 140) || undefined : undefined,
        }
      : undefined,
    domainVerification: domainVer
      ? {
          claimedCompany: domainVer.claimedCompany
            ? sanitizeTextField(domainVer.claimedCompany, 160) || undefined
            : undefined,
          officialDomainFound: domainVer.officialDomainFound
            ? sanitizeTextField(domainVer.officialDomainFound, 200) || undefined
            : undefined,
          emailDomainMatch: (['match', 'mismatch', 'unknown', 'not_provided'].includes(
            String(domainVer.emailDomainMatch)
          )
            ? String(domainVer.emailDomainMatch)
            : 'unknown') as 'match' | 'mismatch' | 'unknown' | 'not_provided',
          careerPagePresence: (['confirmed', 'unverified', 'suspicious', 'unknown'].includes(
            String(domainVer.careerPagePresence)
          )
            ? String(domainVer.careerPagePresence)
            : 'unknown') as 'confirmed' | 'unverified' | 'suspicious' | 'unknown',
          scamReportsFound: (['none_found', 'mentions_found', 'unknown'].includes(String(domainVer.scamReportsFound))
            ? String(domainVer.scamReportsFound)
            : 'unknown') as 'none_found' | 'mentions_found' | 'unknown',
          notes: String(domainVer.notes || '').slice(0, 800),
        }
      : undefined,
    groundedSources: extraSources?.filter((s) => {
      try {
        const u = new URL(s.url);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    }),
  };
}

export async function runGeminiAction(body: Record<string, unknown>) {
  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';

  if (action === 'message') {
    const { text, companyName, recruiterEmail } = body;
    if (typeof text !== 'string' || text.trim().length < 15) {
      throw new ApiRequestError(
        400,
        'Please paste at least 15 characters of a recruitment message, email, or job description.'
      );
    }
    if (text.length > 30000) {
      throw new ApiRequestError(
        400,
        'Input text exceeds the 30,000-character limit. Please trim extraneous signatures or threads.'
      );
    }

    const ai = getGeminiClient();
    const promptLines = [
      'Analyze the following recruitment message, email, DM, or job description for internship/job scam risk indicators.',
      companyName ? `Claimed company (provided by user): ${String(companyName).slice(0, 160)}` : '',
      recruiterEmail ? `Recruiter email (provided by user): ${String(recruiterEmail).slice(0, 200)}` : '',
      '',
      '--- SUBMITTED CONTENT START ---',
      text.trim(),
      '--- SUBMITTED CONTENT END ---',
      '',
      'Examine: fee/deposit demands, personal email domains claiming to represent known firms, urgent payment pressure, messaging-app-only hiring (Telegram/WhatsApp), unrealistic compensation for low requirements, skipping interviews, requests for sensitive documents/OTPs, vague duties, grammar/formatting anomalies, and legitimate positive indicators.',
    ].filter(Boolean);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: BASE_ANALYSIS_SYSTEM_INSTRUCTION,
      input: promptLines.join('\n'),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_JSON_SCHEMA,
      },
    });

    const parsed = parseJsonResponse(interaction.output_text);
    return normalizeAnalysisPayload(parsed);
  }

  if (action === 'document') {
    const { fileName, mimeType, base64Data, notes } = body;
    if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new ApiRequestError(400, 'Unsupported file type. Please upload a PDF, PNG, JPEG, or WebP document.');
    }
    if (typeof base64Data !== 'string' || !base64Data.trim()) {
      throw new ApiRequestError(400, 'No document data was received. Please select a valid PDF or image file.');
    }

    const cleanBase64 = base64Data.trim();
    const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (approxBytes > MAX_UPLOAD_BYTES) {
      throw new ApiRequestError(400, 'Document exceeds the 10 MB maximum file size limit.');
    }

    const headerBuf = Buffer.from(cleanBase64.slice(0, 32), 'base64');
    const isPdf = headerBuf.subarray(0, 4).toString('ascii') === '%PDF';
    const isPng =
      headerBuf[0] === 0x89 && headerBuf[1] === 0x50 && headerBuf[2] === 0x4e && headerBuf[3] === 0x47;
    const isJpeg = headerBuf[0] === 0xff && headerBuf[1] === 0xd8 && headerBuf[2] === 0xff;
    const isWebp =
      headerBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      headerBuf.subarray(8, 12).toString('ascii') === 'WEBP';

    if (
      (mimeType === 'application/pdf' && !isPdf) ||
      (mimeType === 'image/png' && !isPng) ||
      (mimeType === 'image/jpeg' && !isJpeg) ||
      (mimeType === 'image/webp' && !isWebp)
    ) {
      throw new ApiRequestError(400, 'File contents do not match the declared PDF or image format.');
    }

    const safeFileName = typeof fileName === 'string' ? fileName.slice(0, 180) : 'uploaded-offer-letter';
    const ai = getGeminiClient();

    const promptText = [
      `Inspect the attached internship/job offer letter document (${safeFileName}) visually and textually for scam risk indicators.`,
      notes ? `Additional context from user: ${String(notes).slice(0, 1000)}` : '',
      'Check for:',
      '1. Registration, security deposit, laptop shipping, training, or verification fee demands.',
      '2. Payment deadlines, urgency language, UPI/crypto/gift-card/personal bank requests.',
      '3. Letterhead/logo inconsistencies, poor alignment, mismatched fonts, suspicious typos, or missing legal entity details (address, CIN/registration, HR phone, corporate email domain).',
      '4. Unrealistic compensation/stipend vs. role expectations, or guaranteed placement claims.',
      '5. Personal email addresses (Gmail/Yahoo/Outlook) or Telegram/WhatsApp listed as official HR contact.',
      '6. Missing core employment terms (reporting manager, clear duties, start date, standard clauses) or suspicious clauses requesting OTPs/banking PINs.',
      '7. Explicitly note any readability limitations if text is blurry or cropped.',
      'Return JSON matching the required schema.',
    ]
      .filter(Boolean)
      .join('\n');

    const contentBlock =
      mimeType === 'application/pdf'
        ? {
            type: 'document' as const,
            mime_type: mimeType,
            data: cleanBase64,
          }
        : {
            type: 'image' as const,
            mime_type: mimeType,
            data: cleanBase64,
          };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: BASE_ANALYSIS_SYSTEM_INSTRUCTION,
      input: [contentBlock, { type: 'text', text: promptText }],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_JSON_SCHEMA,
      },
    });

    const parsed = parseJsonResponse(interaction.output_text);
    return normalizeAnalysisPayload(parsed);
  }

  if (action === 'url') {
    const { url, companyName, recruiterEmail } = body;
    if (typeof url !== 'string') {
      throw new ApiRequestError(400, 'A valid job or company URL string is required.');
    }

    const validation = validateSafeHttpUrl(url);
    if (!validation.valid || !validation.normalized || !validation.hostname) {
      throw new ApiRequestError(400, validation.error || 'Invalid URL.');
    }

    const cleanCompany = typeof companyName === 'string' ? companyName.trim().slice(0, 160) : '';
    const cleanEmail = typeof recruiterEmail === 'string' ? recruiterEmail.trim().slice(0, 200) : '';
    const ai = getGeminiClient();

    const promptText = `Use Google Search to verify this job posting URL, company identity, and recruiter contact details for recruitment scam risk indicators. Do NOT pretend to have directly crawled the page behind logins, captchas, or private links—explicitly note what can and cannot be verified via public search.

Target URL: ${validation.normalized}
Domain Hostname: ${validation.hostname}
Claimed Company Name: ${cleanCompany || 'Not specified'}
Recruiter Email Address: ${cleanEmail || 'Not provided'}

Research via public web search:
1. Does the domain (${validation.hostname}) match an established company's official website and careers portal, or does it look like a typosquat / lookalike / free hosting domain?
2. Is there an official career page presence for this organization?
3. If a recruiter email is provided, does its domain match the official company domain, or is it a free webmail/unrelated domain?
4. Are there credible public scam reports, warnings, or Reddit/forum/regulatory alerts mentioning this URL, company name, or email domain?
5. What limitations apply (e.g., newly registered or obscure startup, private application form, inability to inspect page scripts or logged-in content)?

Return ONLY a valid JSON object (no markdown commentary outside JSON) with this exact shape:
{
  "aiRiskScore": 0-100 integer,
  "summary": "2-3 sentence objective evidence-based summary",
  "evidenceBasedExplanation": "detailed objective explanation referencing public search findings",
  "warningSigns": [
    { "title": "string", "severity": "low|medium|high|critical", "evidence": "string", "detail": "string" }
  ],
  "positiveSignals": ["string"],
  "recommendedSteps": ["string"],
  "confidence": "Low|Medium|High",
  "limitations": ["string"],
  "domainVerification": {
    "claimedCompany": "string",
    "officialDomainFound": "string or empty if unknown",
    "emailDomainMatch": "match|mismatch|unknown|not_provided",
    "careerPagePresence": "confirmed|unverified|suspicious|unknown",
    "scamReportsFound": "none_found|mentions_found|unknown",
    "notes": "concise factual summary of verification checks"
  },
  "extractedHighlights": {
    "companyName": "string",
    "contactChannel": "string"
  }
}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: BASE_ANALYSIS_SYSTEM_INSTRUCTION,
      input: promptText,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const sourceMap = new Map<string, { url: string; title?: string }>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !sourceMap.has(ann.url)) {
                sourceMap.set(ann.url, { url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    const sources = Array.from(sourceMap.values()).slice(0, 10);
    const parsed = parseJsonResponse(interaction.output_text);
    return normalizeAnalysisPayload(parsed, sources);
  }

  throw new ApiRequestError(400, 'Unsupported analysis action. Use "message", "document", or "url".');
}

export function toSafeHttpError(err: unknown): { status: number; message: string } {
  if (err instanceof ApiRequestError) {
    return { status: err.statusCode, message: err.message };
  }

  const errorObj = err as { status?: number; statusCode?: number; message?: string };
  const rawStatus = Number(errorObj?.statusCode || errorObj?.status || 500);
  const rawMessage = typeof errorObj?.message === 'string' ? errorObj.message : '';

  if (rawStatus === 401 || rawStatus === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 403,
      message: 'AI analysis service authorization failed. Please verify the server configuration.',
    };
  }

  if (rawStatus === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Analysis quota limit reached temporarily. Please wait a moment and try again.',
    };
  }

  if (rawStatus >= 400 && rawStatus < 500) {
    return {
      status: rawStatus,
      message: 'The analysis request could not be processed. Please review your input and try again.',
    };
  }

  return {
    status: 500,
    message: 'Unable to complete AI risk analysis right now. Please try again shortly.',
  };
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike): Promise<void> {
  res.setHeader('Vary', 'Origin');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const authCheck = isAuthorizedOrigin(req.headers.origin, req.headers.referer);
  if (!authCheck.allowed) {
    sendJson(res, 403, { error: 'Forbidden: requests are only accepted from authorized origins.' });
    return;
  }

  if (authCheck.matchedOrigin && getHeaderValue(req.headers.origin)) {
    res.setHeader('Access-Control-Allow-Origin', authCheck.matchedOrigin);
  }

  try {
    const body = await readJsonBody(req);
    const result = await runGeminiAction(body);
    sendJson(res, 200, result);
  } catch (err) {
    const safeError = toSafeHttpError(err);
    const rawDetail = err instanceof Error ? err.message : 'Unknown error';
    console.error('[JobShield /api/gemini Error]', safeError.status, rawDetail);
    sendJson(res, safeError.status, { error: safeError.message });
  }
}
