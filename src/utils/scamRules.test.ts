import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRiskLevel,
  computeDashboardStats,
  computeHybridBreakdown,
  filterScanHistory,
  formatReportMarkdown,
  runClientRuleChecks,
  buildScanRecord,
} from './scamRules';

test('detects registration fee, urgency, Telegram interview, and personal email claiming MNC', () => {
  const result = runClientRuleChecks({
    companyName: 'Accenture',
    recruiterEmail: 'accenture.hr.desk@gmail.com',
    text: 'Congratulations! You are selected with no interview required. Pay ₹1,999 refundable registration fee within 2 hours via UPI to confirm your slot. Interview only on Telegram @accenture_bot.',
  });

  const ids = result.findings.map((f) => f.id);
  assert.ok(ids.includes('fee-demand'));
  assert.ok(ids.includes('urgent-pressure'));
  assert.ok(ids.includes('messaging-app-only'));
  assert.ok(ids.includes('personal-email-mnc'));
  assert.ok(result.score >= 75, `expected score >= 75, got ${result.score}`);
});

test('scores clean legitimate internship message as low risk', () => {
  const result = runClientRuleChecks({
    companyName: 'Northwind Analytics',
    recruiterEmail: 'maya.patel@northwindanalytics.com',
    text: 'Thank you for applying for the Summer Software Engineering Internship. We would like to schedule a 45-minute technical interview next Tuesday via Google Meet. Please select a slot through our careers portal.',
  });

  assert.equal(result.findings.length, 0);
  assert.equal(result.score, 0);
});

test('classifies risk tiers correctly at boundaries', () => {
  assert.equal(classifyRiskLevel(0), 'Low');
  assert.equal(classifyRiskLevel(24), 'Low');
  assert.equal(classifyRiskLevel(25), 'Medium');
  assert.equal(classifyRiskLevel(49), 'Medium');
  assert.equal(classifyRiskLevel(50), 'High');
  assert.equal(classifyRiskLevel(74), 'High');
  assert.equal(classifyRiskLevel(75), 'Critical');
  assert.equal(classifyRiskLevel(100), 'Critical');
});

test('hybrid scoring prevents critical rule findings from being diluted to low risk', () => {
  const ruleRes = runClientRuleChecks({
    text: 'Please pay a $150 onboarding registration fee immediately and send your OTP to verify.',
  });
  const breakdown = computeHybridBreakdown(ruleRes.score, ruleRes.findings, 20, 'message');
  assert.ok(breakdown.finalScore >= 60, `expected >= 60, got ${breakdown.finalScore}`);
});

test('flags free site hosting and insecure HTTP in URL rule checks', () => {
  const res = runClientRuleChecks({
    url: 'http://careers-tcs-offer.wixsite.com/apply',
    companyName: 'TCS',
    recruiterEmail: 'hr@gmail.com',
  });
  const ids = res.findings.map((f) => f.id);
  assert.ok(ids.includes('free-host-url'));
  assert.ok(ids.includes('insecure-http'));
});

test('dashboard stats, filtering, and markdown export work accurately', () => {
  const s1 = buildScanRecord({
    id: 'a',
    type: 'message',
    title: 'Alpha Scam Offer',
    subjectLabel: 'Alpha Corp',
    ruleResult: runClientRuleChecks({ text: 'Pay registration fee within 1 hour via Telegram only.' }),
    aiResult: {
      aiRiskScore: 88,
      summary: 'Shows critical risk indicators.',
      evidenceBasedExplanation: 'Multiple payment demands found.',
      warningSigns: [{ title: 'Payment demand', severity: 'critical', evidence: 'registration fee', detail: 'Unsafe.' }],
      positiveSignals: [],
      recommendedSteps: ['Do not pay fees.'],
      confidence: 'High',
      limitations: ['Static text only.'],
    },
    inputSnapshot: { label: 'Message', contentPreview: 'Pay registration fee...' },
  });

  const s2 = buildScanRecord({
    id: 'b',
    type: 'url',
    title: 'Legit Careers Page',
    subjectLabel: 'stripe.com',
    ruleResult: { score: 0, findings: [] },
    aiResult: {
      aiRiskScore: 8,
      summary: 'Shows low risk indicators.',
      evidenceBasedExplanation: 'Matches official careers portal.',
      warningSigns: [],
      positiveSignals: ['Official HTTPS domain'],
      recommendedSteps: ['Apply normally.'],
      confidence: 'High',
      limitations: ['Public search snapshot only.'],
    },
    inputSnapshot: { label: 'URL', contentPreview: 'https://stripe.com/jobs', url: 'https://stripe.com/jobs' },
  });

  const stats = computeDashboardStats([s1, s2]);
  assert.equal(stats.totalScans, 2);
  assert.equal(stats.highOrCriticalCount, 1);
  assert.equal(stats.lowRiskCount, 1);

  const filtered = filterScanHistory([s1, s2], { query: 'stripe', riskFilter: 'All', typeFilter: 'url' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'b');

  const md = formatReportMarkdown(s1);
  assert.ok(md.includes('JobShield AI Risk Report'));
  assert.ok(md.includes('Alpha Scam Offer'));
  assert.ok(md.includes('Confidence & Limitations'));
});

test('detects Hinglish task-scam and contact-harvesting phrases', () => {
  const result = runClientRuleChecks({
    text: 'Ghar baithe daily income ₹4000 paise kamaye! Simple like subscribe earn part-time task. Add contacts and paiye ₹500 bonus.',
  });
  const ids = result.findings.map((f) => f.id);
  assert.ok(ids.includes('hinglish-task-scam'));
  assert.ok(result.score >= 24);
});

test('detects Hinglish fee, local urgency, and call/whatsapp phrases', () => {
  const result = runClientRuleChecks({
    text: 'Badi bharti! Turant apply karein. Joining fee / form fee and registration charge ₹499 UPI bheje. Call/WhatsApp kare for instant slot.',
  });
  const ids = result.findings.map((f) => f.id);
  assert.ok(ids.includes('fee-demand'));
  assert.ok(ids.includes('urgent-pressure'));
  assert.ok(ids.includes('messaging-app-only'));
  assert.ok(result.score >= 70, `expected score >= 70, got ${result.score}`);
});

