import test from 'node:test';
import assert from 'node:assert/strict';
import handler, {
  isAuthorizedOrigin,
  toSafeHttpError,
  validateSafeHttpUrl,
  type VercelRequestLike,
  type VercelResponseLike,
} from './gemini.ts';

function createMockRes() {
  const headers: Record<string, string | string[]> = {};
  let statusCode = 200;
  let body: unknown = null;

  const res = {
    setHeader(key: string, val: string | string[]) {
      headers[key.toLowerCase()] = val;
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
    },
    end(raw?: string) {
      if (raw) {
        body = JSON.parse(raw);
      }
    },
  } as unknown as VercelResponseLike;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
    getHeader: (k: string) => headers[k.toLowerCase()],
  };
}

function createMockReq(overrides: Partial<VercelRequestLike>): VercelRequestLike {
  return {
    method: 'POST',
    headers: {},
    body: undefined,
    on: () => {},
    ...overrides,
  } as unknown as VercelRequestLike;
}

test('isAuthorizedOrigin allows production, vercel previews, and localhost', () => {
  assert.equal(isAuthorizedOrigin('https://getjobshield.vercel.app').allowed, true);
  assert.equal(isAuthorizedOrigin('https://jobshield-git-main-team.vercel.app').allowed, true);
  assert.equal(isAuthorizedOrigin(undefined, 'https://getjobshield.vercel.app/scanner').allowed, true);
  assert.equal(isAuthorizedOrigin('http://localhost:3000').allowed, true);
  assert.equal(isAuthorizedOrigin('http://127.0.0.1:5173').allowed, true);
  assert.equal(isAuthorizedOrigin('https://localhost:3000').allowed, true);
});

test('isAuthorizedOrigin rejects unauthorized, missing, spoofed, and insecure origins', () => {
  assert.equal(isAuthorizedOrigin(undefined, undefined).allowed, false);
  assert.equal(isAuthorizedOrigin('').allowed, false);
  assert.equal(isAuthorizedOrigin('not-a-url').allowed, false);
  assert.equal(isAuthorizedOrigin('https://evil.example.com').allowed, false);
  assert.equal(isAuthorizedOrigin('https://getjobshield.vercel.app.evil.com').allowed, false);
  assert.equal(isAuthorizedOrigin('https://fakevercel.app').allowed, false);
  assert.equal(isAuthorizedOrigin('http://preview.vercel.app').allowed, false);
  assert.equal(isAuthorizedOrigin('http://getjobshield.vercel.app').allowed, false);
});

test('handler returns 405 for non-POST methods with Allow: POST header', async () => {
  for (const method of ['GET', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const req = createMockReq({
      method,
      headers: { origin: 'https://getjobshield.vercel.app' },
    });
    const mock = createMockRes();
    await handler(req, mock.res);
    assert.equal(mock.getStatus(), 405);
    assert.equal(mock.getHeader('allow'), 'POST');
  }
});

test('handler returns 403 for missing or unauthorized origin', async () => {
  const reqMissing = createMockReq({ method: 'POST', headers: {}, body: { action: 'message', text: 'hello world test message' } });
  const mockMissing = createMockRes();
  await handler(reqMissing, mockMissing.res);
  assert.equal(mockMissing.getStatus(), 403);

  const reqEvil = createMockReq({
    method: 'POST',
    headers: { origin: 'https://attacker.example.com' },
    body: { action: 'message', text: 'hello world test message' },
  });
  const mockEvil = createMockRes();
  await handler(reqEvil, mockEvil.res);
  assert.equal(mockEvil.getStatus(), 403);
});

test('handler validates action and input fields with 400 errors', async () => {
  const origin = { origin: 'https://getjobshield.vercel.app' };

  const badAction = createMockRes();
  await handler(createMockReq({ method: 'POST', headers: origin, body: { action: 'unknown' } }), badAction.res);
  assert.equal(badAction.getStatus(), 400);

  const shortMsg = createMockRes();
  await handler(createMockReq({ method: 'POST', headers: origin, body: { action: 'message', text: 'hi' } }), shortMsg.res);
  assert.equal(shortMsg.getStatus(), 400);

  const badMime = createMockRes();
  await handler(
    createMockReq({
      method: 'POST',
      headers: origin,
      body: { action: 'document', mimeType: 'text/html', base64Data: 'AAAA' },
    }),
    badMime.res
  );
  assert.equal(badMime.getStatus(), 400);

  const privateUrl = createMockRes();
  await handler(
    createMockReq({
      method: 'POST',
      headers: origin,
      body: { action: 'url', url: 'http://169.254.169.254/latest/meta-data/' },
    }),
    privateUrl.res
  );
  assert.equal(privateUrl.getStatus(), 400);
});

test('validateSafeHttpUrl blocks dangerous schemes and internal hosts', () => {
  assert.equal(validateSafeHttpUrl('https://careers.infosys.com/jobs').valid, true);
  assert.equal(validateSafeHttpUrl('javascript:alert(1)').valid, false);
  assert.equal(validateSafeHttpUrl('http://localhost:3000/test').valid, false);
  assert.equal(validateSafeHttpUrl('http://127.0.0.1/admin').valid, false);
  assert.equal(validateSafeHttpUrl('http://10.0.0.5/internal').valid, false);
  assert.equal(validateSafeHttpUrl('http://192.168.1.1/').valid, false);
  assert.equal(validateSafeHttpUrl('https://user:pass@example.com/').valid, false);
});

test('toSafeHttpError masks raw internal errors and never exposes secrets', () => {
  const err403 = toSafeHttpError({ status: 403, message: 'API_KEY_INVALID AIzaSySECRETKEY123456' });
  assert.equal(err403.status, 403);
  assert.equal(err403.message.includes('AIza'), false);

  const err429 = toSafeHttpError({ status: 429, message: 'RESOURCE_EXHAUSTED quota details' });
  assert.equal(err429.status, 429);
  assert.equal(err429.message.includes('RESOURCE_EXHAUSTED'), false);

  const err500 = toSafeHttpError(new Error('Internal secret leak AIzaSy999'));
  assert.equal(err500.status, 500);
  assert.equal(err500.message.includes('AIza'), false);
});
