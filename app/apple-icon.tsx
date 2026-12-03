// The icon phones use for "Add to Home Screen": the W on blue, square (the
// phone rounds the corners itself).
import { ImageResponse } from 'next/og';
import { BLUE, W_PATH } from '@/components/Mark';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BLUE }}>
        <svg width="180" height="180" viewBox="0 0 64 64">
          <path d={W_PATH} fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size,
  );
}
