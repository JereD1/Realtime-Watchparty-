'use client';
import { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      if (res.ok) { window.location.href = '/admin'; return; }
      setProblem((await res.json().catch(() => null))?.message ?? 'That didn’t work. Try again.');
    } catch {
      setProblem('Couldn’t reach the site. Check your connection.');
    }
    setBusy(false);
  };

  return (
    <main className="flex min-h-[100dvh] items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-card border border-line bg-panel p-6">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent"><Lock className="h-5 w-5" /></span>
        <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]">Watch Party admin</h1>
        <p className="mt-1 text-sm text-muted">Enter the admin password.</p>
        <label className="mt-5 block">
          <span className="sr-only">Password</span>
          <input type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
            className="h-11 w-full rounded-lg border border-line2 bg-page px-3 text-base text-ink placeholder:text-dim focus:border-accent focus:outline-none sm:text-sm" />
        </label>
        {problem && <p role="alert" className="mt-3 text-sm text-live">{problem}</p>}
        <button type="submit" disabled={busy || !password} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </button>
      </form>
    </main>
  );
}
