'use client';
// Keeps open pages up to date: every 20 seconds (and on coming back to the
// tab) it asks for the latest version of the matches and tournaments, and when
// that isn't the version the page was drawn with, refreshes the page's data in
// place. Nothing reloads: streams keep playing, and tabs, scroll position and
// settings stay as they are. A refresh that still comes back with older data
// (a copy that hadn't caught up yet) is simply tried again on the next check.
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const EVERY_MS = 20_000;

/** `shown`: the version of the data this page was drawn with (app/layout.tsx) */
export default function LiveUpdates({ shown }: { shown: string | null }) {
  const router = useRouter();
  const path = usePathname();
  const drawn = useRef(shown);
  drawn.current = shown;
  const off = path.startsWith('/admin');

  useEffect(() => {
    if (off) return;
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const res = await fetch('/api/updates');
        const v = res.ok ? ((await res.json()) as { v?: string | null }).v : null;
        if (v && v !== drawn.current) router.refresh();
      } catch { /* offline: try again next time */ }
      busy = false;
    };
    void check();
    const iv = setInterval(check, EVERY_MS);
    const onShow = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onShow); };
  }, [off, router]);

  return null;
}
