'use client';

import React, { useMemo } from 'react';
import { findSource, hostnameOf, SOURCE_CATALOG } from '@/lib/sources';
import { PainPointReport } from '@/types/miner';
import { SourceLogo } from '../SourceLogo';

interface Props {
  reports: PainPointReport[];
  selectedSources: string[];
  onToggleSource: (id: string) => void;
}

export function SourcesTab({ reports, selectedSources, onToggleSource }: Props) {
  const { byCatalog, others } = useMemo(() => {
    const counts = new Map<string, number>();
    const otherCounts = new Map<string, number>();
    for (const r of reports) {
      for (const p of r.problems) {
        for (const u of p.source_urls) {
          const def = findSource(u);
          if (def && SOURCE_CATALOG.some((s) => s.id === def.id)) counts.set(def.id, (counts.get(def.id) ?? 0) + 1);
          else {
            const host = hostnameOf(u);
            otherCounts.set(host, (otherCounts.get(host) ?? 0) + 1);
          }
        }
      }
    }
    return {
      byCatalog: counts,
      others: Array.from(otherCounts.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [reports]);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-ink">Sources</h1>
        <p className="mt-1 max-w-[60ch] text-base text-muted">
          Choose where new research looks. Citations count how often each site backed a problem in your
          reports.
        </p>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SOURCE_CATALOG.map((s) => {
          const on = selectedSources.includes(s.id);
          const cites = byCatalog.get(s.id) ?? 0;
          return (
            <li key={s.id} className="flex flex-col rounded-lg border border-line bg-surface p-5 shadow-panel">
              <div className="flex items-center gap-3">
                <SourceLogo source={s.id} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{s.label}</p>
                  <a
                    href={`https://${s.domain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted hover:text-accent hover:underline"
                  >
                    {s.id}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`Include ${s.label} in new research`}
                  onClick={() => onToggleSource(s.id)}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-line'}`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      on ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{s.strength}</p>
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                <span className="font-semibold tabular-nums text-ink">{cites}</span> citation{cites === 1 ? '' : 's'}
              </p>
            </li>
          );
        })}
      </ul>

      {others.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-ink">Other sites cited in your reports</h2>
          <div className="flex flex-wrap gap-2">
            {others.map(([host, n]) => (
              <span
                key={host}
                className="inline-flex items-center gap-2 rounded-md border border-line bg-surface py-1.5 pl-2 pr-3 text-sm text-ink"
              >
                <SourceLogo source={host} size={16} />
                {host}
                <span className="tabular-nums text-faint">{n}</span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
