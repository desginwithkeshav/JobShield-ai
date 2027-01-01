import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeReportField, sanitizeScanRecord } from './textSanitizer.ts';
import type { ScanRecord } from '../types/scan.ts';

test('sanitizeReportField strips malformed trailing JSON fragments like )}{"companyName"}', () => {
  assert.equal(
    sanitizeReportField('Software Engineering Intern )}{"companyName"}'),
    'Software Engineering Intern'
  );
  assert.equal(
    sanitizeReportField('Infosys Global Talent{"roleTitle":"Remote Intern"}'),
    'Infosys Global Talent'
  );
  assert.equal(
    sanitizeReportField('Acme Labs"}{"companyName":"Acme"}'),
    'Acme Labs'
  );
  assert.equal(
    sanitizeReportField('Remote Data Entry )}{"companyName": "Fake", "roleTitle": "Clerk"}'),
    'Remote Data Entry'
  );
  assert.equal(
    sanitizeReportField('TechCorp, "companyName": "TechCorp"'),
    'TechCorp'
  );
  assert.equal(
    sanitizeReportField('Offer Verification — {"summary":"test"}'),
    'Offer Verification'
  );
});

test('sanitizeReportField preserves legitimate balanced parentheses, emails, and URLs', () => {
  assert.equal(
    sanitizeReportField('Infosys Global Talent (claimed)'),
    'Infosys Global Talent (claimed)'
  );
  assert.equal(
    sanitizeReportField('Frontend Intern (React / TypeScript)'),
    'Frontend Intern (React / TypeScript)'
  );
  assert.equal(
    sanitizeReportField('infosys.onboarding.hr@gmail.com'),
    'infosys.onboarding.hr@gmail.com'
  );
  assert.equal(
    sanitizeReportField('tcs-global-internship-offer.wixsite.com'),
    'tcs-global-internship-offer.wixsite.com'
  );
});

test('sanitizeReportField falls back cleanly when input is only stray JSON', () => {
  assert.equal(
    sanitizeReportField(')}{"companyName"}', 'Recruitment Risk Assessment'),
    'Recruitment Risk Assessment'
  );
  assert.equal(sanitizeReportField('   ', 'Fallback Title'), 'Fallback Title');
});

test('sanitizeScanRecord cleans title, subjectLabel, extractedHighlights, and warning titles', () => {
  const dirty: ScanRecord = {
    id: 'scan-dirty-1',
    createdAt: '2027-01-01T12:00:00.000Z',
    type: 'message',
    title: 'Software Intern )}{"companyName"}',
    subjectLabel: 'Acme Corp{"companyName"}',
    riskScore: 42,
    riskLevel: 'Medium',
    confidence: 'Medium',
    summary: 'Summary text.',
    evidenceBasedExplanation: 'Explanation text.',
    warningSigns: [
      {
        title: 'Urgent Reply )}{"severity"}',
        severity: 'medium',
        evidence: 'reply now',
        detail: 'Pressure phrase detected.',
        source: 'ai',
      },
    ],
    positiveSignals: [],
    recommendedSteps: ['Verify on official website.'],
    limitations: ['Automated check.'],
    breakdown: {
      clientRuleScore: 20,
      aiScore: 54,
      clientRuleWeight: 0.35,
      aiWeight: 0.65,
      finalScore: 42,
      ruleFindings: [],
    },
    inputSnapshot: {
      label: 'Recruitment Message / JD',
      contentPreview: 'Hello world',
      companyName: 'Acme Corp){"roleTitle"}',
    },
    extractedHighlights: {
      companyName: 'Acme Corp )}{"roleTitle"}',
      roleTitle: 'Software Intern{"compensationMentioned"}',
    },
  };

  const clean = sanitizeScanRecord(dirty);
  assert.equal(clean.title, 'Software Intern');
  assert.equal(clean.subjectLabel, 'Acme Corp');
  assert.equal(clean.extractedHighlights?.companyName, 'Acme Corp');
  assert.equal(clean.extractedHighlights?.roleTitle, 'Software Intern');
  assert.equal(clean.inputSnapshot.companyName, 'Acme Corp');
  assert.equal(clean.warningSigns[0].title, 'Urgent Reply');
});
