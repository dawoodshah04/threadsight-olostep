'use client';

import React from 'react';
import { FileText, Globe2, LogOut, Search, Target } from 'lucide-react';

export type TabId = 'research' | 'reports' | 'opportunities' | 'sources';

const TABS: Array<{ id: TabId; label: string; icon: React.ElementType; countLabel: string }> = [
  { id: 'research', label: 'New research', icon: Search, countLabel: '' },
  { id: 'reports', label: 'Reports', icon: FileText, countLabel: 'reports' },
  { id: 'opportunities', label: 'Opportunities', icon: Target, countLabel: 'problems' },
  { id: 'sources', label: 'Sources', icon: Globe2, countLabel: 'sources selected' },
];

interface Props {
  active: TabId;
  onChange: (tab: TabId) => void;
  counts: Partial<Record<TabId, number>>;
  apiOnline: boolean;
  keyConfigured: boolean;
  isRunning: boolean;
  user?: { name: string; email: string };
  onSignOut: () => void;
}

/** A speech bubble with a focus point inside: finding the signal in a conversation. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#161B26" />
      <path
        d="M8 10.5A3 3 0 0 1 11 7.5h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-5.2L11.5 24.6v-4.1H11a3 3 0 0 1-3-3z"
        fill="#fff"
      />
      <circle cx="16" cy="14" r="3.6" fill="none" stroke="#1F5F5B" strokeWidth="2" />
      <circle cx="16" cy="14" r="1.4" fill="#E3672F" />
    </svg>
  );
}

export function Sidebar({
  active,
  onChange,
  counts,
  apiOnline,
  keyConfigured,
  isRunning,
  user,
  onSignOut,
}: Props) {
  const status = !apiOnline
    ? { dot: 'bg-heat-max', text: 'API offline', hint: 'Start it with npm run dev:api' }
    : !keyConfigured
      ? { dot: 'bg-heat-mid', text: 'Olostep key missing', hint: 'Add OLOSTEP_API_KEY to apps/api/.env' }
      : { dot: 'bg-emerald-600', text: 'Connected to Olostep', hint: 'Key loaded from the server environment' };

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-line bg-surface md:sticky md:top-0 md:h-screen md:w-64 md:border-b-0 md:border-r">
      <div className="flex items-center gap-3 px-5 py-5">
        <Logo />
        <span className="text-lg font-semibold tracking-tight text-ink">Threadsight</span>
        <button
          type="button"
          onClick={onSignOut}
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm text-muted hover:bg-paper hover:text-ink md:hidden"
        >
          <LogOut className="h-4 w-4" aria-hidden /> Sign out
        </button>
      </div>

      <nav aria-label="Main" className="px-3 pb-3 md:pb-0">
        <ul className="flex gap-1 overflow-x-auto md:flex-col">
          {TABS.map(({ id, label, icon: Icon, countLabel }) => {
            const isActive = active === id;
            const count = counts[id];
            return (
              <li key={id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onChange(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm transition-colors ${
                    isActive
                      ? 'bg-accent-soft font-semibold text-accent before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent'
                      : 'text-muted hover:bg-paper hover:text-ink'
                  }`}
                >
                  <Icon className="h-[1.125rem] w-[1.125rem]" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {id === 'research' && isRunning && (
                    <span className="flex items-center gap-1.5 text-xs text-accent">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden />
                      Running
                    </span>
                  )}
                  {count !== undefined && count > 0 && (
                    <span className="text-xs tabular-nums text-faint">
                      <span aria-hidden>{count}</span>
                      <span className="sr-only">
                        , {count} {countLabel}
                      </span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto hidden space-y-4 border-t border-line px-5 py-4 md:block">
        {user && (
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent"
            >
              {(user.name || user.email).charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{user.name || 'Signed in'}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted hover:bg-paper hover:text-ink"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}

        <div role="status">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <span className={`h-2.5 w-2.5 rounded-full ${status.dot}`} aria-hidden />
            {status.text}
          </p>
          <p className="mt-0.5 text-xs text-faint">{status.hint}</p>
        </div>
      </div>
    </aside>
  );
}
