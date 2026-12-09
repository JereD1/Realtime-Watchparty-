'use client';
// Counts page views for Web Analytics in the Realtime admin. No cookies and
// nothing stored in the browser. Only on the live site, never on the admin.
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const LIVE = 'watchparty.realtimeprod.com';
const ENDPOINT = 'https://www.realtimeprod.com/api/visits';

export default function PageViews() {
  const path = usePathname() ?? '/';
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (window.location.hostname !== LIVE || window.self !== window.top || navigator.webdriver) return;
    if (/^\/admin(\/|$)/.test(path) || last.current === path) return;
    // A moment later, so the new page's title is in place
    const timer = window.setTimeout(() => {
      const first = last.current === null;
      last.current = path;
      const q = new URLSearchParams(window.location.search);
      const body = JSON.stringify({
        p: path,
        t: document.title,
        w: window.innerWidth,
        // Where they came from counts once, on the page they arrived on
        r: first ? document.referrer : '',
        c: first ? q.get('utm_source') || q.get('ref') || '' : '',
      });
      // Plain text, so the browser sends it straight away without asking Realtime first
      const blob = new Blob([body], { type: 'text/plain' });
      if (!navigator.sendBeacon?.(ENDPOINT, blob)) {
        fetch(ENDPOINT, { method: 'POST', body, keepalive: true, mode: 'no-cors', headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [path]);

  return null;
}
