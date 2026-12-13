'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { AuthError, checkHealth, clearApiToken, getReport, listReports, startMiningJob, subscribeToJob } from '@/lib/api';
import { DEFAULT_SOURCES, normalizeSelection } from '@/lib/sources';
import { MineMode, MineProgressEvent, PainPointReport } from '@/types/miner';
import { advanceSteps, StepLogs } from '@/components/ProgressPanel';
import { Sidebar, TabId } from '@/components/Sidebar';
import { ResearchTab } from '@/components/tabs/ResearchTab';
import { ReportsTab } from '@/components/tabs/ReportsTab';
import { OpportunitiesTab } from '@/components/tabs/OpportunitiesTab';
import { SourcesTab } from '@/components/tabs/SourcesTab';

const SOURCES_KEY = 'threadsight.sources';

export default function HomePage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [steps, setSteps] = useState<StepLogs>({});
  const [runLabel, setRunLabel] = useState('');
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [threadsFound, setThreadsFound] = useState<number | undefined>();
  const [tab, setTab] = useState<TabId>('research');
  const [health, setHealth] = useState({ online: false, keyConfigured: false });
  const [reports, setReports] = useState<PainPointReport[]>([]);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [selectedSources, setSelectedSources] = useState<string[]>(DEFAULT_SOURCES);
  const [progress, setProgress] = useState<MineProgressEvent | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPending && !session) router.replace('/login');
  }, [isPending, session, router]);

  const signedIn = Boolean(session);

  useEffect(() => {
    if (!signedIn) return;
    try {
      const saved = window.localStorage.getItem(SOURCES_KEY);
      if (saved) {
        const cleaned = normalizeSelection(JSON.parse(saved));
        if (cleaned.length > 0) setSelectedSources(cleaned);
      }
      window.localStorage.removeItem('threadsight.textSize');
    } catch {
      /* ignore malformed preference */
    }
    // Clear any key saved by older versions; the key now lives only in apps/api/.env.
    window.localStorage.removeItem('olostep_api_key');

    checkHealth()
      .then((res) => setHealth({ online: true, keyConfigured: res.olostepConfigured }))
      .catch(() => setHealth({ online: false, keyConfigured: false }));

    listReports()
      .then((list) => {
        setReports(list);
        if (list.length > 0) {
          setActiveReportId(list[0].id);
          setTab('reports');
        }
      })
      .catch((err) => {
        if (err instanceof AuthError) router.replace('/login');
      });
  }, [signedIn, router]);

  const toggleSource = useCallback((id: string) => {
    setSelectedSources((prev) => {
      const next = prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id];
      window.localStorage.setItem(SOURCES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const openReport = (id: string) => {
    setActiveReportId(id);
    setTab('reports');
    window.scrollTo({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  const run = async (mode: MineMode, targets: string[]) => {
    const startedAt = Date.now();
    setError(null);
    setIsRunning(true);
    setRunLabel(`Researching ${targets.join(' vs ')}`);
    setRunStartedAt(startedAt);
    setThreadsFound(undefined);
    setSteps({ searching: { message: 'Starting research…', startedAt } });
    setProgress({ jobId: 'starting', stage: 'queued', message: 'Starting research…', progress: 5 });

    try {
      const { jobId } = await startMiningJob({ mode, targets, sources: selectedSources, limit: 10 });
      subscribeToJob(
        jobId,
        async (event) => {
          setProgress(event);
          setSteps((prev) => advanceSteps(prev, event.stage, event.message));
          if (event.telemetry?.urls_discovered) setThreadsFound(event.telemetry.urls_discovered);
          if (event.stage === 'completed' && event.reportId) {
            setIsRunning(false);
            const finished = event.report ?? (await getReport(event.reportId));
            const list = await listReports().catch(() => [] as PainPointReport[]);
            // Keep the new report even if the server's list does not include it yet.
            setReports(list.some((r) => r.id === finished.id) ? list : [finished, ...list]);
            setActiveReportId(finished.id);
          } else if (event.stage === 'error') {
            setIsRunning(false);
            setError(event.error || event.message);
          }
        },
        (err) => {
          setIsRunning(false);
          setError(err);
        },
      );
    } catch (err) {
      setIsRunning(false);
      if (err instanceof AuthError) {
        router.replace('/login');
        return;
      }
      setError(err instanceof Error ? err.message : 'Research could not start. Check that the API is running.');
    }
  };

  const signOut = async () => {
    clearApiToken();
    await authClient.signOut();
    router.replace('/login');
  };

  if (isPending || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted" role="status">
        Checking your session…
      </div>
    );
  }

  const problemCount = reports.reduce((n, r) => n + r.problems.length, 0);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <Sidebar
        active={tab}
        onChange={setTab}
        counts={{ reports: reports.length, opportunities: problemCount, sources: selectedSources.length }}
        apiOnline={health.online}
        keyConfigured={health.keyConfigured}
        isRunning={isRunning}
        user={{ name: session.user.name, email: session.user.email }}
        onSignOut={() => void signOut()}
      />
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-6xl">
          {tab === 'research' && (
            <ResearchTab
              selectedSources={selectedSources}
              onToggleSource={toggleSource}
              isRunning={isRunning}
              progress={progress}
              steps={steps}
              runLabel={runLabel}
              runStartedAt={runStartedAt}
              threadsFound={threadsFound}
              error={error}
              canRun={health.online && health.keyConfigured}
              onRun={run}
              onOpenLatest={() => activeReportId && openReport(activeReportId)}
            />
          )}
          {tab === 'reports' && (
            <ReportsTab
              reports={reports}
              activeId={activeReportId}
              onSelect={setActiveReportId}
              onNewResearch={() => setTab('research')}
            />
          )}
          {tab === 'opportunities' && <OpportunitiesTab reports={reports} onOpenReport={openReport} />}
          {tab === 'sources' && (
            <SourcesTab reports={reports} selectedSources={selectedSources} onToggleSource={toggleSource} />
          )}
        </div>
      </main>
    </div>
  );
}
