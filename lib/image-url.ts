// lib/image-url.ts
// Logos, photos and tournament art are Cloudinary uploads, often big ones: a
// 28px logo was downloading the whole original. This asks Cloudinary for a copy
// the size it's shown at, in a lighter format where the browser can use one.

// A few steps, so places that differ by a pixel or two share the same copy
const STEPS = [64, 128, 256, 384, 640, 960, 1280, 1920];
const UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

/** The picture for something shown `width` px wide (sharp on phones: twice that). Other addresses come back as they are. */
export function sized(url: string, width: number): string {
  const m = url.match(UPLOAD);
  // Already asking for a size, like "w_200,c_fill/" or "f_auto/"
  if (!m || /^[a-z]{1,3}_[^/]*\//.test(m[2])) return url;
  const w = STEPS.find((s) => s >= width * 2) ?? STEPS[STEPS.length - 1];
  return `${m[1]}f_auto,q_auto,c_limit,w_${w}/${m[2]}`;
}

/** A wide picture in several widths, so phones get a phone-sized one: <img {...wide(url, '100vw')} /> */
export function wide(url: string, sizes: string): { src: string; srcSet?: string; sizes?: string } {
  const src = sized(url, 640);
  if (src === url) return { src };
  return { src, srcSet: [640, 960, 1280, 1920].map((w) => `${sized(url, w / 2)} ${w}w`).join(', '), sizes };
}
