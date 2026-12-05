'use client';
import { useRef, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import Mark from '@/components/Mark';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const field = useRef<HTMLInputElement>(null);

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
    // Ready for the next try: typing replaces what's there
    requestAnimationFrame(() => { field.current?.focus(); field.current?.select(); });
  };

  return (
    <main className="flex min-h-[100dvh] items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-card border border-line bg-panel p-6">
        <span className="flex items-center gap-2">
          <Mark size={36} />
          <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">Admin</span>
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-[-0.03em]">Watch Party admin</h1>
        <p className="mt-1 text-sm text-muted">Enter the admin password.</p>
        <label className="mt-5 block">
          <span className="sr-only">Password</span>
          <span className="relative block">
            <input ref={field} type={show ? 'text' : 'password'} autoComplete="current-password" autoFocus required value={password} onChange={(e) => { setPassword(e.target.value); setProblem(''); }} placeholder="Password"
              aria-invalid={!!problem} spellCheck={false} autoCapitalize="off" autoCorrect="off"
              className={`h-11 w-full rounded-lg border bg-page/70 pl-3 pr-11 text-base text-ink placeholder:text-dim focus:outline-none sm:text-sm ${problem ? 'border-live/60 focus:border-live' : 'border-line2 focus:border-accent'}`} />
            <button type="button" onClick={() => { setShow(!show); field.current?.focus(); }} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-dim hover:text-ink">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </span>
        </label>
        {problem && <p role="alert" className="mt-3 text-sm text-live">{problem}</p>}
        <button type="submit" disabled={busy || !password} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </button>
      </form>
    </main>
  );
}
