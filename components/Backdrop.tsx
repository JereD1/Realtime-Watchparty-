'use client';
// Behind every page, the admin's too: the current tournament's art, blurred
// into colour. Panels are see-through while it's there (app/globals.css).
export default function Backdrop({ src }: { src?: string }) {
  if (!src) return null;
  return (
    <div className="wp-backdrop" aria-hidden>
      <div style={{ backgroundImage: `url("${src.replace(/"/g, '%22')}")` }} />
    </div>
  );
}
