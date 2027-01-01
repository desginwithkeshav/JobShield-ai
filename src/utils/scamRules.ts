import type {
  AIAnalysisPayload,
  HybridBreakdown,
  RiskLevel,
  RuleFinding,
  ScanRecord,
  ScanType,
  Severity,
  WarningSign,
} from '../types/scan';
import { sanitizeReportField, sanitizeScanRecord } from './textSanitizer';
import { extractEmails, extractHostnameFromUrl } from './validators';

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'rediffmail.com',
  'gmx.com',
]);

const KNOWN_ENTERPRISE_NAMES = [
  'google',
  'microsoft',
  'amazon',
  'apple',
  'meta',
  'netflix',
  'ibm',
  'infosys',
  'tcs',
  'tata consultancy',
  'wipro',
  'accenture',
  'deloitte',
  'pwc',
  'kpmg',
  'ey',
  'ernst & young',
  'jpmorgan',
  'goldman sachs',
  'morgan stanley',
  'oracle',
  'cisco',
  'adobe',
  'nvidia',
  'intel',
  'salesforce',
  'cognizant',
  'capgemini',
  'hcl',
  'uber',
  'stripe',
  'flipkart',
];

const FREE_HOSTING_DOMAINS = [
  'sites.google.com',
  'wixsite.com',
  'blogspot.com',
  'wordpress.com',
  'weebly.com',
  'notion.site',
  'forms.gle',
  'bit.ly',
  'tinyurl.com',
  't.me',
  'wa.me',
];

const SUSPICIOUS_TLDS = ['.xyz', '.top', '.click', '.vip', '.work', '.loan', '.buzz', '.shop', '.gq', '.tk', '.ml', '.cf'];

