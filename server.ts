import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  isAuthorizedOrigin,
  runGeminiAction,
  toSafeHttpError,
} from './api/gemini.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function isLocalOrSameHostOrigin(req: express.Request): boolean {
  const originCheck = isAuthorizedOrigin(req.headers.origin, req.headers.referer);
  if (originCheck.allowed) {
    return true;
  }

  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : typeof forwardedHost === 'string'
    ? forwardedHost.split(',')[0].trim()
    : req.headers.host || '';

  const originOrReferer = req.headers.origin || req.headers.referer;
  const candidate = Array.isArray(originOrReferer) ? originOrReferer[0] : originOrReferer;
  if (!candidate || !hostHeader) {
    return false;
  }

  try {
    const parsed = new URL(candidate);
    return parsed.host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}

async function handleGeminiProxy(req: express.Request, res: express.Response, actionOverride?: string) {
  res.setHeader('Vary', 'Origin');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  if (!isLocalOrSameHostOrigin(req)) {
    res.status(403).json({ error: 'Forbidden: requests are only accepted from authorized origins.' });
    return;
  }

  try {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? { ...(req.body as Record<string, unknown>) }
        : {};

    if (actionOverride) {
      body.action = actionOverride;
    }

    const result = await runGeminiAction(body);
    res.json(result);
  } catch (err) {
    const safeError = toSafeHttpError(err);
    const rawDetail = err instanceof Error ? err.message : 'Unknown error';
    console.error('[JobShield API Error]', safeError.status, rawDetail);
    res.status(safeError.status).json({ error: safeError.message });
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));

// Health check (boolean only — never leaks secret values)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
  });
});

// Unified Gemini endpoint matching Vercel Serverless Function (/api/gemini)
app.all('/api/gemini', (req, res) => {
  void handleGeminiProxy(req, res);
});

// Legacy route aliases delegating to the same shared handler
app.all('/api/analyze/message', (req, res) => {
  void handleGeminiProxy(req, res, 'message');
});
app.all('/api/analyze/document', (req, res) => {
  void handleGeminiProxy(req, res, 'document');
});
app.all('/api/analyze/url', (req, res) => {
  void handleGeminiProxy(req, res, 'url');
});

// Mount Vite in dev or serve static build in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JobShield AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
