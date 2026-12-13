'use client';

import React, { useState } from 'react';
import { AlertCircle, Check, Loader2, Plus, X } from 'lucide-react';
import { SOURCE_CATALOG } from '@/lib/sources';
import { MineMode, MineProgressEvent } from '@/types/miner';
import { SourceLogo } from '../SourceLogo';

const EXAMPLES: Array<{ label: string; mode: MineMode; targets: string[] }> = [
  { label: 'AI coding assistants', mode: 'single', targets: ['AI coding assistants'] },
  { label: 'CRM for small agencies', mode: 'single', targets: ['CRM for small agencies'] },
  { label: 'Notion vs Linear', mode: 'compare', targets: ['Notion', 'Linear'] },
  { label: 'Vercel vs Railway', mode: 'compare', targets: ['Vercel', 'Railway'] },
];

const STAGES: Array<{ id: MineProgressEvent['stage']; label: string; detail: string }> = [
  { id: 'searching', label: 'Search', detail: 'Find threads where people complain' },
  { id: 'scraping', label: 'Read', detail: 'Pull the full discussion from each thread' },
  { id: 'synthesizing', label: 'Rank', detail: 'Group complaints and score severity' },
];

const STAGE_ORDER: MineProgressEvent['stage'][] = ['queued', 'searching', 'scraping', 'synthesizing', 'completed'];

interface Props {
  selectedSources: string[];
  onToggleSource: (id: string) => void;
  isRunning: boolean;
  progress: MineProgressEvent | null;
  error: string | null;
  canRun: boolean;
  onRun: (mode: MineMode, targets: string[]) => void;
  onOpenLatest: () => void;
}

export function ResearchTab({
  selectedSources,
  onToggleSource,
  isRunning,
  progress,
  error,
  canRun,
  onRun,
  onOpenLatest,
}: Props) {
  const [mode, setMode] = useState<MineMode>('single');
  const [single, setSingle] = useState('');
  const [competitors, setCompetitors] = useState<string[]>(['', '']);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const targets =
      mode === 'single' ? [single.trim()].filter(Boolean) : competitors.map((c) => c.trim()).filter(Boolean);
    if (mode === 'single' && targets.length === 0) return setLocalError('Enter a product or market to research.');
    if (mode === 'compare' && targets.length < 2) return setLocalError('Enter at least two products to compare.');
    if (selectedSources.length === 0) return setLocalError('Choose at least one source to search.');
    setLocalError(null);
    onRun(mode, targets);
  };

  const applyExample = (ex: (typeof EXAMPLES)[number]) => {
    setMode(ex.mode);
    if (ex.mode === 'single') setSingle(ex.targets[0]);
    else setCompetitors(ex.targets.slice(0, 3));
    setLocalError(null);
  };

  const currentIndex = progress ? STAGE_ORDER.indexOf(progress.stage) : -1;
  const shownError = localError ?? error;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-ink">
          What are people struggling with?
        </h1>
        <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-muted">
          Name a market or a few competing products. Threadsight reads real discussions and returns the
          problems users complain about most, with a link to every post.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-6 rounded-lg border border-line bg-surface p-6 shadow-panel">
        <div role="radiogroup" aria-label="Research type" className="inline-flex rounded-md bg-paper p-1">
          {(
            [
              ['single', 'Explore a market'],
              ['compare', 'Compare products'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={mode === id}
              onClick={() => setMode(id)}
              className={`rounded px-4 py-1.5 text-sm transition-colors ${
                mode === id ? 'bg-surface font-medium text-ink shadow-panel' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === 'single' ? (
          <div>
            <label htmlFor="target" className="mb-1.5 block text-sm font-medium text-ink">
              Product or market
            </label>
            <input
              id="target"
              value={single}
              onChange={(e) => setSingle(e.target.value)}
              placeholder="AI coding assistants, B2B invoicing, meal-kit delivery…"
              className="w-full rounded-md border border-line bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>
        ) : (
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">Products to compare</p>
            <div className="space-y-2">
              {competitors.map((val, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    aria-label={`Product ${i + 1}`}
                    value={val}
                    onChange={(e) => {
                      const next = [...competitors];
                      next[i] = e.target.value;
                      setCompetitors(next);
                    }}
                    placeholder={i === 0 ? 'Notion' : i === 1 ? 'Linear' : 'Asana'}
                    className="w-full rounded-md border border-line bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
                  />
                  {i === 2 && (
                    <button
                      type="button"
                      aria-label="Remove third product"
                      onClick={() => setCompetitors(competitors.slice(0, 2))}
                      className="rounded-md border border-line px-2.5 text-muted hover:text-ink"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {competitors.length < 3 && (
                <button
                  type="button"
                  onClick={() => setCompetitors([...competitors, ''])}
                  className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
                >
                  <Plus className="h-4 w-4" /> Add a third product
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Try</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => applyExample(ex)}
              className="rounded-full border border-line px-3 py-1 text-sm text-ink hover:border-accent/40 hover:bg-accent-soft/60"
            >
              {ex.label}
            </button>
          ))}
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">
            Sources <span className="font-normal text-faint">({selectedSources.length} selected)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {SOURCE_CATALOG.map((src) => {
              const on = selectedSources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggleSource(src.id)}
                  className={`inline-flex items-center gap-2 rounded-md border py-1.5 pl-2 pr-3 text-sm transition-colors ${
                    on
                      ? 'border-accent/50 bg-accent-soft text-ink'
                      : 'border-line bg-surface text-muted hover:text-ink'
                  }`}
                >
                  <SourceLogo source={src.id} size={16} className={on ? '' : 'opacity-50 grayscale'} />
                  {src.label}
                  {on && <Check className="h-3.5 w-3.5 text-accent" />}
                </button>
              );
            })}
          </div>
        </fieldset>

        {shownError && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-heat-max/30 bg-heat-max/5 p-3 text-sm text-heat-max">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{shownError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
          <button
            type="submit"
            disabled={isRunning || !canRun}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRunning && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRunning ? 'Researching…' : 'Run research'}
          </button>
          <span className="text-sm text-faint">
            {canRun ? 'Usually takes 1–3 minutes.' : 'The API server needs to be running with an Olostep key.'}
          </span>
        </div>
      </form>

      {progress && progress.stage !== 'error' && (
        <section aria-live="polite" className="rounded-lg border border-line bg-surface p-6 shadow-panel">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold text-ink">
              {progress.stage === 'completed' ? 'Report ready' : 'Working on it'}
            </h2>
            <span className="text-sm tabular-nums text-muted">{progress.progress}%</span>
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-paper">
            <div className="h-full bg-accent transition-all duration-700" style={{ width: `${progress.progress}%` }} />
          </div>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {STAGES.map((s, i) => {
              const idx = STAGE_ORDER.indexOf(s.id);
              const done = currentIndex > idx;
              const active = currentIndex === idx;
              return (
                <li key={s.id} className="flex gap-3">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      done ? 'bg-accent text-white' : active ? 'border-2 border-accent text-accent' : 'border border-line text-faint'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <div>
                    <p className={`text-sm font-medium ${done || active ? 'text-ink' : 'text-faint'}`}>{s.label}</p>
                    <p className="text-xs text-muted">{s.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-5 text-sm text-muted">{progress.message}</p>
          {progress.stage === 'completed' && (
            <button
              type="button"
              onClick={onOpenLatest}
              className="mt-4 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90"
            >
              Open report
            </button>
          )}
        </section>
      )}
    </div>
  );
}
