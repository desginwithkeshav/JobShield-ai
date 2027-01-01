import type { AIAnalysisPayload } from '../types/scan';

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Network error reaching the analysis server. Please check your connection and try again.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response fallback
  }

  if (!response.ok) {
    const serverMessage =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Analysis request failed (HTTP ${response.status}).`;
    throw new Error(serverMessage);
  }

  return data as T;
}

export async function analyzeMessageAPI(payload: {
  text: string;
  companyName?: string;
  recruiterEmail?: string;
}): Promise<AIAnalysisPayload> {
  return postJson<AIAnalysisPayload>('/api/analyze/message', payload);
}

export async function analyzeDocumentAPI(payload: {
  fileName: string;
  mimeType: string;
  base64Data: string;
  notes?: string;
}): Promise<AIAnalysisPayload> {
  return postJson<AIAnalysisPayload>('/api/analyze/document', payload);
}

export async function analyzeUrlAPI(payload: {
  url: string;
  companyName?: string;
  recruiterEmail?: string;
}): Promise<AIAnalysisPayload> {
  return postJson<AIAnalysisPayload>('/api/analyze/url', payload);
}
