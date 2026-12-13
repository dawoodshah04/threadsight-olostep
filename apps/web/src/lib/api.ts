import { MineMode, MineProgressEvent, PainPointReport } from '@/types/miner';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function checkHealth(): Promise<{ status: string; olostepConfigured: boolean }> {
  const res = await fetch(`${API_BASE}/api/health`, { cache: 'no-store' });
  if (!res.ok) throw new Error('API unreachable');
  return res.json();
}

export async function listReports(): Promise<PainPointReport[]> {
  const res = await fetch(`${API_BASE}/api/reports`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load reports');
  return res.json();
}

export async function getReport(id: string): Promise<PainPointReport> {
  const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(id)}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to load report');
  return res.json();
}

export async function startMiningJob(payload: {
  mode: MineMode;
  targets: string[];
  sources: string[];
  limit?: number;
  apiKey?: string;
}): Promise<{ jobId: string }> {
  const res = await fetch(`${API_BASE}/api/mine`, {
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
  const es = new EventSource(`${API_BASE}/api/mine/${encodeURIComponent(jobId)}/stream`);
  es.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data) as MineProgressEvent;
      onEvent(parsed);
      if (parsed.stage === 'completed' || parsed.stage === 'error') {
        es.close();
      }
    } catch {
      onError('Malformed progress event');
    }
  };
  es.onerror = () => {
    es.close();
    onError('Lost connection to agent stream');
  };
  return () => es.close();
}

export function getExportUrl(reportId: string, format: 'markdown' | 'json'): string {
  return `${API_BASE}/api/reports/${encodeURIComponent(reportId)}/export?format=${format}`;
}
