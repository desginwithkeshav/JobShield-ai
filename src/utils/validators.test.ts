import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFileSize,
  getSafeExternalHref,
  validateEmailOptional,
  validateJobUrl,
  validateOfferDocument,
} from './validators';

test('validateJobUrl accepts public https and http URLs', () => {
  const res = validateJobUrl('https://careers.example.com/internships/2026');
  assert.equal(res.valid, true);
  assert.equal(res.hostname, 'careers.example.com');
});

test('validateJobUrl blocks dangerous schemes, malformed strings, and private hosts', () => {
  assert.equal(validateJobUrl('javascript:alert(1)').valid, false);
  assert.equal(validateJobUrl('data:text/html,<script>alert(1)</script>').valid, false);
  assert.equal(validateJobUrl('file:///etc/passwd').valid, false);
  assert.equal(validateJobUrl('http://localhost:3000/job').valid, false);
  assert.equal(validateJobUrl('http://127.0.0.1/admin').valid, false);
  assert.equal(validateJobUrl('http://192.168.1.10/careers').valid, false);
  assert.equal(validateJobUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateJobUrl('not-a-valid-url').valid, false);
  assert.equal(validateJobUrl('https://user:pass@example.com').valid, false);
});

test('validateEmailOptional allows empty or valid email and rejects invalid format', () => {
  assert.equal(validateEmailOptional('').valid, true);
  assert.equal(validateEmailOptional('recruiter@company.com').valid, true);
  assert.equal(validateEmailOptional('invalid-email').valid, false);
});

test('validateOfferDocument enforces MIME types and <10MB limit', () => {
  assert.equal(
    validateOfferDocument({ name: 'offer.pdf', type: 'application/pdf', size: 500_000 }).valid,
    true
  );
  assert.equal(
    validateOfferDocument({ name: 'offer.png', type: 'image/png', size: 1024 }).valid,
    true
  );
  assert.equal(
    validateOfferDocument({ name: 'script.exe', type: 'application/x-msdownload', size: 2048 }).valid,
    false
  );
  assert.equal(
    validateOfferDocument({ name: 'huge.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 }).valid,
    false
  );
  assert.equal(
    validateOfferDocument({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid,
    false
  );
});

test('formatFileSize and getSafeExternalHref behave safely', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(getSafeExternalHref('https://example.com'), 'https://example.com/');
  assert.equal(getSafeExternalHref('javascript:alert(1)'), null);
});