function extractSnippet(text: string, matchIndex: number, matchLength: number): string {
  const start = Math.max(0, matchIndex - 28);
  const end = Math.min(text.length, matchIndex + matchLength + 44);
  const raw = text.slice(start, end).replace(/\s+/g, ' ').trim();
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${raw}${suffix}`;
}

export interface RuleCheckInput {
  text?: string;
  companyName?: string;
  recruiterEmail?: string;
  url?: string;
}

export function runClientRuleChecks(input: RuleCheckInput): {
  score: number;
  findings: RuleFinding[];
} {
  const combinedText = [input.text ?? '', input.companyName ?? '', input.recruiterEmail ?? '', input.url ?? '']
    .join('\n')
    .trim();
  const lower = combinedText.toLowerCase();
  const findings: RuleFinding[] = [];

  // 1. Registration / training / deposit / laptop / Hinglish fee demands
  const feeRegex =
    /\b(registration fee|registration charges?|training fee|joining fee|form fee|security deposit|refundable deposit|processing fee|verification fee|onboarding fee|laptop fee|shipping fee|kit fee|certificate fee|upi\s+bheje(?:n|in)?|pay\s+(?:rs\.?|inr|₹|\$|usd)\s*\d+|deposit\s+(?:rs\.?|inr|₹|\$|usd)\s*\d+|transfer\s+(?:rs\.?|inr|₹|\$|usd)\s*\d+|upi\s+(?:id|payment|transfer)|gift\s*card|wire transfer|crypto\s*payment)\b/i;
  const feeMatch = combinedText.match(feeRegex);
  if (feeMatch && feeMatch.index !== undefined) {
    findings.push({
      id: 'fee-demand',
      category: 'Financial Red Flag',
      title: 'Upfront fee or payment demand detected',
      severity: 'critical',
      weight: 34,
      evidence: extractSnippet(combinedText, feeMatch.index, feeMatch[0].length),
      explanation: 'Legitimate employers typically do not require candidates to pay registration, joining, form, security, verification, or equipment fees before onboarding.',
    });
  }

  // 2. Urgent payment / act-immediately / local hiring urgency pressure
  const urgencyRegex =
    /\b(within\s+(?:\d+\s+)?(?:hours?|hrs?|minutes?|mins?)|today only|pay\s+immediately|urgent(?:ly)?\s+(?:confirm|pay|respond|deposit)|last chance|offer expires tonight|slot will be cancelled|limited seats remaining|final reminder to pay|badi\s+bharti|turant\s+apply)\b/i;
  const urgencyMatch = combinedText.match(urgencyRegex);
  if (urgencyMatch && urgencyMatch.index !== undefined) {
    findings.push({
      id: 'urgent-pressure',
      category: 'Coercive Timing',
      title: 'Urgent deadline or pressure language',
      severity: 'high',
      weight: 18,
      evidence: extractSnippet(combinedText, urgencyMatch.index, urgencyMatch[0].length),
      explanation: 'Artificial urgency compresses decision time and is frequently used to discourage independent verification.',
    });
  }

  // 3. Telegram / WhatsApp-only recruitment or interview
  const messagingRegex =
    /\b(interview\s+(?:only\s+)?on\s+(?:telegram|whatsapp)|contact\s+(?:us\s+)?on\s+(?:telegram|whatsapp)|join\s+(?:our\s+)?telegram|whatsapp\s+only|whatsapp\s+kare(?:n|in)?|call\s*\/\s*whatsapp|telegram\s+id|@[\w]+bot|t\.me\/|wa\.me\/|signal\s+app\s+interview)\b/i;
  const messagingMatch = combinedText.match(messagingRegex);
  if (messagingMatch && messagingMatch.index !== undefined) {
    findings.push({
      id: 'messaging-app-only',
      category: 'Contact Channel',
      title: 'Messaging-app-only communication or interview',
      severity: 'high',
      weight: 20,
      evidence: extractSnippet(combinedText, messagingMatch.index, messagingMatch[0].length),
      explanation: 'Moving hiring steps exclusively onto Telegram or WhatsApp avoids corporate email audit trails and applicant tracking portals.',
    });
  }

  // 3b. Hinglish contact-harvesting & task-scam lures
  const taskScamRegex =
    /\b(add\s+contacts|paiye|paise\s+kamay(?:e|ein|o)|ghar\s+baithe|daily\s+income|like[\s,&/-]+subscribe[\s,&/-]+(?:and\s+)?earn|part[\s-]+time\s+task)\b/i;
  const taskScamMatch = combinedText.match(taskScamRegex);
  if (taskScamMatch && taskScamMatch.index !== undefined) {
    findings.push({
      id: 'hinglish-task-scam',
      category: 'Task / Contact Scam',
      title: 'Hinglish task-scam or contact-harvesting lure',
      severity: 'high',
      weight: 24,
      evidence: extractSnippet(combinedText, taskScamMatch.index, taskScamMatch[0].length),
      explanation: 'Phrases promising easy home-based daily income, paid social likes, or asking you to add contacts strongly correlate with Telegram/WhatsApp task scams.',
    });
  }

  // 4. Personal email domain claiming established company / MNC
  const foundEmails = extractEmails(combinedText);
  const personalEmails = foundEmails.filter((email) => {
    const domain = email.split('@')[1] ?? '';
    return FREE_EMAIL_DOMAINS.has(domain);
  });
  const claimedEnterprise = KNOWN_ENTERPRISE_NAMES.find((name) => {
    const wordBoundary = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return wordBoundary.test(input.companyName ?? '') || wordBoundary.test(input.text ?? '');
  });

  if (personalEmails.length > 0 && claimedEnterprise) {
    findings.push({
      id: 'personal-email-mnc',
      category: 'Sender Identity',
      title: 'Personal email domain associated with well-known brand',
      severity: 'critical',
      weight: 30,
      evidence: `${personalEmails[0]} referencing "${claimedEnterprise}"`,
      explanation: 'Large organizations generally send hiring offers and interview invites from verified corporate domains rather than free webmail accounts.',
    });
  } else if (personalEmails.length > 0) {
    findings.push({
      id: 'personal-email-general',
      category: 'Sender Identity',
      title: 'Free personal email domain used for recruiting',
      severity: 'medium',
      weight: 10,
      evidence: personalEmails[0],
      explanation: 'Small startups occasionally use free email providers, so check independently whether this address belongs to the organization.',
    });
  }

  // 5. Unrealistic stipend / easy-money claims
  const stipendRegex =
    /\b(earn\s+(?:₹|rs\.?|inr)\s*(?:[3-9]\d|1\d\d)[,\s]?000\s*(?:\/|\s*per\s*)(?:week|day)|earn\s+\$(?:[2-9]\d{2}|[1-9]\d{3})\s*(?:\/|\s*per\s*)(?:day|week)|no\s+interview\s+required|direct\s+selection|100%\s+guaranteed\s+(?:placement|job|internship)|no\s+experience\s+needed.*?(?:work\s+1|2\s+hours)|simple\s+typing\s+(?:job|task)|like\s+and\s+subscribe\s+(?:task|job)|daily\s+payout)\b/i;
  const stipendMatch = combinedText.match(stipendRegex);
  if (stipendMatch && stipendMatch.index !== undefined) {
    findings.push({
      id: 'unrealistic-compensation',
      category: 'Offer Terms',
      title: 'Unrealistic pay, guaranteed placement, or skipped interview',
      severity: 'high',
      weight: 22,
      evidence: extractSnippet(combinedText, stipendMatch.index, stipendMatch[0].length),
      explanation: 'High guaranteed pay for minimal effort or bypassed interviews is a common recruitment lure indicator.',
    });
  }

  // 6. Sensitive credential / OTP / banking detail request
  const piiRegex =
    /\b(send\s+(?:your\s+)?otp|share\s+(?:your\s+)?(?:otp|pin|password|cvv|net\s*banking)|bank\s+login|verification\s+code\s+sent\s+to\s+your\s+phone|install\s+anydesk|teamviewer\s+code|remote\s+access\s+verification)\b/i;
  const piiMatch = combinedText.match(piiRegex);
  if (piiMatch && piiMatch.index !== undefined) {
    findings.push({
      id: 'credential-request',
      category: 'Data & Credential Risk',
      title: 'Request for OTP, password, banking, or remote-access credentials',
      severity: 'critical',
      weight: 35,
      evidence: extractSnippet(combinedText, piiMatch.index, piiMatch[0].length),
      explanation: 'Never share OTPs, account passwords, card CVVs, or remote desktop access during any hiring process.',
    });
  }

  // 7. Suspicious URL structure (if URL provided)
  if (input.url) {
    const hostname = extractHostnameFromUrl(input.url);
    if (hostname) {
      const usesFreeHost = FREE_HOSTING_DOMAINS.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
      );
      if (usesFreeHost) {
        findings.push({
          id: 'free-host-url',
          category: 'Domain Structure',
          title: 'Hosted on free site builder or URL shortener',
          severity: 'medium',
          weight: 16,
          evidence: hostname,
          explanation: 'Free landing-page builders and shortened URLs obscure the actual organization domain and warrant extra verification.',
        });
      }

      const hasSuspiciousTld = SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld));
      if (hasSuspiciousTld) {
        findings.push({
          id: 'suspicious-tld',
          category: 'Domain Structure',
          title: 'Uncommon high-abuse top-level domain',
          severity: 'medium',
          weight: 14,
          evidence: hostname,
          explanation: 'Certain low-cost top-level domains are disproportionately used for short-lived impersonation portals.',
        });
      }

      const hyphenCount = (hostname.match(/-/g) ?? []).length;
      if (hyphenCount >= 2 || /\b(careers|hr|offer|verify|hiring|portal|jobs)\b/i.test(hostname) && claimedEnterprise && !hostname.endsWith(`${claimedEnterprise.replace(/\s+/g, '')}.com`)) {
        findings.push({
          id: 'lookalike-subdomain-pattern',
          category: 'Domain Structure',
          title: 'Potential lookalike or hyphenated domain pattern',
          severity: 'high',
          weight: 20,
          evidence: hostname,
          explanation: 'Multi-hyphenated or brand-stuffed domains often mimic official career portals while operating independently.',
        });
      }
    }

    if (/^http:\/\//i.test(input.url.trim())) {
      findings.push({
        id: 'insecure-http',
        category: 'Transport Security',
        title: 'Unencrypted HTTP link (no HTTPS)',
        severity: 'medium',
        weight: 12,
        evidence: input.url.trim().slice(0, 80),
        explanation: 'Modern corporate recruiting portals use HTTPS encryption. Avoid submitting personal details over plain HTTP.',
      });
    }
  }

  // 8. Recruiter email domain mismatch against provided URL domain
  if (input.url && input.recruiterEmail && input.recruiterEmail.includes('@')) {
    const urlHost = extractHostnameFromUrl(input.url)?.replace(/^www\./, '');
    const emailDomain = input.recruiterEmail.trim().toLowerCase().split('@')[1];
    if (urlHost && emailDomain && !FREE_EMAIL_DOMAINS.has(emailDomain)) {
      const sameFamily =
        urlHost === emailDomain ||
        urlHost.endsWith(`.${emailDomain}`) ||
        emailDomain.endsWith(`.${urlHost}`);
      if (!sameFamily) {
        findings.push({
          id: 'domain-email-mismatch',
          category: 'Identity Alignment',
          title: 'Recruiter email domain differs from target URL domain',
          severity: 'medium',
          weight: 14,
          evidence: `${emailDomain} vs ${urlHost}`,
          explanation: 'Legitimate third-party agencies or ATS platforms can explain a mismatch, so verify the recruiter’s authorization.',
        });
      }
    }
  }

  // Sum weights with diminishing cap to stay within 0..100
  const rawSum = findings.reduce((acc, f) => acc + f.weight, 0);
  const score = Math.min(100, Math.round(rawSum));
  return { score, findings };
}

export function classifyRiskLevel(score: number): RiskLevel {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 75) return 'Critical';
  if (clamped >= 50) return 'High';
  if (clamped >= 25) return 'Medium';
  return 'Low';
}

export function computeHybridBreakdown(
  ruleScore: number,
  ruleFindings: RuleFinding[],
  aiScore: number,
  scanType: ScanType
): HybridBreakdown {
  // For documents, Gemini vision sees the entire visual file so AI carries higher weight.
  // For text & URLs, deterministic rule checks complement AI reasoning strongly.
  const hasRules = ruleFindings.length > 0;
  let clientRuleWeight = scanType === 'document' ? 0.15 : hasRules ? 0.35 : 0.2;
  let aiWeight = 1 - clientRuleWeight;

  // Ensure critical rule findings aren't overly diluted if an AI under-scores
  const hasCriticalRule = ruleFindings.some((f) => f.severity === 'critical');
  let combined = ruleScore * clientRuleWeight + aiScore * aiWeight;
  if (hasCriticalRule && combined < 60) {
    combined = Math.max(60, Math.min(100, aiScore * 0.45 + ruleScore * 0.55 + 10));
    clientRuleWeight = 0.55;
    aiWeight = 0.45;
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(combined)));

  return {
    clientRuleScore: Math.round(ruleScore),
    aiScore: Math.round(aiScore),
    clientRuleWeight: Number(clientRuleWeight.toFixed(2)),
    aiWeight: Number(aiWeight.toFixed(2)),
    finalScore,
    ruleFindings,
  };
}

export function mergeWarningSigns(
  ruleFindings: RuleFinding[],
  aiWarnings: AIAnalysisPayload['warningSigns']
): WarningSign[] {
  const merged: WarningSign[] = [];
  const seenTitles = new Set<string>();

  for (const rf of ruleFindings) {
    const key = rf.title.toLowerCase();
    seenTitles.add(key);
    merged.push({
      title: rf.title,
      severity: rf.severity,
      evidence: rf.evidence,
      detail: rf.explanation,
      source: 'rule',
    });
  }

  for (const aw of aiWarnings) {
    const normalizedTitle = aw.title.trim().toLowerCase();
    const isDuplicate = Array.from(seenTitles).some(
      (existing) =>
        existing.includes(normalizedTitle.slice(0, 18)) ||
        normalizedTitle.includes(existing.slice(0, 18))
    );
    if (!isDuplicate) {
      merged.push({
        title: aw.title,
        severity: aw.severity,
        evidence: aw.evidence,
        detail: aw.detail,
        source: 'ai',
      });
    } else {
      const idx = merged.findIndex(
        (m) =>
          m.title.toLowerCase().includes(normalizedTitle.slice(0, 18)) ||
          normalizedTitle.includes(m.title.toLowerCase().slice(0, 18))
      );
      if (idx !== -1) {
        merged[idx] = {
          ...merged[idx],
          source: 'both',
          severity: highestSeverity(merged[idx].severity, aw.severity),
        };
      }
    }
  }

  const severityOrder: Record<Severity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  return merged.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

function highestSeverity(a: Severity, b: Severity): Severity {
  const order: Record<Severity, number> = { low: 1, medium: 2, high: 3, critical: 4 };
  return order[a] >= order[b] ? a : b;
}

export function buildScanRecord(params: {
  id: string;
  createdAt?: string;
  type: ScanType;
  title: string;
  subjectLabel: string;
  ruleResult: { score: number; findings: RuleFinding[] };
  aiResult: AIAnalysisPayload;
  inputSnapshot: ScanRecord['inputSnapshot'];
  isSample?: boolean;
}): ScanRecord {
  const breakdown = computeHybridBreakdown(
    params.ruleResult.score,
    params.ruleResult.findings,
    params.aiResult.aiRiskScore,
    params.type
  );
  const riskLevel = classifyRiskLevel(breakdown.finalScore);
  const warningSigns = mergeWarningSigns(params.ruleResult.findings, params.aiResult.warningSigns);

  return sanitizeScanRecord({
    id: params.id,
    createdAt: params.createdAt ?? new Date().toISOString(),
    type: params.type,
    title: sanitizeReportField(params.title, 'Recruitment Risk Assessment'),
    subjectLabel: sanitizeReportField(params.subjectLabel, 'Submitted Lead'),
    riskScore: breakdown.finalScore,
    riskLevel,
    confidence: params.aiResult.confidence,
    summary: params.aiResult.summary,
    evidenceBasedExplanation: params.aiResult.evidenceBasedExplanation,
    warningSigns,
    positiveSignals: params.aiResult.positiveSignals,
    recommendedSteps: params.aiResult.recommendedSteps,
    limitations: params.aiResult.limitations,
    breakdown,
    inputSnapshot: params.inputSnapshot,
    domainVerification: params.aiResult.domainVerification,
    extractedHighlights: params.aiResult.extractedHighlights,
    groundedSources: params.aiResult.groundedSources,
    isSample: params.isSample,
  });
}

export function computeDashboardStats(scans: ScanRecord[]): {
  totalScans: number;
  highOrCriticalCount: number;
  avgRiskScore: number;
  lowRiskCount: number;
} {
  if (scans.length === 0) {
    return {
      totalScans: 0,
      highOrCriticalCount: 0,
      avgRiskScore: 0,
      lowRiskCount: 0,
    };
  }
  const highOrCriticalCount = scans.filter(
    (s) => s.riskLevel === 'High' || s.riskLevel === 'Critical'
  ).length;
  const lowRiskCount = scans.filter((s) => s.riskLevel === 'Low').length;
  const avgRiskScore = Math.round(
    scans.reduce((acc, s) => acc + s.riskScore, 0) / scans.length
  );
  return {
    totalScans: scans.length,
    highOrCriticalCount,
    avgRiskScore,
    lowRiskCount,
  };
}

export function filterScanHistory(
  scans: ScanRecord[],
  options: {
    query: string;
    riskFilter: RiskLevel | 'All';
    typeFilter: ScanType | 'all';
  }
): ScanRecord[] {
  const q = options.query.trim().toLowerCase();
  return scans.filter((scan) => {
    if (options.riskFilter !== 'All' && scan.riskLevel !== options.riskFilter) {
      return false;
    }
    if (options.typeFilter !== 'all' && scan.type !== options.typeFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      scan.title,
      scan.subjectLabel,
      scan.summary,
      scan.inputSnapshot.companyName ?? '',
      scan.inputSnapshot.url ?? '',
      scan.inputSnapshot.fileName ?? '',
      scan.inputSnapshot.recruiterEmail ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function formatReportMarkdown(rawScan: ScanRecord): string {
  const scan = sanitizeScanRecord(rawScan);
  const lines: string[] = [
    `# JobShield AI Risk Report`,
    ``,
    `- **Subject:** ${scan.title}`,
    `- **Scan Type:** ${scan.type === 'message' ? 'Message & JD' : scan.type === 'document' ? 'Offer Letter Document' : 'Job URL & Domain Verification'}`,
    `- **Date:** ${new Date(scan.createdAt).toLocaleString()}`,
    `- **Risk Score:** ${scan.riskScore}/100 (${scan.riskLevel})`,
    `- **Confidence Level:** ${scan.confidence}`,
    `- **Hybrid Breakdown:** Rule Engine ${scan.breakdown.clientRuleScore}/100 (${Math.round(scan.breakdown.clientRuleWeight * 100)}%) · AI Analysis ${scan.breakdown.aiScore}/100 (${Math.round(scan.breakdown.aiWeight * 100)}%)`,
    ``,
    `## Summary`,
    scan.summary,
    ``,
    `## Evidence-Based Explanation`,
    scan.evidenceBasedExplanation,
    ``,
    `## Detected Warning Signs (${scan.warningSigns.length})`,
  ];

  if (scan.warningSigns.length === 0) {
    lines.push('- No prominent warning signs detected in the submitted material.');
  } else {
    for (const sign of scan.warningSigns) {
      lines.push(
        `- **[${sign.severity.toUpperCase()}] ${sign.title}** (${sign.source}) — ${sign.detail} _(Evidence: "${sign.evidence}")_`
      );
    }
  }

  if (scan.positiveSignals.length > 0) {
    lines.push('', '## Reassuring Signals');
    for (const p of scan.positiveSignals) {
      lines.push(`- ${p}`);
    }
  }

  lines.push('', '## Recommended Verification Steps');
  for (const step of scan.recommendedSteps) {
    lines.push(`- [ ] ${step}`);
  }

  if (scan.groundedSources && scan.groundedSources.length > 0) {
    lines.push('', '## Public Web Sources Cited');
    for (const src of scan.groundedSources) {
      lines.push(`- ${src.title ? `${src.title}: ` : ''}${src.url}`);
    }
  }

  lines.push('', '## Confidence & Limitations');
  for (const lim of scan.limitations) {
    lines.push(`- ${lim}`);
  }

  lines.push(
    '',
    '---',
    '_Disclaimer: JobShield AI provides risk-calibrated indicator analysis and does not definitively establish fraud or legitimacy. Never share passwords, OTPs, or upfront payments during hiring._'
  );

  return lines.join('\n');
}
