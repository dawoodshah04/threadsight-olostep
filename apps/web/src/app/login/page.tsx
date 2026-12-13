'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { clearApiToken } from '@/lib/api';
import { Logo } from '@/components/Sidebar';

type Mode = 'signin' | 'signup';

const inputClass =
  'w-full min-h-11 rounded-md border border-line bg-surface px-3.5 text-base text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15';

export default function LoginPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'demo' | 'form' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPending && session) router.replace('/');
  }, [isPending, session, router]);

  const finish = () => {
    clearApiToken();
    // A full navigation makes sure the app reads the new session cookie.
    window.location.assign('/');
  };

  const demoLogin = async () => {
    setError(null);
    setBusy('demo');
    try {
      const res = await fetch('/api/demo-login', { method: 'POST' });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message ?? 'Demo login failed. Try again in a moment.');
      }
      finish();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed. Try again in a moment.');
      setBusy(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy('form');
    const result =
      mode === 'signin'
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: name.trim() || email.split('@')[0] });
    if (result.error) {
      setError(result.error.message ?? 'Something went wrong. Check your details and try again.');
      setBusy(null);
      return;
    }
    finish();
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <Logo size={40} />
          <span className="text-2xl font-semibold tracking-tight text-ink">Threadsight</span>
        </div>

        <div className="rounded-lg border border-line bg-surface p-6 shadow-panel">
          <h1 className="text-xl font-semibold text-ink">
            {mode === 'signin' ? 'Sign in to your workspace' : 'Create your account'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Research what people complain about, ranked and linked to the real posts.
          </p>

          <button
            type="button"
            onClick={() => void demoLogin()}
            disabled={busy !== null}
            className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-base font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy === 'demo' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {busy === 'demo' ? 'Signing in…' : 'Try the demo account'}
          </button>
          <p className="mt-2 text-center text-xs text-muted">One click, no sign-up. Shared account for trying the app.</p>

          <div className="my-5 flex items-center gap-3 text-sm text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            or use email
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink">
                  Name
                </label>
                <input
                  id="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="password-hint"
                className={inputClass}
              />
              {mode === 'signup' && (
                <p id="password-hint" className="mt-1 text-xs text-muted">
                  At least 8 characters.
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-heat-max/30 bg-heat-max/5 p-3 text-sm text-heat-max"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy !== null}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-ink bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === 'form' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-muted">
            {mode === 'signin' ? 'New here?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null);
              }}
              className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
            >
              {mode === 'signin' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
