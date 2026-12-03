'use client';
// Every stream at once, like MultiTwitch: a grid that sizes itself to how many
// are on, any one of them full screen, one made big ("focus"), a stream's chat
// beside the grid, and viewers can switch streams off for themselves.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Expand, LayoutGrid, Maximize2, MessageSquare, Minimize2, PictureInPicture2, X } from 'lucide-react';
import { chatUrl, columnsFor, playerUrl, watchUrl, type Stream } from '@/lib/stream-url';

const REFRESH_MS = 60_000;
// Phones: one column. Bigger screens: as many as the number of streams needs.
const COLS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3', 4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' };
const OFF_KEY = 'watchparty:off';

const Badge = ({ s }: { s: Stream }) => (
  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${s.source.platform === 'twitch' ? 'bg-[#9146ff] text-white' : 'bg-[#ff0033] text-white'}`}>
    {s.source.platform === 'twitch' ? 'Twitch' : 'YouTube'}
  </span>
);

const fullscreen = (el: Element | null) => {
  if (!el) return;
  if (document.fullscreenElement) void document.exitFullscreen();
  else void el.requestFullscreen?.().catch(() => {});
};

const btn = 'flex h-8 w-8 items-center justify-center rounded-md bg-black/60 text-white/90 backdrop-blur transition-colors hover:bg-black hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

function Tile({ s, host, big, chatting, onFocus, onChat }: { s: Stream; host: string; big: boolean; chatting: boolean; onFocus: () => void; onChat: (() => void) | null }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className={`stream-tile group relative aspect-video w-full overflow-hidden rounded-card border bg-black ${chatting ? 'border-accent' : 'border-line'}`}>
      <iframe
        src={playerUrl(s.source, host)} title={s.title} className="absolute inset-0 h-full w-full"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen
      />
      {/* Shown on hover, and always on touch screens where there's no hover */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-2 opacity-100 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
        <span className="flex min-w-0 items-center gap-2 pt-1">
          <Badge s={s} />
          <span className="truncate text-sm font-semibold text-white drop-shadow">{s.title}</span>
        </span>
        <span className="pointer-events-auto flex shrink-0 gap-1">
          <button type="button" className={btn} onClick={onFocus} aria-label={big ? `Back to the grid` : `Make ${s.title} big`} title={big ? 'Back to the grid' : 'Make big'}>
            {big ? <LayoutGrid className="h-4 w-4" /> : <PictureInPicture2 className="h-4 w-4" />}
          </button>
          {onChat && (
            <button type="button" className={`${btn} ${chatting ? '!bg-accent' : ''}`} onClick={onChat} aria-pressed={chatting} aria-label={`${chatting ? 'Hide' : 'Show'} the chat for ${s.title}`} title="Chat">
              <MessageSquare className="h-4 w-4" />
            </button>
          )}
          <button type="button" className={btn} onClick={() => fullscreen(ref.current)} aria-label={`${s.title} full screen`} title="Full screen">
            <Maximize2 className="h-4 w-4" />
          </button>
          <a className={btn} href={watchUrl(s.source)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.title} on ${s.source.platform === 'twitch' ? 'Twitch' : 'YouTube'}`} title="Open">
            <ExternalLink className="h-4 w-4" />
          </a>
        </span>
      </div>
    </div>
  );
}

