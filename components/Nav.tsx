'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
    <nav className="sticky top-0 z-40 border-b border-line bg-page/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-xs font-black text-white">W</span>
          <span className="hidden text-[15px] font-semibold tracking-[-0.02em] min-[380px]:inline">Watch Party</span>
        </Link>
        <div className="no-scrollbar ml-auto flex gap-1 overflow-x-auto sm:ml-0">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={on(l.href) ? 'page' : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${on(l.href) ? 'bg-panel2 text-ink' : 'text-muted hover:text-ink'}`}>
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
