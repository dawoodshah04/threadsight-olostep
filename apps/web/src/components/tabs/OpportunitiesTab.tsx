'use client';

import React, { useMemo, useState } from 'react';
import { findSource, isGapEvidence, SOURCE_CATALOG } from '@/lib/sources';
import { PainPointReport, ProblemWorthSolving } from '@/types/miner';
import { SeverityMeter } from '../SeverityMeter';
import { SourceLogo } from '../SourceLogo';

interface Props {
  reports: PainPointReport[];
  onOpenReport: (id: string) => void;
}

type Row = ProblemWorthSolving & {
  reportId: string;
  reportName: string;
  sourceIds: string[];
  gapLinks: string[];
};

const WTP_RANK: Record<string, number> = { Strong: 3, Moderate: 2, Weak: 1 };

export function GapBadge({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-[#1F883D]/40 bg-[#1F883D]/10 px-1.5 py-0.5 text-xs font-medium text-[#116329]">
      Feature gap
      <span className="sr-only">, backed by {count} GitHub issue or discussion</span>
    </span>
  );
}

export function OpportunitiesTab({ reports, onOpenReport }: Props) {
  const [minSeverity, setMinSeverity] = useState(1);
  const [paidOnly, setPaidOnly] = useState(false);
  const [gapsOnly, setGapsOnly] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<string>('all');

  const allRows = useMemo<Row[]>(
    () =>
      reports.flatMap((r) =>
        r.problems.map((p) => ({
          ...p,
          reportId: r.id,
          reportName: r.targets.join(' vs '),
          sourceIds: Array.from(new Set(p.source_urls.map((u) => findSource(u)?.id).filter(Boolean) as string[])),
          gapLinks: p.source_urls.filter(isGapEvidence),
        })),
      ),
    [reports],
  );

  const sourceCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const row of allRows) for (const id of row.sourceIds) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [allRows]);

  const gapCount = allRows.filter((r) => r.gapLinks.length > 0).length;

  const rows = allRows
    .filter((p) => p.severity_score >= minSeverity)
    .filter((p) => !paidOnly || p.willingness_to_pay_signal === 'Strong')
    .filter((p) => !gapsOnly || p.gapLinks.length > 0)
    .filter((p) => sourceFilter === 'all' || p.sourceIds.includes(sourceFilter))
    .sort(
      (a, b) =>
        b.severity_score - a.severity_score ||
        b.gapLinks.length - a.gapLinks.length ||
        (WTP_RANK[b.willingness_to_pay_signal] ?? 0) - (WTP_RANK[a.willingness_to_pay_signal] ?? 0),
    );

  const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm transition-colors ${
      active ? 'border-ink bg-ink font-medium text-white' : 'border-line bg-surface text-ink hover:border-faint'
    }`;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-ink">Opportunities</h1>
        <p className="mt-1 max-w-[62ch] text-base text-muted">
          Every problem from every report in one ranked list. Problems backed by open GitHub issues or
          discussions are marked as feature gaps: users asked for a fix and are still waiting.
        </p>
      </header>

      <section aria-labelledby="gap-summary" className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg border border-line bg-surface p-5 shadow-panel">
        <h2 id="gap-summary" className="sr-only">
          Summary
        </h2>
        <div>
          <p className="text-2xl font-semibold tabular-nums text-ink">{allRows.length}</p>
          <p className="text-sm text-muted">Problems found</p>
        </div>
        <div>
          <p className="text-2xl font-semibold tabular-nums text-[#116329]">{gapCount}</p>
          <p className="text-sm text-muted">Feature gaps from GitHub</p>
        </div>
        <div>
          <p className="text-2xl font-semibold tabular-nums text-ink">
            {allRows.filter((r) => r.willingness_to_pay_signal === 'Strong').length}
          </p>
          <p className="text-sm text-muted">With strong willingness to pay</p>
        </div>
      </section>

      <div className="space-y-4">
        <div role="group" aria-label="Filter by source" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={sourceFilter === 'all'} onClick={() => setSourceFilter('all')} className={chip(sourceFilter === 'all')}>
            All sources
          </button>
          {SOURCE_CATALOG.filter((s) => sourceCounts.has(s.id)).map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={sourceFilter === s.id}
              onClick={() => setSourceFilter(s.id)}
              className={chip(sourceFilter === s.id)}
            >
              <SourceLogo source={s.id} size={16} />
              {s.label}
              <span className={sourceFilter === s.id ? 'text-white/80' : 'text-faint'}>{sourceCounts.get(s.id)}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <label className="flex items-center gap-2 text-ink">
            Minimum severity
            <select
              value={minSeverity}
              onChange={(e) => setMinSeverity(Number(e.target.value))}
              className="min-h-9 rounded-md border border-line bg-surface px-2 text-ink"
            >
              {[1, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'Any' : `${n} or higher`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-9 items-center gap-2 text-ink">
            <input type="checkbox" checked={gapsOnly} onChange={(e) => setGapsOnly(e.target.checked)} className="h-4 w-4 accent-[#1F5F5B]" />
            Feature gaps only
          </label>
          <label className="flex min-h-9 items-center gap-2 text-ink">
            <input type="checkbox" checked={paidOnly} onChange={(e) => setPaidOnly(e.target.checked)} className="h-4 w-4 accent-[#1F5F5B]" />
            Strong willingness to pay
          </label>
          <p className="ml-auto text-muted" aria-live="polite">
            Showing {rows.length} of {allRows.length}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-10 text-center text-sm text-muted">
          {gapsOnly && gapCount === 0
            ? 'No feature gaps yet. Run new research with GitHub Issues or GitHub Discussions turned on.'
            : 'No problems match these filters. Loosen a filter or run more research.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface shadow-panel">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">Problems from all reports, ranked by severity</caption>
            <thead className="border-b border-line bg-paper/60 text-sm text-muted">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Problem</th>
                <th scope="col" className="px-5 py-3 font-medium">Severity</th>
                <th scope="col" className="px-5 py-3 font-medium">Frequency</th>
                <th scope="col" className="px-5 py-3 font-medium">Willing to pay</th>
                <th scope="col" className="px-5 py-3 font-medium">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((p) => (
                <tr key={`${p.reportId}-${p.id}`} className="align-top">
                  <th scope="row" className="max-w-md px-5 py-4 font-normal">
                    <button
                      type="button"
                      onClick={() => onOpenReport(p.reportId)}
                      className="text-left font-medium leading-snug text-ink underline decoration-line underline-offset-4 hover:text-accent hover:decoration-accent"
                    >
                      {p.title}
                    </button>
                    <p className="mt-1 text-sm text-muted">
                      {p.reportName}
                      {p.target_product ? `, about ${p.target_product}` : ''}
                    </p>
                    {p.gapLinks.length > 0 && (
                      <div className="mt-2">
                        <GapBadge count={p.gapLinks.length} />
                      </div>
                    )}
                  </th>
                  <td className="px-5 py-4">
                    <SeverityMeter score={p.severity_score} compact />
                  </td>
                  <td className="px-5 py-4 text-ink">{p.frequency_signal}</td>
                  <td className="px-5 py-4 text-ink">{p.willingness_to_pay_signal}</td>
                  <td className="px-5 py-4">
                    <ul className="flex flex-wrap items-center gap-1.5">
                      {p.source_urls.slice(0, 5).map((u) => {
                        const label = findSource(u)?.label ?? 'source';
                        return (
                          <li key={u}>
                            <a
                              href={u}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={u}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line hover:border-accent"
                            >
                              <SourceLogo source={u} size={18} />
                              <span className="sr-only">Open {label} post (opens in a new tab)</span>
                            </a>
                          </li>
                        );
                      })}
                      {p.source_urls.length > 5 && (
                        <li className="text-sm text-muted">+{p.source_urls.length - 5}</li>
                      )}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
