import { MineMode, MineProgressEvent, PainPointReport } from '@/types/miner';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export class AuthError extends Error {
  constructor(message = 'Your session expired. Sign in again.') {
    super(message);
    this.name = 'AuthError';
  }
}

let cachedToken: { token: string | null; expiresAt: number } | null = null;

export function clearApiToken(): void {
  cachedToken = null;
}

/** Gets a short-lived API token from the web app, reusing it until a minute before expiry. */
async function getToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedToken && cachedToken.expiresAt - Date.now() > 60_000) {
    return cachedToken.token;
  }
  const res = await fetch('/api/token', { cache: 'no-store' });
  if (res.status === 401) throw new AuthError();
  if (!res.ok) throw new Error('Could not start a secure session.');
  const data = (await res.json()) as { token: string | null; expiresAt: number };
  cachedToken = { token: data.token, expiresAt: data.expiresAt };
  return data.token;
}

async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = async (refresh: boolean) => {
    const token = await getToken(refresh);
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
  };

  let res = await send(false);
  if (res.status === 401) {
    res = await send(true);
    if (res.status === 401) throw new AuthError();
  }
  return res;
}

export async function checkHealth(): Promise<{
  status: string;
  olostepConfigured: boolean;
  authRequired?: boolean;
}> {
  const res = await fetch(`${API_BASE}/api/health`, { cache: 'no-store' });
  if (!res.ok) throw new Error('API unreachable');
  return res.json();
}

export async function listReports(): Promise<PainPointReport[]> {
  const res = await authedFetch('/api/reports');
  if (!res.ok) throw new Error('Failed to load reports');
  return res.json();
}

export async function getReport(id: string): Promise<PainPointReport> {
  const res = await authedFetch(`/api/reports/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error('Failed to load report');
  return res.json();
}

export async function startMiningJob(payload: {
  mode: MineMode;
  targets: string[];
  sources: string[];
  limit?: number;
}): Promise<{ jobId: string }> {
  const res = await authedFetch('/api/mine', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Failed to start mining job');
  }
  return res.json();
}

export function subscribeToJob(
  jobId: string,
  onEvent: (event: MineProgressEvent) => void,
  onError: (err: string) => void,
): () => void {
  let es: EventSource | null = null;
  let cancelled = false;

  void (async () => {
    try {
      // EventSource cannot send headers, so the token goes in the query string.
      const token = await getToken();
      if (cancelled) return;
      const query = token ? `?token=${encodeURIComponent(token)}` : '';
      es = new EventSource(`${API_BASE}/api/mine/${encodeURIComponent(jobId)}/stream${query}`);
      es.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data) as MineProgressEvent;
          onEvent(parsed);
          if (parsed.stage === 'completed' || parsed.stage === 'error') es?.close();
        } catch {
          onError('Malformed progress event');
        }
      };
      es.onerror = () => {
        es?.close();
        onError('Lost connection to agent stream');
      };
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not open the progress stream');
    }
  })();

  return () => {
    cancelled = true;
    es?.close();
  };
}

/** Downloads a report. Uses fetch so the sign-in token can be sent. */
export async function downloadReport(reportId: string, format: 'markdown' | 'json'): Promise<void> {
  const res = await authedFetch(`/api/reports/${encodeURIComponent(reportId)}/export?format=${format}`);
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `threadsight-report-${reportId}.${format === 'json' ? 'json' : 'md'}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
