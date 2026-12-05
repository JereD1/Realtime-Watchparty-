'use client';
// Behind every public page: the current tournament's art, blurred into colour.
// Panels are see-through while it's there (app/globals.css). Not in the admin.
import { usePathname } from 'next/navigation';

export default function Backdrop({ src }: { src?: string }) {
  const path = usePathname() ?? '/';
  if (!src || path.startsWith('/admin')) return null;
  return (
    <div className="wp-backdrop" aria-hidden>
      <div style={{ backgroundImage: `url("${src.replace(/"/g, '%22')}")` }} />
    </div>
  );
}
