// The Watch Party mark: a white W on blue. The same drawing is the site's icon
// (app/icon.svg, app/apple-icon.tsx).
export const BLUE = '#2563EB';
export const W_PATH = 'M15 21 L23.5 44 L32 27 L40.5 44 L49 21';

export default function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <rect width="64" height="64" rx="15" fill={BLUE} />
      <path d={W_PATH} fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
