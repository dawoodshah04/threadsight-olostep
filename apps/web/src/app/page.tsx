'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Layers,
  Loader2,
  Radar,
  Sparkles,
  Swords,
  Terminal,
} from 'lucide-react';
import {
  checkHealth,
  getExportUrl,
  getReport,
  listReports,
  startMiningJob,
  subscribeToJob,
} from '@/lib/api';
import { MineMode, MineProgressEvent, PainPointReport } from '@/types/miner';

const SOURCE_OPTIONS = [
  { id: 'reddit.com', label: 'Reddit' },
  { id: 'news.ycombinator.com', label: 'Hacker News' },
  { id: 'x.com', label: 'X / Twitter' },
  { id: 'indiehackers.com', label: 'IndieHackers' },
  { id: 'g2.com', label: 'G2 Reviews' },
  { id: 'stackoverflow.com', label: 'Stack Overflow' },
  { id: 'github.com', label: 'GitHub' },
];

const PRESETS: Array<{ label: string; mode: MineMode; targets: string[] }> = [
  { label: 'AI coding assistants', mode: 'single', targets: ['AI coding assistants'] },
  { label: 'CRM for small agencies', mode: 'single', targets: ['CRM for small agencies'] },
  { label: 'Notion vs Linear', mode: 'compare', targets: ['Notion', 'Linear'] },
  { label: 'Vercel vs Railway', mode: 'compare', targets: ['Vercel', 'Railway'] },
];

