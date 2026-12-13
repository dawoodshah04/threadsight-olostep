'use client';

import React from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { downloadReport } from '@/lib/api';
import { findSource, hostnameOf, isGapEvidence, shortPath } from '@/lib/sources';
import { PainPointReport, ProblemWorthSolving } from '@/types/miner';
import { SeverityMeter } from './SeverityMeter';
import { SourceLogo } from './SourceLogo';
import { GapBadge } from './tabs/OpportunitiesTab';

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function SourceLink({ url }: { url: string }) {
  const def = findSource(url);
  const path = shortPath(url);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      className="group inline-flex min-h-9 max-w-full items-center gap-2 rounded-md border border-line bg-surface py-1.5 pl-2 pr-2.5 text-sm text-ink transition-colors hover:border-accent/40 hover:bg-accent-soft/50"
    >
      <SourceLogo source={url} size={16} />
      <span className="font-medium">{def?.label ?? hostnameOf(url)}</span>
      {path && <span className="truncate text-faint">{path}</span>}
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-faint group-hover:text-accent" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

const SIGNAL_STYLE: Record<string, string> = {
  High: 'text-heat-max',
  Strong: 'text-accent',
  Medium: 'text-heat-high',
  Moderate: 'text-heat-high',
  Low: 'text-muted',
  Weak: 'text-muted',
};

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-xs">
      <span className="text-faint">{label} </span>
      <span className={`font-semibold ${SIGNAL_STYLE[value] ?? 'text-ink'}`}>{value}</span>
    </div>
  );
}

function ProblemCard({ problem, rank }: { problem: ProblemWorthSolving; rank: number }) {
  return (
    <article className="rounded-lg border border-line bg-surface p-6 shadow-panel">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <span className="pt-0.5 text-sm font-semibold tabular-nums text-muted">
          <span className="sr-only">Rank </span>
          {rank}
        </span>
        <div className="min-w-0 flex-1 basis-80">
          <h3 className="text-[1.0625rem] font-semibold leading-snug text-ink">{problem.title}</h3>
          {problem.source_urls.some(isGapEvidence) && (
            <div className="mt-2">
              <GapBadge count={problem.source_urls.filter(isGapEvidence).length} />
            </div>
          )}
          <p className="mt-1 text-sm text-muted">
            {problem.affected_persona}
            {problem.target_product ? `, ${problem.target_product}` : ''}
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <SeverityMeter score={problem.severity_score} />
          <div className="flex gap-4">
            <Signal label="Frequency" value={problem.frequency_signal} />
            <Signal label="Willing to pay" value={problem.willingness_to_pay_signal} />
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-4 sm:pl-8">
        <p className="max-w-[72ch] text-base leading-relaxed text-ink/85">{problem.problem_summary}</p>

        {problem.verbatim_quotes.length > 0 && (
          <div className="space-y-2">
            {problem.verbatim_quotes.map((quote, i) => (
              <blockquote
                key={i}
                className="max-w-[72ch] border-l-2 border-heat-mid pl-3 text-sm leading-relaxed text-muted"
              >
                &ldquo;{quote}&rdquo;
              </blockquote>
            ))}
          </div>
        )}

        <div className="max-w-[72ch] rounded-md bg-accent-soft px-4 py-3 text-sm leading-relaxed text-ink">
          <span className="font-semibold text-accent">Where to start: </span>
          {problem.suggested_solution_wedge}
        </div>

        {problem.source_urls.length > 0 && (
          <div>
            <p className="mb-2 text-sm text-muted">
              Evidence from {problem.source_urls.length} post{problem.source_urls.length === 1 ? '' : 's'}
            </p>
            <div className="flex flex-wrap gap-2">
              {problem.source_urls.map((url) => (
                <SourceLink key={url} url={url} />
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export function ReportView({ report }: { report: PainPointReport }) {
  const t = report.telemetry;
  const stats = [
    { label: 'Threads found', value: t.urls_discovered },
    { label: 'Threads read', value: t.threads_scraped },
    { label: 'Problems ranked', value: report.problems.length },
    { label: 'Olostep credits', value: t.credits_consumed },
  ];
  const problems = [...report.problems].sort((a, b) => b.severity_score - a.severity_score);

  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">
              {report.mode === 'compare' ? 'Competitor comparison' : 'Market research'}, {formatDate(report.created_at)}
            </p>
            <h1 className="mt-1 text-[1.75rem] font-semibold leading-tight tracking-tight text-ink">
              {report.targets.join(' vs ')}
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void downloadReport(report.id, 'markdown')}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-paper"
            >
              <Download className="h-4 w-4" aria-hidden /> Markdown
            </button>
            <button
              type="button"
              onClick={() => void downloadReport(report.id, 'json')}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-paper"
            >
              <Download className="h-4 w-4" aria-hidden /> JSON
            </button>
          </div>
        </div>

        <p className="max-w-[72ch] text-base leading-relaxed text-ink/85">{report.executive_summary}</p>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-line py-4">
          {stats.map((s) => (
            <div key={s.label}>
              <div className="text-xl font-semibold tabular-nums text-ink">{s.value}</div>
              <div className="text-sm text-muted">{s.label}</div>
            </div>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted">Searched</span>
            <div className="flex items-center gap-1.5">
              {report.sources.map((s) => (
                <span key={s} title={findSource(s)?.label ?? s}>
                  <SourceLogo source={s} size={18} />
                </span>
              ))}
            </div>
          </div>
        </div>
      </header>

      {report.competitor_matrix && report.competitor_matrix.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">How the competitors compare</h2>
          <div
            className={`grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line ${
              report.competitor_matrix.length >= 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {report.competitor_matrix.map((row) => (
              <div key={row.competitor} className="space-y-4 bg-surface p-5">
                <h3 className="text-[1.0625rem] font-semibold text-ink">{row.competitor}</h3>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted">Top complaints</p>
                  <ul className="space-y-1.5 text-sm leading-snug text-ink/85">
                    {row.top_complaints.map((c, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-heat-high" />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted">Why people switch</p>
                  <ul className="space-y-1.5 text-sm leading-snug text-ink/85">
                    {row.switching_triggers.map((c, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-faint" />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="border-t border-line pt-3 text-sm leading-relaxed text-ink">
                  <span className="font-semibold text-accent">Opening: </span>
                  {row.wedge_opportunity}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-ink">Problems worth solving, by severity</h2>
        <div className="space-y-3">
          {problems.map((p, i) => (
            <ProblemCard key={p.id} problem={p} rank={i + 1} />
          ))}
        </div>
      </section>
    </div>
  );
}
