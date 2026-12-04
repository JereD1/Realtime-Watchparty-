'use client';
// Keeps open pages up to date: every 20 seconds (and on coming back to the
// tab) it asks whether any match or tournament changed, and if so refreshes
// the page's data in place. Nothing reloads: streams keep playing, and tabs,
// scroll position and settings stay as they are.
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const EVERY_MS = 20_000;

export default function LiveUpdates() {
  const router = useRouter();
  const path = usePathname();
  const seen = useRef<string | null>(null);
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
        if (v) {
          if (seen.current && v !== seen.current) router.refresh();
          seen.current = v;
        }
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
