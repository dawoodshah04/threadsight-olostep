'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PainPointReport } from '@/types/miner';
import { ReportView, formatDate } from '../ReportView';

interface Props {
  reports: PainPointReport[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNewResearch: () => void;
}

export function ReportsTab({ reports, activeId, onSelect, onNewResearch }: Props) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter((r) => r.targets.join(' ').toLowerCase().includes(q));
  }, [reports, query]);

  const active = reports.find((r) => r.id === activeId) ?? reports[0];

  if (reports.length === 0) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-xl font-semibold text-ink">No reports yet</h1>
        <p className="mt-2 text-sm text-muted">Run your first research to see ranked problems here.</p>
        <button
          type="button"
          onClick={onNewResearch}
          className="mt-5 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          Start research
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 lg:flex-row">
      <aside className="lg:w-64 lg:shrink-0">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter reports"
            aria-label="Filter reports"
            className="w-full rounded-md border border-line bg-surface py-2 pl-9 pr-3 text-sm placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </div>
        <ul className="space-y-1 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto">
          {filtered.map((r) => {
            const isActive = r.id === active?.id;
            const top = Math.max(0, ...r.problems.map((p) => p.severity_score));
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onSelect(r.id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`w-full rounded-md border px-3 py-2.5 text-left transition-colors ${
                    isActive ? 'border-accent/40 bg-surface shadow-panel' : 'border-transparent hover:bg-surface'
                  }`}
                >
                  <span className="block truncate text-sm font-medium text-ink">{r.targets.join(' vs ')}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {r.problems.length} problems, top severity {top}
                  </span>
                  <span className="block text-xs text-faint">{formatDate(r.created_at)}</span>
                </button>
              </li>
            );
          })}
          {filtered.length === 0 && <li className="px-3 py-2 text-sm text-muted">No reports match.</li>}
        </ul>
      </aside>
      <div className="min-w-0 flex-1">{active && <ReportView report={active} />}</div>
    </div>
  );
}
