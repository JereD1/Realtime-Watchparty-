'use client';
// The top of each admin page: a bar like the site's own (the admin's sections,
// the site, signing out), then what the page is. Plain links, so leaving with
// unsaved changes still asks first.
import { ExternalLink, LogOut } from 'lucide-react';
import Mark from './Mark';

const SECTIONS = [
  { href: '/admin', label: 'Streams' },
  { href: '/admin/prizes', label: 'Prizes' },
];

const quiet = 'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

export function AdminBar({ current }: { current: string }) {
  const logout = async () => { await fetch('/api/admin/logout', { method: 'POST' }); window.location.href = '/admin/login'; };
  return (
    <div className="sticky top-0 z-40 border-b border-line bg-page/60 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <a href="/admin" className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
          <Mark size={28} />
          <span className="hidden text-[15px] font-semibold tracking-[-0.02em] sm:inline">Watch Party</span>
          <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">Admin</span>
        </a>
        <nav className="flex gap-1" aria-label="Admin sections">
          {SECTIONS.map((s) => (
            <a key={s.href} href={s.href} aria-current={current === s.href ? 'page' : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${current === s.href ? 'bg-white/10 text-ink' : 'text-muted hover:text-ink'}`}>{s.label}</a>
          ))}
        </nav>
        <div className="ml-auto flex gap-1">
          <a href="/" target="_blank" className={`${quiet} hidden sm:flex`}><ExternalLink className="h-4 w-4" /> View site</a>
          <button type="button" onClick={() => void logout()} className={quiet} aria-label="Sign out" title="Sign out"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span></button>
        </div>
      </div>
    </div>
  );
}

export default function AdminHeader({ title, text }: { title: string; text: string }) {
  return (
    <header>
      <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">{title}</h1>
      <p className="mt-2 text-muted">{text}</p>
    </header>
  );
}