export default function StreamGrid({ initial }: { initial: Stream[] }) {
  const [streams, setStreams] = useState(initial);
  // Twitch needs this site's own address, which is only known in the browser
  const [host, setHost] = useState('');
  const [off, setOff] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [chat, setChat] = useState<string | null>(null);
  const [isFull, setIsFull] = useState(false);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHost(window.location.hostname);
    try { setOff(JSON.parse(localStorage.getItem(OFF_KEY) ?? '[]')); } catch { /* none */ }
    const onFull = () => setIsFull(document.fullscreenElement === grid.current);
    document.addEventListener('fullscreenchange', onFull);
    return () => document.removeEventListener('fullscreenchange', onFull);
  }, []);

  // New streams from the admin, without a reload. Ones already playing keep playing.
  useEffect(() => {
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/streams', { cache: 'no-store' });
        const data = res.ok ? await res.json() : null;
        if (Array.isArray(data)) setStreams((now) => (JSON.stringify(now) === JSON.stringify(data) ? now : data));
      } catch { /* keep what we have */ }
    };
    const iv = setInterval(load, REFRESH_MS);
    return () => clearInterval(iv);
  }, []);

  const toggle = useCallback((id: string) => {
    setOff((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      try { localStorage.setItem(OFF_KEY, JSON.stringify(next)); } catch { /* private window */ }
      return next;
    });
  }, []);

  const shown = useMemo(() => streams.filter((s) => !off.includes(s.id)), [streams, off]);
  const big = shown.find((s) => s.id === focus) ?? null;
  const rest = big ? shown.filter((s) => s.id !== big.id) : shown;
  const chatting = shown.find((s) => s.id === chat) ?? null;
  const chatSrc = chatting && host ? chatUrl(chatting.source, host) : null;
  const cols = columnsFor(rest.length);

  if (!streams.length) {
    return (
      <div className="flex min-h-[220px] w-full flex-col items-center sm:aspect-[21/9] justify-center rounded-card border border-dashed border-line2 bg-panel/40 px-6 text-center">
        <p className="text-lg font-semibold">No streams on right now</p>
        <p className="mt-1 text-sm text-muted">They show up here as soon as they go live. Check the schedule for what&apos;s next.</p>
      </div>
    );
  }

  const tile = (s: Stream, isBig = false) => (
    <Tile key={s.id} s={s} host={host} big={isBig} chatting={chat === s.id}
      onFocus={() => setFocus(isBig ? null : s.id)}
      onChat={chatUrl(s.source, 'x') ? () => setChat(chat === s.id ? null : s.id) : null} />
  );

  return (
    <section aria-label="Streams" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {streams.length > 1 && (
          <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto" role="group" aria-label="Streams to show">
            {streams.map((s) => {
              const on = !off.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => toggle(s.id)} aria-pressed={on}
                  className={`flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-2 pr-3 text-[13px] font-medium transition-colors ${on ? 'border-accent/50 bg-accent/15 text-ink' : 'border-line text-dim hover:text-muted'}`}>
                  <span className={`h-2 w-2 rounded-full ${on ? (s.source.platform === 'twitch' ? 'bg-[#9146ff]' : 'bg-[#ff0033]') : 'bg-line2'}`} />
                  {s.title}
                </button>
              );
            })}
          </div>
        )}
        <div className="ml-auto flex gap-1.5">
          {big && <button type="button" onClick={() => setFocus(null)} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-muted hover:border-line2 hover:text-ink"><LayoutGrid className="h-4 w-4" /> Grid</button>}
          <button type="button" onClick={() => fullscreen(grid.current)} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-muted hover:border-line2 hover:text-ink">
            {isFull ? <Minimize2 className="h-4 w-4" /> : <Expand className="h-4 w-4" />} {isFull ? 'Exit full screen' : 'Full screen all'}
          </button>
        </div>
      </div>

      <div ref={grid} className="stream-grid">
        {!shown.length ? (
          <p className="rounded-card border border-dashed border-line2 px-4 py-14 text-center text-sm text-muted">You&apos;ve switched every stream off. Tap one above to bring it back.</p>
        ) : (
          <div className={`flex flex-col gap-2 ${chatSrc ? 'lg:flex-row' : ''}`}>
            <div className="min-w-0 flex-1 space-y-2">
              {big && (
                <div className={rest.length ? 'grid gap-2 xl:grid-cols-[minmax(0,1fr)_260px]' : ''}>
                  {tile(big, true)}
                  {rest.length > 0 && (
                    <div className="no-scrollbar flex gap-2 overflow-x-auto xl:flex-col xl:overflow-y-auto">
                      {rest.map((s) => <div key={s.id} className="w-[220px] shrink-0 xl:w-full">{tile(s)}</div>)}
                    </div>
                  )}
                </div>
              )}
              {!big && <div className={`grid gap-2 ${COLS[cols]}`}>{rest.map((s) => tile(s))}</div>}
            </div>
            {chatSrc && chatting && (
              <aside className="flex h-[420px] w-full shrink-0 flex-col overflow-hidden rounded-card border border-line bg-panel lg:h-auto lg:min-h-[420px] lg:w-[340px]">
                <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                  <Badge s={chatting} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{chatting.title} chat</span>
                  <button type="button" onClick={() => setChat(null)} aria-label="Close the chat" className="rounded-md p-1.5 text-muted hover:bg-panel2 hover:text-ink"><X className="h-4 w-4" /></button>
                </div>
                <iframe src={chatSrc} title={`${chatting.title} chat`} className="min-h-0 w-full flex-1 bg-white" />
              </aside>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
