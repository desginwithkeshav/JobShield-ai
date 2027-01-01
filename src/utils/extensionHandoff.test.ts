import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseExtensionHandoff,
  SAMPLE_EXTENSION_HANDOFF,
  stripExtensionQueryParams,
} from './extensionHandoff';

test('returns null when no extension query parameters are present', () => {
  assert.equal(parseExtensionHandoff(''), null);
  assert.equal(parseExtensionHandoff('?foo=bar&autostart=1'), null);
});

test('parses scanText, sourceUrl, and sourceTitle into message tab handoff', () => {
  const search =
    '?scanText=' +
    encodeURIComponent('Ghar baithe daily income ₹3000!') +
    '&sourceUrl=' +
    encodeURIComponent('https://web.whatsapp.com/') +
    '&sourceTitle=' +
    encodeURIComponent('WhatsApp\nGroup\tAlert');

  const result = parseExtensionHandoff(search);
  assert.ok(result);
  assert.equal(result.targetTab, 'message');
  assert.equal(result.scanText, 'Ghar baithe daily income ₹3000!');
  assert.equal(result.sourceUrl, 'https://web.whatsapp.com/');
  assert.equal(result.safeSourceHref, 'https://web.whatsapp.com/');
  assert.equal(result.sourceTitle, 'WhatsApp Group Alert');
});

test('routes sourceUrl-only handoff to url tab', () => {
  const search = '?sourceUrl=' + encodeURIComponent('https://fake-hiring.wixsite.com/apply');
  const result = parseExtensionHandoff(search);
  assert.ok(result);
  assert.equal(result.targetTab, 'url');
  assert.equal(result.scanText, undefined);
  assert.equal(result.sourceUrl, 'https://fake-hiring.wixsite.com/apply');
  assert.equal(result.safeSourceHref, 'https://fake-hiring.wixsite.com/apply');
});

test('blocks unsafe javascript: and data: schemes in sourceUrl', () => {
  assert.equal(parseExtensionHandoff('?sourceUrl=javascript:alert(1)'), null);
  assert.equal(parseExtensionHandoff('?sourceUrl=data:text/html,hi'), null);

  const mixed = parseExtensionHandoff(
    '?scanText=Suspicious%20offer&sourceUrl=' + encodeURIComponent('javascript:alert(1)')
  );
  assert.ok(mixed);
  assert.equal(mixed.targetTab, 'message');
  assert.equal(mixed.safeSourceHref, null);
  assert.equal(mixed.sourceUrl, undefined);
});

test('strips only extension query params while keeping unrelated params and hash', () => {
  const cleaned = stripExtensionQueryParams(
    'https://jobshield.example/app?scanText=hello&sourceUrl=https%3A%2F%2Fweb.whatsapp.com%2F&sourceTitle=WA&keep=1#section'
  );
  assert.equal(cleaned, '/app?keep=1#section');
});

test('sample extension handoff triggers critical Hinglish signals', async () => {
  const { runClientRuleChecks } = await import('./scamRules');
  const res = runClientRuleChecks({ text: SAMPLE_EXTENSION_HANDOFF.scanText });
  const ids = res.findings.map((f) => f.id);
  assert.ok(ids.includes('fee-demand'));
  assert.ok(ids.includes('urgent-pressure'));
  assert.ok(ids.includes('messaging-app-only'));
  assert.ok(ids.includes('hinglish-task-scam'));
  assert.ok(res.score >= 80, `expected sample handoff score >= 80, got ${res.score}`);
});
