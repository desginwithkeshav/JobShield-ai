import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnonymizedPattern,
  canAccessAdminDashboard,
  computeAdminPatternStats,
  extractEmailDomainOnly,
  inferScamCategory,
  isScanEligibleForFlagging,
  redactPii,
} from './anonymizer';
import { SEEDED_SAMPLE_SCANS } from '../data/presets';

test('redactPii removes email usernames, phone numbers, and UPI handles', () => {
  const input = 'Call +91 98765 43210 or email john.doe@fakehr.xyz or pay john.scam@okaxis immediately.';
  const cleaned = redactPii(input);
  assert.ok(!cleaned.includes('john.doe'));
  assert.ok(!cleaned.includes('98765'));
  assert.ok(!cleaned.includes('john.scam@okaxis'));
  assert.ok(cleaned.includes('[redacted]@fakehr.xyz'));
  assert.ok(cleaned.includes('[redacted-number]'));
  assert.ok(cleaned.includes('[redacted-upi]'));
});

test('extractEmailDomainOnly returns domain without local username', () => {
  assert.equal(extractEmailDomainOnly('HR.Recruiter.Alice@gmail.com'), 'gmail.com');
  assert.equal(extractEmailDomainOnly('not-an-email'), '');
  assert.equal(extractEmailDomainOnly(undefined), '');
});

test('buildAnonymizedPattern excludes raw message text and personal identifiers', () => {
  const criticalScan = SEEDED_SAMPLE_SCANS[0];
  const pattern = buildAnonymizedPattern({
    scan: criticalScan,
    submittedByUid: 'user-123',
    summaryNote: 'Contacted from personal.user@gmail.com and +91-91234-56789 asking for ₹2499.',
  });

  assert.equal(pattern.status, 'pending');
  assert.equal(pattern.submittedByUid, 'user-123');
  assert.equal(pattern.suspiciousDomain, 'gmail.com');
  assert.equal(pattern.emailDomain, 'gmail.com');
  assert.ok(!pattern.summaryNote.includes('personal.user'));
  assert.ok(!pattern.summaryNote.includes('91234'));
  assert.ok(!('rawText' in pattern));
  assert.ok(!('inputSnapshot' in pattern));
  assert.ok(pattern.warningTags.length > 0);
});

test('inferScamCategory and eligibility helper classify correctly', () => {
  assert.equal(inferScamCategory(SEEDED_SAMPLE_SCANS[0]), 'Advance Fee / Registration Scam');
  assert.equal(isScanEligibleForFlagging(SEEDED_SAMPLE_SCANS[0]), true);
  assert.equal(isScanEligibleForFlagging(SEEDED_SAMPLE_SCANS[1]), true);
  assert.equal(isScanEligibleForFlagging(SEEDED_SAMPLE_SCANS[2]), false);
});

test('computeAdminPatternStats aggregates statuses, categories, and domains', () => {
  const p1 = buildAnonymizedPattern({
    scan: SEEDED_SAMPLE_SCANS[0],
    submittedByUid: 'u1',
    id: 'p1',
  });
  const p2 = {
    ...buildAnonymizedPattern({
      scan: SEEDED_SAMPLE_SCANS[1],
      submittedByUid: 'u2',
      id: 'p2',
    }),
    status: 'approved' as const,
  };
  const stats = computeAdminPatternStats([p1, p2]);
  assert.equal(stats.total, 2);
  assert.equal(stats.pending, 1);
  assert.equal(stats.approved, 1);
  assert.equal(stats.rejected, 0);
  assert.ok(stats.topCategories.length >= 1);
  assert.ok(stats.topDomains.some((d) => d.domain === 'gmail.com'));
});

test('canAccessAdminDashboard strictly allows admin role only', () => {
  assert.equal(canAccessAdminDashboard('admin'), true);
  assert.equal(canAccessAdminDashboard('user'), false);
  assert.equal(canAccessAdminDashboard('guest'), false);
  assert.equal(canAccessAdminDashboard(undefined), false);
});
