'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Mark from './Mark';

const LINKS = [
  { href: '/', label: 'Watch' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/tournaments', label: 'Tournaments' },
];

export default function Nav() {
  const path = usePathname() ?? '/';
  if (path.startsWith('/admin')) return null;
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href) || (href === '/tournaments' && path.startsWith('/matches')));
  return (
    <nav className="sticky top-0 z-40 border-b border-line bg-page/60 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:[html[data-theater]_&]:max-w-[1760px]">
        <Link href="/" className="-ml-2 flex h-11 shrink-0 items-center gap-2 rounded-lg px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
          <Mark size={28} />
          <span className="sr-only text-[15px] font-semibold tracking-[-0.02em] min-[440px]:not-sr-only">Watch Party</span>
        </Link>
        <div className="no-scrollbar ml-auto flex gap-0.5 overflow-x-auto min-[360px]:gap-1 sm:ml-0">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={on(l.href) ? 'page' : undefined}
              className={`inline-flex h-10 items-center whitespace-nowrap rounded-lg px-1.5 text-sm font-medium min-[360px]:px-3 min-[360px]:text-[15px] transition-colors ${on(l.href) ? 'bg-white/10 text-ink' : 'text-muted hover:text-ink'}`}>
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