function getDomainBadge(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

export default function HomePage() {
  const [mode, setMode] = useState<MineMode>('compare');
  const [singleTarget, setSingleTarget] = useState('AI coding assistants');
  const [compareTargets, setCompareTargets] = useState<string[]>(['Notion', 'Linear', '']);
  const [selectedSources, setSelectedSources] = useState<string[]>([
    'reddit.com',
    'news.ycombinator.com',
    'x.com',
    'stackoverflow.com',
    'github.com',
  ]);
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);

  const [apiStatus, setApiStatus] = useState<{ online: boolean; olostepConfigured: boolean }>({
    online: false,
    olostepConfigured: false,
  });
  const [reports, setReports] = useState<PainPointReport[]>([]);
  const [activeReport, setActiveReport] = useState<PainPointReport | null>(null);
  const [progressEvent, setProgressEvent] = useState<MineProgressEvent | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const savedKey = window.localStorage.getItem('olostep_api_key');
    if (savedKey) setApiKey(savedKey);

    checkHealth()
      .then((res) => setApiStatus({ online: true, olostepConfigured: res.olostepConfigured }))
      .catch(() => setApiStatus({ online: false, olostepConfigured: false }));

    listReports()
      .then((list) => {
        setReports(list);
        if (list.length > 0) setActiveReport(list[0]);
      })
      .catch(() => {});
  }, []);

  const toggleSource = (domain: string) => {
    setSelectedSources((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain],
    );
  };

  const applyPreset = (preset: { mode: MineMode; targets: string[] }) => {
    setMode(preset.mode);
    if (preset.mode === 'single') {
      setSingleTarget(preset.targets[0] || '');
    } else {
      setCompareTargets([preset.targets[0] || '', preset.targets[1] || '', preset.targets[2] || '']);
    }
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const targets =
      mode === 'single'
        ? [singleTarget.trim()].filter(Boolean)
        : compareTargets.map((t) => t.trim()).filter(Boolean);

    if (targets.length === 0 || (mode === 'compare' && targets.length < 2)) {
      setErrorMessage(
        mode === 'compare'
          ? 'Enter at least 2 products to compare.'
          : 'Enter a product or industry to mine.',
      );
      return;
    }

    if (selectedSources.length === 0) {
      setErrorMessage('Select at least one forum source.');
      return;
    }

    setIsRunning(true);
    setProgressEvent({
      jobId: 'starting',
      stage: 'queued',
      message: 'Starting PainRadar analysis...',
      progress: 5,
    });

    try {
      const { jobId } = await startMiningJob({
        mode,
        targets,
        sources: selectedSources,
        limit: 10,
        apiKey: apiKey.trim() || undefined,
      });

      subscribeToJob(
        jobId,
        async (event) => {
          setProgressEvent(event);
          if (event.stage === 'completed' && event.reportId) {
            setIsRunning(false);
            const [newReport, updatedList] = await Promise.all([
              getReport(event.reportId),
              listReports(),
            ]);
            setActiveReport(newReport);
            setReports(updatedList);
          } else if (event.stage === 'error') {
            setIsRunning(false);
            setErrorMessage(event.error || event.message);
          }
        },
        (err) => {
          setIsRunning(false);
          setErrorMessage(err);
        },
      );
    } catch (err) {
      setIsRunning(false);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start job');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Radar className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight flex items-center gap-2">
                PainRadar
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  Powered by Olostep
                </span>
              </h1>
              <p className="text-xs text-zinc-400">
                Real user complaints from Reddit, HN, X, Stack Overflow, GitHub & forums → Ranked Problems Worth Solving
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
                apiStatus.online
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiStatus.online ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              {apiStatus.online ? 'NestJS API Online' : 'API Offline'}
            </span>
            {apiStatus.online && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
                  apiKey.trim() || apiStatus.olostepConfigured
                    ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}
              >
                {apiKey.trim()
                  ? 'Custom Olostep Key Active'
                  : apiStatus.olostepConfigured
                    ? 'Olostep Key Ready'
                    : 'API Key Required'}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Query Builder & Saved Reports */}
        <section className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleRun}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5"
          >
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition ${
                  mode === 'single'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Single Discovery
              </button>
              <button
                type="button"
                onClick={() => setMode('compare')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition ${
                  mode === 'compare'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                Compare (2–3)
              </button>
            </div>

            {/* Target Inputs */}
            {mode === 'single' ? (
              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-300">
                  Product or Industry
                </label>
                <input
                  type="text"
                  value={singleTarget}
                  onChange={(e) => setSingleTarget(e.target.value)}
                  placeholder="e.g., AI coding assistants, B2B invoicing..."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                <label className="text-xs font-medium text-zinc-300">
                  Competitors to Compare
                </label>
                {compareTargets.map((val, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const next = [...compareTargets];
                      next[idx] = e.target.value;
                      setCompareTargets(next);
                    }}
                    placeholder={
                      idx === 2 ? `Competitor 3 (optional)` : `Competitor ${idx + 1}`
                    }
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                ))}
              </div>
            )}

            {/* Presets */}
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                Quick Presets
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Source Filters */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-zinc-300">Trusted Forums</span>
              <div className="flex flex-wrap gap-2">
                {SOURCE_OPTIONS.map((src) => {
                  const active = selectedSources.includes(src.id);
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => toggleSource(src.id)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg border transition ${
                        active
                          ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      {src.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Olostep API Key */}
            <div className="space-y-2 pt-1 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                  Olostep API Key
                </label>
                <span className="text-[11px] text-zinc-500">
                  {apiKey.trim() ? 'Overrides .env' : apiStatus.olostepConfigured ? 'Using .env key' : 'Required for live run'}
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    setApiKey(val);
                    if (val.trim()) {
                      window.localStorage.setItem('olostep_api_key', val);
                    } else {
                      window.localStorage.removeItem('olostep_api_key');
                    }
                  }}
                  placeholder="Paste olostep_... key (saved locally)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-3.5 pr-16 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                />
                <div className="absolute right-2 flex items-center gap-1">
                  {apiKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setApiKey('');
                        window.localStorage.removeItem('olostep_api_key');
                      }}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                    className="p-1 text-zinc-400 hover:text-zinc-200"
                  >
                    {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isRunning}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium text-white flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/20"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mining Pain Points...
                </>
              ) : (
                <>
                  <Radar className="h-4 w-4" />
                  Run PainRadar Analysis
                </>
              )}
            </button>
          </form>

          {/* Saved Reports */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <Layers className="h-3.5 w-3.5" />
              Recent Reports ({reports.length})
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {reports.map((rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setActiveReport(rep)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    activeReport?.id === rep.id
                      ? 'bg-indigo-500/10 border-indigo-500/40'
                      : 'bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-zinc-100 truncate">
                      {rep.targets.join(' vs ')}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase">
                      {rep.mode}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    {rep.problems.length} problems · {rep.telemetry.urls_discovered} threads found
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Live Progress + Report Results */}
        <section className="lg:col-span-8 space-y-6">
          {/* Live Pipeline Progress */}
          {progressEvent && (isRunning || progressEvent.stage === 'completed') && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-indigo-300 flex items-center gap-2">
                  {isRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  {progressEvent.message}
                </span>
                <span className="text-zinc-400">{progressEvent.progress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all duration-500"
                  style={{ width: `${progressEvent.progress}%` }}
                />
              </div>
            </div>
          )}

          {activeReport ? (
            <>
              {/* Report Header & Olostep Telemetry */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-indigo-300 font-medium mb-1">
                      <Terminal className="h-3.5 w-3.5" />
                      {activeReport.mode === 'compare'
                        ? 'Competitor Pain Comparison'
                        : 'Product & Industry Discovery'}
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight">
                      {activeReport.targets.join(' vs ')}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={getExportUrl(activeReport.id, 'markdown')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export MD
                    </a>
                    <a
                      href={getExportUrl(activeReport.id, 'json')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      JSON
                    </a>
                  </div>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed">
                  {activeReport.executive_summary}
                </p>

                {/* Olostep Telemetry Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-zinc-800/80">
                  <div className="rounded-xl bg-zinc-950/70 p-3 border border-zinc-800/60">
                    <div className="text-[11px] text-zinc-400">Olostep APIs Used</div>
                    <div className="text-xs font-mono text-indigo-300 mt-1">
                      {activeReport.telemetry.endpoints_used.join(', ')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-zinc-950/70 p-3 border border-zinc-800/60">
                    <div className="text-[11px] text-zinc-400">Threads Discovered</div>
                    <div className="text-base font-semibold mt-0.5">
                      {activeReport.telemetry.urls_discovered}
                    </div>
                  </div>
                  <div className="rounded-xl bg-zinc-950/70 p-3 border border-zinc-800/60">
                    <div className="text-[11px] text-zinc-400">Threads Scraped</div>
                    <div className="text-base font-semibold mt-0.5">
                      {activeReport.telemetry.threads_scraped}
                    </div>
                  </div>
                  <div className="rounded-xl bg-zinc-950/70 p-3 border border-zinc-800/60">
                    <div className="text-[11px] text-zinc-400">Olostep Credits</div>
                    <div className="text-base font-semibold mt-0.5">
                      {activeReport.telemetry.credits_consumed}
                    </div>
                  </div>
                </div>
              </div>

              {/* Competitor Pain Matrix (Compare Mode) */}
              {activeReport.competitor_matrix && activeReport.competitor_matrix.length > 0 && (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
                  <h3 className="text-base font-semibold flex items-center gap-2">
                    <Swords className="h-4 w-4 text-indigo-400" />
                    Competitor Pain Matrix
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeReport.competitor_matrix.map((row) => (
                      <div
                        key={row.competitor}
                        className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3"
                      >
                        <div className="text-sm font-bold text-indigo-300">{row.competitor}</div>
                        <div>
                          <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1">
                            Top Complaints
                          </div>
                          <ul className="list-disc list-inside text-xs text-zinc-300 space-y-1">
                            {row.top_complaints.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1">
                            Switching Triggers
                          </div>
                          <ul className="list-disc list-inside text-xs text-zinc-400 space-y-1">
                            {row.switching_triggers.map((t, i) => (
                              <li key={i}>{t}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-xs text-emerald-200">
                          <span className="font-semibold">Wedge: </span>
                          {row.wedge_opportunity}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Problems Worth Solving Cards */}
              <div className="space-y-4">
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <Flame className="h-4 w-4 text-amber-400" />
                  Problems Worth Solving ({activeReport.problems.length})
                </h3>

                {activeReport.problems.map((problem, idx) => (
                  <article
                    key={problem.id}
                    className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4 hover:border-zinc-700 transition"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                          <span className="font-mono text-indigo-400">#{idx + 1}</span>
                          {problem.target_product && (
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                              {problem.target_product}
                            </span>
                          )}
                          <span>{problem.affected_persona}</span>
                        </div>
                        <h4 className="text-lg font-semibold text-zinc-100">{problem.title}</h4>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                          Severity {problem.severity_score}/10
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300">
                          Freq: {problem.frequency_signal}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                          WTP: {problem.willingness_to_pay_signal}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-zinc-300 leading-relaxed">
                      {problem.problem_summary}
                    </p>

                    {problem.verbatim_quotes.length > 0 && (
                      <div className="space-y-2">
                        {problem.verbatim_quotes.map((quote, qIdx) => (
                          <blockquote
                            key={qIdx}
                            className="border-l-2 border-indigo-500/50 pl-3 text-xs italic text-zinc-400"
                          >
                            &ldquo;{quote}&rdquo;
                          </blockquote>
                        ))}
                      </div>
                    )}

                    <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/25 p-3.5 text-xs text-indigo-100">
                      <span className="font-semibold text-indigo-300">Solution Wedge: </span>
                      {problem.suggested_solution_wedge}
                    </div>

                    {problem.source_urls.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[11px] text-zinc-500">Real Posts:</span>
                        {problem.source_urls.map((url) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-indigo-500/50 text-zinc-300 hover:text-indigo-300 transition"
                          >
                            <span>{getDomainBadge(url)}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center text-zinc-400">
              Enter a product or industry on the left to mine real user pain points with Olostep.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
