import type { ScanRecord } from '../types/scan';

/**
 * Strips stray or malformed trailing JSON fragments (e.g., `)}{"companyName"}`,
 * `{"roleTitle":"Intern"}`, unmatched braces, or trailing markdown fences)
 * from parsed AI text fields without altering legitimate parenthetical notes.
 */
export function sanitizeReportField(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') {
    return fallback;
  }

  let s = value
    // Remove markdown code fence markers if leaked
    .replace(/```(?:json)?/gi, '')
    // Normalize newlines/tabs to single spaces for compact metadata fields
    .replace(/[\r\n\t]+/g, ' ')
    .trim();

  if (!s) return fallback;

  // Strip malformed trailing/embedded JSON fragments starting with optional closing
  // punctuation + opening brace + JSON key (e.g., ` )}{"companyName"}` or `{"roleTitle":...`).
  s = s.replace(/\s*[)\]}\\"']*\s*\{\s*"?[a-zA-Z_][a-zA-Z0-9_]*"?\s*(?:[:}\]]|$)[\s\S]*$/g, '');

  // Strip trailing `}{...` or `)}...` fragments
  s = s.replace(/\s*\}\s*\{[\s\S]*$/g, '');
  s = s.replace(/\s*[)\]]\s*\}[\s\S]*$/g, '');

  // Strip stray quoted schema key remnants such as `, "companyName": ...`
  s = s.replace(
    /\s*[,;]*\s*"(?:companyName|roleTitle|title|subject|summary|aiRiskScore|warningSigns|positiveSignals|recommendedSteps|limitations|extractedHighlights|domainVerification|compensationMentioned|contactChannel|feeMentioned)"\s*(?::|[,}\]]|$)[\s\S]*$/i,
    ''
  );

  // Strip unmatched trailing JSON delimiters / quotes
  s = s.replace(/\s*["'\\]*[{}]+\s*$/g, '');
  s = s.replace(/^[{}]+\s*["'\\]*\s*/g, '');

  // Collapse repeated whitespace
  s = s.replace(/\s{2,}/g, ' ').trim();

  // Remove a lone trailing unmatched `)` (preserve balanced `(Remote)` or `(claimed)`)
  while (s.endsWith(')')) {
    const openCount = (s.match(/\(/g) || []).length;
    const closeCount = (s.match(/\)/g) || []).length;
    if (closeCount > openCount) {
      s = s.slice(0, -1).trim();
    } else {
      break;
    }
  }

  // Remove a lone trailing unmatched `(`
  while (s.endsWith('(')) {
    s = s.slice(0, -1).trim();
  }

  // Remove orphaned trailing separator punctuation left after stripping fragments
  s = s.replace(/\s*[-–—:,;|]+\s*$/g, '').trim();

  // Strip surrounding stray quotes only if completely wrapping the string
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1).trim();
  }

  return s || fallback;
}

/**
 * Returns a copy of a ScanRecord with all display/export metadata fields sanitized
 * against stray JSON artifacts (including older scans already stored in Firestore).
 */
export function sanitizeScanRecord(scan: ScanRecord): ScanRecord {
  const highlights = scan.extractedHighlights
    ? {
        roleTitle: scan.extractedHighlights.roleTitle
          ? sanitizeReportField(scan.extractedHighlights.roleTitle) || undefined
          : undefined,
        companyName: scan.extractedHighlights.companyName
          ? sanitizeReportField(scan.extractedHighlights.companyName) || undefined
          : undefined,
        compensationMentioned: scan.extractedHighlights.compensationMentioned
          ? sanitizeReportField(scan.extractedHighlights.compensationMentioned) || undefined
          : undefined,
        contactChannel: scan.extractedHighlights.contactChannel
          ? sanitizeReportField(scan.extractedHighlights.contactChannel) || undefined
          : undefined,
        feeMentioned: scan.extractedHighlights.feeMentioned
          ? sanitizeReportField(scan.extractedHighlights.feeMentioned) || undefined
          : undefined,
      }
    : undefined;

  const domainVerification = scan.domainVerification
    ? {
        ...scan.domainVerification,
        claimedCompany: scan.domainVerification.claimedCompany
          ? sanitizeReportField(scan.domainVerification.claimedCompany) || undefined
          : undefined,
        officialDomainFound: scan.domainVerification.officialDomainFound
          ? sanitizeReportField(scan.domainVerification.officialDomainFound) || undefined
          : undefined,
      }
    : undefined;

  return {
    ...scan,
    title: sanitizeReportField(scan.title, 'Recruitment Risk Assessment'),
    subjectLabel: sanitizeReportField(scan.subjectLabel, 'Submitted Lead'),
    extractedHighlights: highlights,
    domainVerification,
    warningSigns: scan.warningSigns.map((sign) => ({
      ...sign,
      title: sanitizeReportField(sign.title, 'Risk Indicator'),
    })),
    inputSnapshot: {
      ...scan.inputSnapshot,
      companyName: scan.inputSnapshot.companyName
        ? sanitizeReportField(scan.inputSnapshot.companyName) || undefined
        : undefined,
    },
  };
}
