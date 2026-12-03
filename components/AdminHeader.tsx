'use client';
// The top of each admin page: what it is, the admin's sections, signing out.
// Plain links, so leaving with unsaved changes still asks first.
import { ExternalLink, LogOut } from 'lucide-react';
import Mark from './Mark';

const SECTIONS = [
  { href: '/admin', label: 'Streams' },
  { href: '/admin/prizes', label: 'Prizes' },
];

export default function AdminHeader({ title, text, current }: { title: string; text: string; current: string }) {
  const logout = async () => { await fetch('/api/admin/logout', { method: 'POST' }); window.location.href = '/admin/login'; };
  return (
    <header>
      <div className="flex items-center gap-3">
        <Mark size={32} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="text-[13px] text-muted">{text}</p>
        </div>
        <a href="/" target="_blank" className="hidden h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted hover:text-ink sm:flex"><ExternalLink className="h-4 w-4" /> View site</a>
        <button type="button" onClick={() => void logout()} className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted hover:text-ink"><LogOut className="h-4 w-4" /> Sign out</button>
      </div>
      <nav className="mt-4 flex gap-1 border-b border-line" aria-label="Admin sections">
        {SECTIONS.map((s) => (
          <a key={s.href} href={s.href} aria-current={current === s.href ? 'page' : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${current === s.href ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{s.label}</a>
        ))}
      </nav>
    </header>
  );
}
