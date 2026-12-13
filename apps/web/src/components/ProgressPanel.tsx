'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Loader2 } from 'lucide-react';

export type StepId = 'searching' | 'scraping' | 'synthesizing';

export interface StepLog {
  message: string;
  startedAt: number;
  endedAt?: number;
}

export type StepLogs = Partial<Record<StepId, StepLog>>;

export const STEP_ORDER: StepId[] = ['searching', 'scraping', 'synthesizing'];

const STEPS: Array<{ id: StepId; label: string; idle: string }> = [
  { id: 'searching', label: 'Finding threads', idle: 'Search the selected sources for people complaining' },
  { id: 'scraping', label: 'Reading discussions', idle: 'Pull the full text of each thread' },
  { id: 'synthesizing', label: 'Ranking problems', idle: 'Group complaints and score severity' },
];

/** Records which step is running and when each one started and finished. */
export function advanceSteps(prev: StepLogs, stage: string, message: string, now = Date.now()): StepLogs {
  const next: StepLogs = { ...prev };
  const index = STEP_ORDER.indexOf(stage as StepId);

  if (stage === 'completed') {
    for (const id of STEP_ORDER) {
      const log = next[id];
      if (log && !log.endedAt) next[id] = { ...log, endedAt: now };
    }
    return next;
  }
  if (index === -1) return next;

  for (let i = 0; i < index; i++) {
    const log = next[STEP_ORDER[i]];
    if (log && !log.endedAt) next[STEP_ORDER[i]] = { ...log, endedAt: now };
  }
  const current = next[stage as StepId];
  next[stage as StepId] = current ? { ...current, message } : { message, startedAt: now };
  return next;
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function formatSeconds(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}

interface Props {
  steps: StepLogs;
  label: string;
  startedAt: number | null;
  isRunning: boolean;
  completed: boolean;
  failed: boolean;
  finalMessage?: string;
  threadsFound?: number;
  onOpenReport: () => void;
}

export function ProgressPanel({
  steps,
  label,
  startedAt,
  isRunning,
  completed,
  failed,
  finalMessage,
  threadsFound,
  onOpenReport,
}: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const endTimes = STEP_ORDER.map((id) => steps[id]?.endedAt ?? 0);
  const finishedAt = completed ? Math.max(...endTimes) || now : now;
  const elapsed = startedAt ? finishedAt - startedAt : 0;

  return (
    <section
      aria-live="polite"
      className={`rounded-lg border bg-surface p-6 shadow-panel ${
        completed ? 'border-success/40' : 'border-line'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h2 className="flex items-center gap-2.5 text-base font-semibold text-ink">
          {completed ? (
            <Check className="h-5 w-5 text-success" strokeWidth={2.5} aria-hidden />
          ) : failed ? (
            <AlertCircle className="h-5 w-5 text-heat-max" aria-hidden />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden />
          )}
          {completed ? 'Report ready' : failed ? 'Research stopped' : label}
        </h2>
        <p className="font-mono text-sm tabular-nums text-muted">
          {formatClock(elapsed)}
          {threadsFound ? ` · ${threadsFound} threads found` : ''}
        </p>
      </div>

      <ol className="relative mt-5 space-y-5">
        <span aria-hidden className="absolute bottom-3 left-[11px] top-3 w-px bg-line" />
        {STEPS.map((step) => {
          const log = steps[step.id];
          const done = Boolean(log?.endedAt);
          const running = Boolean(log) && !done && !failed;
          const stopped = Boolean(log) && !done && failed;
          const duration = log ? (log.endedAt ?? now) - log.startedAt : 0;

          return (
            <li key={step.id} className="relative flex items-start gap-3">
              <span
                className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  done
                    ? 'bg-success text-white'
                    : stopped
                      ? 'bg-heat-max text-white'
                      : running
                        ? 'border-2 border-accent bg-surface text-accent'
                        : 'border border-line bg-surface'
                }`}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                ) : stopped ? (
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden />
                ) : running ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : null}
              </span>

              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className={`text-sm ${log ? 'font-semibold text-ink' : 'text-faint'}`}>{step.label}</span>
                  <span className="sr-only">{done ? ', done' : running ? ', in progress' : stopped ? ', stopped' : ', waiting'}</span>
                </p>
                <p className={`mt-0.5 line-clamp-2 text-sm leading-snug ${log ? 'text-muted' : 'text-faint'}`}>
                  {log ? log.message : step.idle}
                </p>
              </div>

              {log && (
                <span
                  className={`shrink-0 pt-0.5 font-mono text-sm tabular-nums ${
                    done ? 'text-success' : 'text-muted'
                  }`}
                >
                  {formatSeconds(duration)}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {completed && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-md bg-success-soft px-4 py-3">
          <p className="text-sm font-medium text-success">{finalMessage ?? 'Done.'}</p>
          <button
            type="button"
            onClick={onOpenReport}
            className="min-h-10 rounded-md bg-success px-4 text-sm font-semibold text-white hover:bg-success/90"
          >
            Open report
          </button>
        </div>
      )}
    </section>
  );
}
