'use client';
// A date in the viewer's own time zone. The server doesn't know it, so it
// writes the date in UTC and the browser swaps in the local one.
import { useEffect, useState } from 'react';

type Style = 'time' | 'day' | 'full';
const OPTIONS: Record<Style, Intl.DateTimeFormatOptions> = {
  time: { hour: '2-digit', minute: '2-digit' },
  day: { weekday: 'long', day: 'numeric', month: 'long' },
  full: { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
};

export default function LocalTime({ iso, style = 'full' }: { iso: string; style?: Style }) {
  const date = new Date(iso);
  const valid = !Number.isNaN(date.getTime());
  const [text, setText] = useState(() => (valid ? date.toLocaleString('en-GB', { ...OPTIONS[style], timeZone: 'UTC' }) + (style === 'day' ? '' : ' UTC') : iso));
  useEffect(() => { if (valid) setText(date.toLocaleString(undefined, OPTIONS[style])); }, [iso, style]); // eslint-disable-line react-hooks/exhaustive-deps
  return <time dateTime={valid ? date.toISOString() : undefined} suppressHydrationWarning>{text}</time>;
}
