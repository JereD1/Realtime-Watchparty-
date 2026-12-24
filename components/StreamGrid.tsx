'use client';
// Every stream at once, like MultiTwitch: a grid that sizes itself to how many
// are on, one made big ("main"), a stream's chat beside the grid, viewers can
// switch streams off for themselves, and the streams can fill the whole screen
// (on its own when a phone is turned sideways).
//
// Sound has its own bar, apart from the grid's buttons: mute, volume, "only
// this one" and mute all. It talks to the players through postMessage
// (lib/player-audio.ts) and follows what they report, so muting inside a
// player shows up in the bar too.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, ChevronDown, ExternalLink, Expand, Headphones, LayoutGrid, Maximize2, MessageSquare, Minimize2, MonitorPlay, Network, PictureInPicture2, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { chatUrl, columnsFor, fitMain, fitTiles, playerUrl, watchUrl, type MainFit, type Stream } from '@/lib/stream-url';
import type { Match, MatchMap } from '@/lib/realtime';
import { Logo, Status } from './bits';
import type { Panel } from './WatchPanels';
import { afterMute, audioCommands, PLAYER_ORIGIN, readAudio, shouldJumpToLive, youtubeListening, youtubeToLive, type Audio, type LiveTrack } from '@/lib/player-audio';
import { sized } from '@/lib/image-url';

const REFRESH_MS = 60_000;
// Phones: one column. Bigger screens: as many as the number of streams needs.
const COLS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3', 4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' };
const OFF_KEY = 'watchparty:off';
const VOLUME_KEY = 'watchparty:volume';
// Theater mode: one main stream, the others under it, a rail beside (app/layout.tsx reads it too)
const THEATER_KEY = 'watchparty:theater';
// The players start muted: browsers only start a video by themselves without sound
const START: Audio = { muted: true, volume: 1 };
// After we change a player's sound, its reports from before the change are ignored this long
const QUIET_MS = 1200;
const GAP = 8;
// The bar under each stream when they fill the screen (h-9 and its border)
const BAR = 38;
const tall = (w: number) => (w * 9) / 16 + BAR;
// The height left in the column of small streams beside the main one, under them
const spareBeside = (f: MainFit, n: number) => tall(f.main) - (n * tall(f.side) + (n - 1) * GAP) - GAP;
// A phone on its side: the streams fill the screen
const PHONE_SIDEWAYS = '(orientation: landscape) and (pointer: coarse) and (max-height: 560px)';

type Mode = false | 'button' | 'sideways';

// iPhones and iPads only let a video's sound be turned on by a tap inside the player itself
const isApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const Badge = ({ s }: { s: Stream }) => (
  <span className={`rounded px-1.5 py-0.5 text-[13px] font-semibold leading-4 ${s.source.platform === 'twitch' ? 'bg-[#9146ff] text-white' : 'bg-[#ff0033] text-white'}`}>
    {s.source.platform === 'twitch' ? 'Twitch' : 'YouTube'}
  </span>
);

const dot = (s: Stream) => (s.source.platform === 'twitch' ? 'bg-[#9146ff]' : 'bg-[#ff0033]');


type TileProps = {
  s: Stream; host: string; origin: string; big: boolean; chatting: boolean; filling: boolean; sound: boolean; className?: string;
  /** Theater mode's main stream: it stays main, so no button to change that */
  fixed?: boolean;
  onFocus: () => void; onChat: (() => void) | null; onExpand: () => void; frame: (el: HTMLIFrameElement | null) => void; onLoad: () => void;
};

function Tile({ s, host, origin, big, chatting, filling, sound, className = '', fixed, onFocus, onChat, onExpand, frame, onLoad }: TileProps) {
  // The stream's buttons sit on a bar under the video, never on it, so they can't
  // cover the player's own controls (on phones its mute button is at the top)
  const cap = `flex ${filling ? 'h-8 w-8' : 'h-10 w-10 sm:h-9 sm:w-9'} items-center justify-center rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${filling ? 'text-white/70 hover:bg-white/10 hover:text-white' : 'text-muted hover:bg-panel2 hover:text-ink'}`;
  return (
    <div className={`stream-tile flex w-full flex-col overflow-hidden border ${filling ? 'rounded-md bg-black/55' : 'rounded-card bg-panel'} ${chatting ? 'border-accent' : filling ? 'border-white/10' : 'border-line'} ${className}`}>
      <div className="relative aspect-video w-full bg-black">
        {/* Twitch needs this site's address, so the player waits until the browser knows it */}
        {host && (
          <iframe
            ref={frame} onLoad={onLoad}
            src={playerUrl(s.source, host, origin)} title={s.title} className="absolute inset-0 h-full w-full"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen
          />
        )}
      </div>
      <div className={`flex shrink-0 items-center gap-2 pl-2.5 pr-1 ${filling ? 'h-9 text-white' : 'h-11'}`}>
        {/* On a phone a dot in the platform's colour, so the stream's name has the room */}
        {filling ? <Badge s={s} /> : <><span className={`ml-1 h-2 w-2 shrink-0 rounded-full sm:hidden ${dot(s)}`} aria-hidden /><span className="hidden sm:flex"><Badge s={s} /></span></>}
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.title}</span>
        {sound && <Volume2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-label="Sound on" />}
        <span className="flex shrink-0 gap-0.5">
          {!fixed && (
            <button type="button" className={cap} onClick={onFocus} aria-label={big ? 'Back to the grid' : `Make ${s.title} the main stream`} title={big ? 'Back to the grid' : 'Make main'}>
              {big ? <LayoutGrid className="h-4 w-4" /> : <PictureInPicture2 className="h-4 w-4" />}
            </button>
          )}
          {onChat && (
            <button type="button" className={`${cap} ${chatting ? '!bg-accent !text-accent-ink' : ''}`} onClick={onChat} aria-pressed={chatting} aria-label={`${chatting ? 'Hide' : 'Show'} the chat for ${s.title}`} title="Chat">
              <MessageSquare className="h-4 w-4" />
            </button>
          )}
          {!filling && (
            <button type="button" className={cap} onClick={onExpand} aria-label={`${s.title} full screen`} title="Full screen">
              <Maximize2 className="h-4 w-4" />
            </button>
          )}
          <a className={cap} href={watchUrl(s.source)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.title} on ${s.source.platform === 'twitch' ? 'Twitch' : 'YouTube'}`} title="Open">
            <ExternalLink className="h-4 w-4" />
          </a>
        </span>
      </div>
    </div>
  );
}

type SoundProps = {
  streams: Stream[]; audio: Record<string, Audio>; floating: boolean; blocked: string[];
  onChange: (id: string, change: Partial<Audio>) => void; onOnly: (id: string) => void; onMuteAll: () => void; onDismiss: () => void; onClose?: () => void;
};

// Said when a player turned its own sound off and the page can't turn it back on
function MutedNote({ streams, blocked, onDismiss, className }: { streams: Stream[]; blocked: string[]; onDismiss: () => void; className: string }) {
  const names = streams.filter((s) => blocked.includes(s.id)).map((s) => s.title);
  if (!names.length) return null;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return (
    <div role="status" className={`flex items-start gap-2 rounded-lg border border-amber-400/40 bg-[#2a2210] px-3 py-2 text-[13px] text-amber-100 ${className}`}>
      <VolumeX className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <p className="min-w-0 flex-1">The player turned the sound off for {list}. Tap the speaker inside the video to turn it back on.</p>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-mr-1 rounded p-0.5 text-amber-200/70 hover:text-amber-100"><X className="h-4 w-4" /></button>
    </div>
  );
}

// The live matches, under the streams when they fill the screen, with each map
// played so far (who won it, and its score) and the one being played. Not links:
// leaving the page would stop the streams.
const MODE_SHORT: Record<string, string> = { 'search and destroy': 'SnD', hardpoint: 'Hardpoint', control: 'Control' };

function MapChip({ mm, m, now }: { mm: MatchMap; m: Match; now: boolean }) {
  const a = mm.team1_score ?? 0, b = mm.team2_score ?? 0;
  const winner = mm.winning_team_id === m.team1?._id ? m.team1 : mm.winning_team_id === m.team2?._id ? m.team2 : null;
  const won1 = winner && winner === m.team1, won2 = winner && winner === m.team2;
  const mode = mm.game_mode ? MODE_SHORT[mm.game_mode.toLowerCase()] ?? mm.game_mode : null;
  return (
    <span className={`flex shrink-0 items-center gap-2 rounded-md py-1 pl-2 pr-2.5 text-[13px] ${now ? 'bg-live/15 ring-1 ring-live/40' : 'bg-white/[0.06]'}`}
      title={`Map ${mm.map_number}${mm.map_name ? `, ${mm.map_name}` : ''}${mm.game_mode ? `, ${mm.game_mode}` : ''}${winner ? `: ${winner.name} won ${a}–${b}` : now ? ': being played' : ''}`}>
      {now ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" aria-hidden /> : winner ? <Logo team={winner} size={18} /> : null}
      <span className="font-medium text-white/50">M{mm.map_number}</span>
      <span className="max-w-[9rem] truncate font-semibold text-white/90">{mm.map_name ?? mode ?? 'Map'}</span>
      {mm.map_name && mode && <span className="hidden text-white/45 xl:inline">{mode}</span>}
      {(winner || now) && (
        <span className="font-mono font-semibold tabular-nums">
          <span className={won1 ? 'text-accent' : now ? 'text-white' : 'text-white/50'}>{a}</span>
          <span className="mx-0.5 text-white/35">–</span>
          <span className={won2 ? 'text-accent' : now ? 'text-white' : 'text-white/50'}>{b}</span>
        </span>
      )}
    </span>
  );
}

// Played maps, then the one being played (marked live, or else the first not finished)
function liveMaps(list: MatchMap[] = []) {
  const sorted = [...list].sort((x, y) => x.map_number - y.map_number);
  const done = (mm: MatchMap) => mm.status === 'completed' || !!mm.winning_team_id;
  const current = sorted.find((mm) => !done(mm) && mm.status && mm.status !== 'pending') ?? sorted.find((mm) => !done(mm));
  return { current, done, all: sorted, shown: sorted.filter((mm) => done(mm) || mm === current) };
}

/** `stacked`: narrow cards, one under another, for the column beside the main stream */
function LiveNow({ matches, maps, stacked }: { matches: Match[]; maps: Record<string, MatchMap[]>; stacked?: boolean }) {
  // Stacked cards open to every map; one match on its own starts open
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <>
      {matches.map((m) => {
        const s1 = m.series_score_team1 ?? 0, s2 = m.series_score_team2 ?? 0;
        const meta = [m.round, m.series_type?.toUpperCase().replace('BO', 'Bo')].filter(Boolean).join(', ');
        const { current, done, all, shown } = liveMaps(maps[m._id]);
        const chips = shown.length > 0 && (
          <div aria-label="Maps" className={`flex flex-wrap gap-1.5 ${stacked ? '' : 'justify-center'}`}>
            {shown.map((mm) => <MapChip key={mm._id} mm={mm} m={m} now={mm === current} />)}
          </div>
        );
        if (stacked) {
          // A scoreboard: the series score in boxes, then the maps with their scores and
          // winners. Closed, just the map being played; open, every map.
          const isOpen = open[m._id] ?? matches.length === 1;
          const list = isOpen ? all : current ? [current] : [];
          const row = (t: Match['team1'], score: number, lead: boolean, lost: boolean) => (
            <span className="flex items-center gap-2.5 px-3 py-1.5">
              <Logo team={t} size={26} />
              <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${lost ? 'text-white/55' : ''}`}>{t?.name ?? 'TBD'}</span>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-mono text-lg font-bold tabular-nums ${lead ? 'bg-accent text-accent-ink shadow-[0_0_18px_rgb(var(--accent)/0.35)]' : 'bg-white/[0.08] text-white/70'}`}>{score}</span>
            </span>
          );
          const scoreboard = (
            <>
              <span className="flex items-center gap-2 bg-white/[0.06] px-3 py-1.5">
                <Status status="live" />
                {meta && <span className="ml-auto truncate text-[13px] font-medium text-white/60">{meta}</span>}
                {all.length > 0 && <ChevronDown className={`h-4 w-4 shrink-0 text-white/60 transition-transform ${meta ? '' : 'ml-auto'} ${isOpen ? 'rotate-180' : ''}`} />}
              </span>
              <span className="block py-1">
                {row(m.team1, s1, s1 > s2, s1 < s2)}
                {row(m.team2, s2, s2 > s1, s2 < s1)}
              </span>
            </>
          );
          return (
            <div key={m._id} className="w-[300px] shrink-0 overflow-hidden rounded-xl bg-black/60 ring-1 ring-white/10">
              {all.length > 0 ? (
                <button type="button" onClick={() => setOpen((o) => ({ ...o, [m._id]: !isOpen }))} aria-expanded={isOpen}
                  aria-label={`${m.team1?.name ?? 'TBD'} ${s1}, ${m.team2?.name ?? 'TBD'} ${s2}: ${isOpen ? 'hide' : 'show'} the maps`}
                  className="block w-full text-left transition-colors hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
                  {scoreboard}
                </button>
              ) : <div>{scoreboard}</div>}
              {list.length > 0 && (
                <ol aria-label="Maps" className="border-t border-white/[0.08] px-1.5 py-1.5 text-[13px]">
                  {list.map((mm) => {
                    const a = mm.team1_score ?? 0, b2 = mm.team2_score ?? 0;
                    const winner = mm.winning_team_id === m.team1?._id ? m.team1 : mm.winning_team_id === m.team2?._id ? m.team2 : null;
                    const now = mm === current, played = done(mm);
                    const mode = mm.game_mode ? MODE_SHORT[mm.game_mode.toLowerCase()] ?? mm.game_mode : null;
                    return (
                      <li key={mm._id} className={`grid grid-cols-[1.25rem_minmax(0,1fr)_auto_1.25rem] items-center gap-2 rounded-md px-2 py-1.5 ${now ? 'bg-live/[0.14]' : ''} ${!played && !now ? 'text-white/35' : ''}`}>
                        <span className={`font-mono text-[13px] ${now ? 'text-live' : 'text-white/55'}`}>{mm.map_number}</span>
                        <span className="truncate">
                          <span className="font-semibold">{mm.map_name ?? mode ?? 'Map'}</span>
                          {mm.map_name && mode && <span className="ml-1.5 text-[13px] text-white/60">{mode}</span>}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {played || now ? (
                            <>
                              <span className={winner === m.team1 && winner ? 'text-accent' : now ? 'text-white' : 'text-white/50'}>{a}</span>
                              <span className="mx-0.5 text-white/30">–</span>
                              <span className={winner === m.team2 && winner ? 'text-accent' : now ? 'text-white' : 'text-white/50'}>{b2}</span>
                            </>
                          ) : '–'}
                        </span>
                        <span className="flex justify-end">
                          {winner ? <Logo team={winner} size={18} /> : now ? <span className="h-2 w-2 animate-pulse rounded-full bg-live" title="Being played" /> : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        }
        const name = (lost: boolean) => `max-w-[12rem] truncate text-base font-semibold ${lost ? 'text-white/55' : ''}`;
        return (
          <div key={m._id} className="flex shrink-0 flex-col items-center gap-2 rounded-lg border border-white/10 bg-black/55 py-2.5 pl-4 pr-5">
            <div className="flex items-center gap-4">
              <Status status="live" />
              <span className="flex min-w-0 items-center gap-2.5">
                <Logo team={m.team1} size={32} />
                <span className={name(s1 < s2)}>{m.team1?.name ?? 'TBD'}</span>
              </span>
              <span className="font-mono text-2xl font-bold tabular-nums text-accent [text-shadow:0_0_20px_rgb(var(--accent)/0.4)]">
                <span className={s1 < s2 ? 'text-accent/70' : ''}>{s1}</span><span className="mx-2 text-white/35">–</span><span className={s2 < s1 ? 'text-accent/70' : ''}>{s2}</span>
              </span>
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={name(s2 < s1)}>{m.team2?.name ?? 'TBD'}</span>
                <Logo team={m.team2} size={32} />
              </span>
              {meta && <span className="hidden whitespace-nowrap text-[13px] text-white/50 md:inline">{meta}</span>}
            </div>
            {chips}
          </div>
        );
      })}
    </>
  );
}

const PANEL_ICON = { bracket: Network, stats: BarChart3, prizes: Trophy } as const;

// The sound controls, in their own place: a bar under the grid, or a panel over
// the streams when they fill the screen
function Sound({ streams, audio, floating, blocked, onChange, onOnly, onMuteAll, onDismiss, onClose }: SoundProps) {
  const many = streams.length > 1;
  const anyOn = streams.some((s) => !(audio[s.id] ?? START).muted);
  const item = (s: Stream) => {
    const a = audio[s.id] ?? START;
    const on = !a.muted && a.volume > 0;
    return (
      <div key={s.id} className={`flex shrink-0 items-center gap-1.5 rounded-lg border py-1 pl-1 pr-1.5 ${blocked.includes(s.id) ? 'border-amber-400/60' : on ? 'border-accent/50 bg-accent/10' : floating ? 'border-white/10' : 'border-line bg-page/60'} ${floating ? 'w-full' : ''}`}>
        <button type="button" onClick={() => onChange(s.id, on ? { muted: true } : { muted: false, ...(a.volume > 0 ? {} : { volume: 0.5 }) })} aria-pressed={on}
          aria-label={`${on ? 'Mute' : 'Turn on the sound for'} ${s.title}`} title={on ? 'Mute' : 'Sound on'}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${on ? 'bg-accent text-accent-ink shadow-[0_0_16px_rgb(var(--accent)/0.45)]' : 'text-muted hover:bg-panel2 hover:text-ink'}`}>
          {on ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
        <span className={`flex min-w-0 items-center gap-1.5 text-[13px] font-medium ${floating ? 'flex-1' : 'max-w-[10rem]'}`}>
          <span className={`h-2 w-2 shrink-0 rounded-full ${dot(s)}`} />
          <span className="truncate">{s.title}</span>
        </span>
        <input type="range" min={0} max={100} step={1} value={Math.round((a.muted ? 0 : a.volume) * 100)}
          onChange={(e) => onChange(s.id, { volume: Number(e.target.value) / 100, muted: Number(e.target.value) === 0 })}
          aria-label={`Volume for ${s.title}`} className={`h-1 cursor-pointer accent-ink ${floating ? 'w-24' : 'hidden w-20 sm:block lg:w-24'}`} />
        {many && (
          <button type="button" onClick={() => onOnly(s.id)} aria-label={`Only hear ${s.title}`} title="Only this one"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-dim transition-colors hover:bg-panel2 hover:text-ink">
            <Headphones className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  if (floating) {
    return (
      <div role="dialog" aria-label="Sound" className="absolute left-2 top-14 z-20 max-h-[calc(100%-4rem)] w-[min(360px,calc(100%-1rem))] overflow-y-auto rounded-xl border border-white/10 bg-black/85 p-2 text-white backdrop-blur landscape:left-14 landscape:top-2 landscape:max-h-[calc(100%-1rem)]">
        <div className="mb-2 flex items-center gap-2 px-1">
          <p className="flex-1 text-[13px] font-semibold">Sound</p>
          {many && anyOn && <button type="button" onClick={onMuteAll} className="rounded-md px-2 py-1 text-[13px] font-medium text-white/70 hover:bg-white/10 hover:text-white">Mute all</button>}
          {onClose && <button type="button" onClick={onClose} aria-label="Close sound" className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>}
        </div>
        <MutedNote streams={streams} blocked={blocked} onDismiss={onDismiss} className="mb-2" />
        <div className="space-y-1.5">{streams.map(item)}</div>
      </div>
    );
  }

  return (
    <div role="group" aria-label="Sound" className="sticky bottom-2 z-20 rounded-card border border-line bg-panel/90 p-1.5 shadow-lg shadow-black/30 backdrop-blur">
      <MutedNote streams={streams} blocked={blocked} onDismiss={onDismiss} className="mb-1.5" />
      <div className="flex items-center gap-2">
        <span className="hidden shrink-0 items-center gap-1.5 pl-1.5 pr-1 text-sm font-semibold text-muted sm:flex">
          <Volume2 className="h-4 w-4" /> Sound
        </span>
        <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">{streams.map(item)}</div>
        {many && (
          <button type="button" onClick={onMuteAll} disabled={!anyOn}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-panel2 hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent">
            <VolumeX className="h-4 w-4" /> <span className="hidden sm:inline">Mute all</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** `art`: the tournament's picture, blurred behind the streams when they fill the screen */
/** `panels`: the tournament's bracket, stats and prizes, opened under the streams in full screen */
export default function StreamGrid({ initial, live = [], liveMaps = {}, side, art, panels = [] }: { initial: Stream[]; live?: Match[]; liveMaps?: Record<string, MatchMap[]>; side?: React.ReactNode; art?: string; panels?: Panel[] }) {
  const [streams, setStreams] = useState(initial);
  const [host, setHost] = useState('');
  const [origin, setOrigin] = useState('');
  const [off, setOff] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [chat, setChat] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(false);
  const [panel, setPanel] = useState<Panel['key'] | null>(null);
  const panelOpen = useRef(false);
  panelOpen.current = !!panel;
  const [soundOpen, setSoundOpen] = useState(false);
  const [audio, setAudio] = useState<Record<string, Audio>>({});
  const [fit, setFit] = useState({ cols: 1, width: 0 });
  const [mainFit, setMainFit] = useState<MainFit | null>(null);
  const [touch, setTouch] = useState(false);
  const [theater, setTheater] = useState(false);

  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const liveBar = useRef<HTMLDivElement>(null);
  // The live match cards: under the main stream, beside the small ones' column, or else under all the streams
  const [cardsBelow, setCardsBelow] = useState(false);
  const belowNow = useRef(false);
  const barRow = useRef<HTMLDivElement>(null);
  const belowRow = useRef<HTMLDivElement>(null);
  // Their last heights, under all the streams and under the main one
  const barTall = useRef(0);
  const belowTall = useRef(200);
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const streamsNow = useRef(streams);
  streamsNow.current = streams;
  // What the viewer chose this visit, put back when a player reloads
  const wanted = useRef(new Map<string, Partial<Audio>>());
  const saved = useRef<Record<string, number>>({});
  const heard = useRef(new Set<string>());
  const quiet = useRef(new Map<string, number>());
  const knock = useRef(new Map<string, ReturnType<typeof setInterval>>());
  const realFull = useRef(false);
  // To tell a player muting itself (an ad ending, a reconnect, the phone) from the viewer muting it
  const playing = useRef(new Map<string, string>());
  const moved = useRef(new Map<string, number>());
  const askedAt = useRef(new Map<string, number>());
  const retried = useRef(new Map<string, number>());
  const backAt = useRef(0);
  // YouTube live streams kept at the live edge
  const isLive = useRef(new Map<string, boolean>());
  const liveTrack = useRef(new Map<string, LiveTrack>());
  const [blocked, setBlocked] = useState<string[]>([]);

  const shown = useMemo(() => streams.filter((s) => !off.includes(s.id)), [streams, off]);
  const shownCount = useRef(0);
  shownCount.current = shown.length;

  useEffect(() => {
    setHost(window.location.hostname);
    setOrigin(window.location.origin);
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    try { setOff(JSON.parse(localStorage.getItem(OFF_KEY) ?? '[]')); } catch { /* none */ }
    try { setTheater(localStorage.getItem(THEATER_KEY) === '1'); } catch { /* none */ }
    try {
      const v = JSON.parse(localStorage.getItem(VOLUME_KEY) ?? '{}');
      if (v && typeof v === 'object') saved.current = v;
      setAudio(Object.fromEntries(Object.entries(saved.current).map(([id, volume]) => [id, { ...START, volume }])));
    } catch { /* none */ }
    const knocks = knock.current;
    return () => knocks.forEach(clearInterval);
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

  const flipTheater = useCallback(() => {
    setTheater((t) => {
      try { localStorage.setItem(THEATER_KEY, t ? '0' : '1'); } catch { /* private window */ }
      return !t;
    });
  }, []);

  // The page hides the sections the rail shows while theater mode is on (and there's something to watch)
  const theaterOn = theater && shown.length > 0;
  useEffect(() => {
    const root = document.documentElement;
    if (theaterOn) root.setAttribute('data-theater', ''); else root.removeAttribute('data-theater');
    return () => root.removeAttribute('data-theater');
  }, [theaterOn]);

  const toggle = useCallback((id: string) => {
    setOff((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      try { localStorage.setItem(OFF_KEY, JSON.stringify(next)); } catch { /* private window */ }
      return next;
    });
  }, []);

  // ---- Sound ----

  const send = useCallback((id: string, change: Partial<Audio>) => {
    const win = frames.current.get(id)?.contentWindow;
    const s = streamsNow.current.find((x) => x.id === id);
    if (!win || !s) return;
    for (const m of audioCommands(s.source.platform, change)) win.postMessage(m, PLAYER_ORIGIN[s.source.platform]);
    quiet.current.set(id, Date.now() + QUIET_MS);
    if (change.muted === false) askedAt.current.set(id, Date.now());
  }, []);

  const change = useCallback((id: string, c: Partial<Audio>) => {
    const next = { ...c };
    setBlocked((b) => (b.includes(id) ? b.filter((x) => x !== id) : b));
    wanted.current.set(id, { ...wanted.current.get(id), ...next });
    setAudio((a) => ({ ...a, [id]: { ...START, ...a[id], ...next } }));
    send(id, next);
    if (next.volume !== undefined && next.volume > 0) {
      saved.current = { ...saved.current, [id]: next.volume };
      try { localStorage.setItem(VOLUME_KEY, JSON.stringify(saved.current)); } catch { /* private window */ }
    }
  }, [send]);

  const only = useCallback((id: string) => {
    for (const s of streamsNow.current) change(s.id, { muted: s.id !== id });
  }, [change]);
  const muteAll = useCallback(() => { for (const s of streamsNow.current) change(s.id, { muted: true }); }, [change]);

  // What the players say about their own sound
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      for (const [id, el] of frames.current) {
        if (el.contentWindow !== e.source) continue;
        const s = streamsNow.current.find((x) => x.id === id);
        if (!s || e.origin !== PLAYER_ORIGIN[s.source.platform]) return;
        const got = readAudio(s.source.platform, e.data);
        if (!got) return;
        const now = Date.now();
        const sound: Partial<Audio> = {};
        if (got.muted !== undefined) sound.muted = got.muted;
        if (got.volume !== undefined) sound.volume = got.volume;
        // Playing, buffering, an ad, offline...: when that changes, the player may mute by itself
        if (got.playback !== undefined && playing.current.get(id) !== got.playback) {
          if (playing.current.has(id)) moved.current.set(id, now);
          playing.current.set(id, got.playback);
        }
        // Several streams at once can stall and fall behind live: bring them back
        if (got.isLive !== undefined) isLive.current.set(id, got.isLive);
        if (got.live && isLive.current.get(id)) {
          const t = liveTrack.current.get(id) ?? {};
          liveTrack.current.set(id, t);
          if (shouldJumpToLive(t, got.live, playing.current.get(id) === '1', now)) el.contentWindow?.postMessage(youtubeToLive(got.live.edge), PLAYER_ORIGIN.youtube);
        }
        if (!heard.current.has(id)) {
          // A player that just (re)loaded: put back what the viewer chose
          heard.current.add(id);
          clearInterval(knock.current.get(id));
          const want = { ...(saved.current[id] !== undefined ? { volume: saved.current[id] } : {}), ...wanted.current.get(id) };
          setAudio((a) => ({ ...a, [id]: { ...START, ...a[id], ...sound, ...want } }));
          if (Object.keys(want).length) send(id, want);
          return;
        }
        if (sound.muted === undefined && sound.volume === undefined) return;
        if ((quiet.current.get(id) ?? 0) > now) return;

        const want = wanted.current.get(id);
        if (sound.muted === true && want?.muted === false) {
          // We asked for sound and the player said no (iPhones), or it muted by itself, or the viewer did
          const who = afterMute({ now, askedAt: askedAt.current.get(id), changedAt: moved.current.get(id), backAt: backAt.current, retriedAt: retried.current.get(id), apple: isApple() });
          if (who === 'retry') {
            retried.current.set(id, now);
            send(id, { muted: false });
            return;
          }
          if (who === 'blocked') setBlocked((b) => (b.includes(id) ? b : [...b, id]));
          else wanted.current.set(id, { ...want, muted: true });
        }
        if (sound.muted === false) {
          // Sound on, whether from the bar or the player's own button: that's what the viewer wants
          if (want?.muted !== false) wanted.current.set(id, { ...want, muted: false });
          setBlocked((b) => (b.includes(id) ? b.filter((x) => x !== id) : b));
        }
        setAudio((a) => {
          const cur = { ...START, ...a[id] };
          const next = { ...cur, ...sound };
          return next.muted === cur.muted && Math.abs(next.volume - cur.volume) < 0.01 && a[id] ? a : { ...a, [id]: next };
        });
        return;
      }
    };
    // Phones often mute players while the page is in the background
    const onShow = () => { if (document.visibilityState === 'visible') backAt.current = Date.now(); };
    window.addEventListener('message', onMessage);
    document.addEventListener('visibilitychange', onShow);
    return () => { window.removeEventListener('message', onMessage); document.removeEventListener('visibilitychange', onShow); };
  }, [send]);

  const loaded = useCallback((s: Stream) => {
    heard.current.delete(s.id);
    clearInterval(knock.current.get(s.id));
    if (s.source.platform !== 'youtube') return;
    // YouTube only reports after the page says it's listening, so keep saying it until it does
    let tries = 0;
    const say = () => {
      const win = frames.current.get(s.id)?.contentWindow;
      if (heard.current.has(s.id) || !win || ++tries > 20) { clearInterval(knock.current.get(s.id)); return; }
      win.postMessage(youtubeListening(s.id), PLAYER_ORIGIN.youtube);
    };
    say();
    knock.current.set(s.id, setInterval(say, 750));
  }, []);

  // ---- Filling the screen ----

  const enter = useCallback((id: string | null = null) => {
    if (id) setFocus(id);
    setMode('button');
    // Real full screen where the browser allows it (not iPhones, which still get the page-sized view)
    const el = stage.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const ask = el?.requestFullscreen ?? el?.webkitRequestFullscreen;
    try {
      const p = ask?.call(el);
      Promise.resolve(p).then(() => {
        realFull.current = !!document.fullscreenElement;
        // Phones turn sideways by themselves (Android; iPhones need the viewer to turn them)
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (realFull.current && window.matchMedia('(pointer: coarse)').matches) o?.lock?.('landscape').catch(() => {});
      }).catch(() => {});
    } catch { /* stays page-sized */ }
  }, []);

  const leave = useCallback(() => {
    setMode(false);
    setSoundOpen(false);
    setPanel(null);
    realFull.current = false;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    try { screen.orientation?.unlock?.(); } catch { /* not supported */ }
  }, []);

  useEffect(() => {
    const onFull = () => {
      if (!document.fullscreenElement && realFull.current) { realFull.current = false; setMode(false); setSoundOpen(false); }
    };
    document.addEventListener('fullscreenchange', onFull);
    return () => document.removeEventListener('fullscreenchange', onFull);
  }, []);

  // Turning a phone sideways while the streams are on screen fills the screen with them;
  // turning it back puts the page back
  useEffect(() => {
    const mq = window.matchMedia(PHONE_SIDEWAYS);
    let was = false;
    const onTurn = () => {
      // Rotating sends several of these; act only when sideways actually changes
      if (mq.matches === was) return;
      was = mq.matches;
      if (mq.matches) {
        const r = section.current?.getBoundingClientRect();
        if (r && r.bottom > 0 && r.top < window.innerHeight && shownCount.current > 0) setMode((m) => m || 'sideways');
      } else {
        setMode((m) => (m === 'sideways' ? false : m));
        setSoundOpen(false);
      }
    };
    onTurn();
    // Older iPhones only have addListener; rotate and resize are there as a fallback
    if (mq.addEventListener) mq.addEventListener('change', onTurn); else mq.addListener(onTurn);
    window.addEventListener('orientationchange', onTurn);
    window.addEventListener('resize', onTurn);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onTurn); else mq.removeListener(onTurn);
      window.removeEventListener('orientationchange', onTurn);
      window.removeEventListener('resize', onTurn);
    };
  }, []);

  // While filling the screen: no page scrolling behind it, Escape goes back
  useEffect(() => {
    if (!mode) return;
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = 'hidden';
    // Escape always leaves. Browsers that really fill the screen leave by themselves
    // on Escape, but some (OBS's browser) say they're full screen and don't.
    // An open panel (bracket, stats, prizes) closes first
    const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; if (panelOpen.current) setPanel(null); else leave(); };
    // A click in a player gives that player the keyboard, and then Escape never
    // reaches this page: take the keyboard back. Not from the chat, which is typed in.
    let t: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const el = document.activeElement;
        if (el instanceof HTMLIFrameElement && [...frames.current.values()].includes(el)) stage.current?.focus({ preventScroll: true });
      }, 0);
    };
    stage.current?.focus({ preventScroll: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      clearTimeout(t);
      root.style.overflow = was;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [mode, leave]);

  const big = shown.find((s) => s.id === focus) ?? null;
  const rest = big ? shown.filter((s) => s.id !== big.id) : shown;
  const chatting = shown.find((s) => s.id === chat) ?? null;
  const chatSrc = chatting && host ? chatUrl(chatting.source, host) : null;
  const filling = !!mode;
  // Filling the screen with a main stream: it big, the others small beside or under it
  const withMain = filling && !!big && rest.length > 0;
  // Theater mode (not while filling the screen): the main stream is the chosen one, or the first
  const theaterView = theaterOn && !filling;
  const main = theaterView ? big ?? shown[0] ?? null : big;
  const others = theaterView ? shown.length - 1 : 0;

  // The biggest tiles that fit the screen
  useEffect(() => {
    const el = area.current;
    if (!filling || !el) return;
    const measure = () => {
      // What's under the streams takes its share of the height. The open panel's part
      // is worked out apart from the cards', so where they go doesn't depend on where they are.
      const full = liveBar.current?.offsetHeight ? liveBar.current.offsetHeight + GAP : 0;
      let base = full;
      if (!belowNow.current && barRow.current) {
        base = panel ? full - barRow.current.offsetHeight - GAP : 0;
        barTall.current = full - base;
      }
      if (belowNow.current && belowRow.current) belowTall.current = belowRow.current.offsetHeight + GAP;
      const w = el.clientWidth, h = el.clientHeight;
      const extras = live.length > 0 || panels.length > 0;
      let below = false;
      if (withMain && extras && fitMain(rest.length, w, h - base, GAP, BAR).beside) {
        const f = fitMain(rest.length, w, h - base - belowTall.current, GAP, BAR);
        if (f.beside) { below = true; setMainFit(f); }
      }
      if (!below) {
        const under = base + (extras ? barTall.current : 0);
        if (withMain) setMainFit(fitMain(rest.length, w, h - under, GAP, BAR));
        else setFit(fitTiles(shown.length, w, h - under, GAP, BAR));
      }
      belowNow.current = below;
      setCardsBelow(below);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // The bar under the streams grows when a panel opens
    if (liveBar.current) ro.observe(liveBar.current);
    // and the cards under the main stream when one opens to its maps
    if (belowRow.current) ro.observe(belowRow.current);
    return () => ro.disconnect();
  }, [filling, withMain, rest.length, shown.length, chatSrc, live.length, panel, panels.length, cardsBelow]);

  if (!streams.length) {
    return (
      <div className="flex w-full flex-col items-center justify-center rounded-card border border-line bg-panel px-5 py-14 text-center sm:py-20">
        <p className="text-xl font-semibold tracking-[-0.02em]">No streams on right now</p>
        <p className="mt-2 max-w-[44ch] text-[15px] leading-6 text-muted">They show up here as soon as they go live. Check the schedule for what&apos;s next.</p>
      </div>
    );
  }

  // One flat list in every layout, so a player never reloads when the layout changes
  const tiles = shown.map((s) => {
    const isBig = big?.id === s.id;
    const isMain = main?.id === s.id;
    const a = audio[s.id] ?? START;
    let cls = '';
    if (withMain) cls = isBig ? `order-first self-start ${mainFit?.beside === false ? '[grid-column:1/-1]' : '[grid-row:1/-1]'}` : mainFit?.beside === false ? '' : '[grid-column:2]';
    else if (theaterView) cls = isMain ? `order-first ${others ? 'col-span-2 lg:col-span-4' : ''}` : 'self-start';
    else if (big) cls = isBig ? 'order-first col-span-2 sm:col-span-3 xl:col-span-1 xl:[grid-row:span_var(--rows)]' : 'self-start';
    return (
      <Tile key={s.id} s={s} host={host} origin={origin} big={isBig} chatting={chat === s.id} filling={filling} sound={!a.muted && a.volume > 0} className={cls} fixed={theaterView && isMain}
        // Making a stream the main one turns its sound on (and the others' off), from the tap itself
        onFocus={() => { if (isBig) setFocus(null); else { setFocus(s.id); only(s.id); } }}
        onChat={chatUrl(s.source, 'x') ? () => setChat(chat === s.id ? null : s.id) : null}
        onExpand={() => enter(s.id)}
        frame={(el) => { if (el) frames.current.set(s.id, el); else frames.current.delete(s.id); }}
        onLoad={() => loaded(s)} />
    );
  });

  const gridClass = filling
    ? 'grid shrink-0 content-center justify-center gap-2'
    : theaterView
      ? `grid gap-2 ${others ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1'}`
    : big
      ? 'grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_260px]'
      : `grid gap-2 ${COLS[columnsFor(rest.length)]}`;
  // With a main stream beside the others: one row per small tile, and a last row
  // for whatever height the main one has past them, so the column starts at its top
  const mainStyle = (f: MainFit): React.CSSProperties => {
    if (!f.beside) return { gridTemplateColumns: `repeat(${f.cols}, ${f.side}px)` };
    const extra = spareBeside(f, rest.length);
    return {
      gridTemplateColumns: `${f.main}px ${f.side}px`,
      gridTemplateRows: `repeat(${rest.length}, ${tall(f.side)}px)${extra > 0 ? ` ${extra}px` : ''}`,
    };
  };
  const gridStyle = (filling
    ? withMain && mainFit ? mainStyle(mainFit) : { gridTemplateColumns: `repeat(${fit.cols}, ${fit.width}px)` }
    : big && !theaterView ? { '--rows': Math.max(1, rest.length) } : undefined) as React.CSSProperties | undefined;

  // Bracket, Stats and Prizes: open over the bottom of the screen without leaving
  const panelToggles = panels.length > 0 && (
    <div role="group" aria-label="Tournament" className={`shrink-0 gap-1 rounded-lg p-1 ring-1 ring-white/10 bg-black/55 ${cardsBelow ? 'flex w-40 flex-col' : 'flex'}`}>
      {panels.map((p) => {
        const Icon = PANEL_ICON[p.key];
        const on = panel === p.key;
        return (
          <button key={p.key} type="button" onClick={() => setPanel(on ? null : p.key)} aria-pressed={on}
            className={`flex h-10 items-center gap-2 rounded-md px-3 ${cardsBelow ? '' : 'justify-center'} text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${on ? 'bg-white text-black' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
            <Icon className="h-4 w-4" /> {p.label}
          </button>
        );
      })}
    </div>
  );
  const railBtn = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
  const soundProps = { streams: shown, audio, blocked, onChange: change, onOnly: only, onMuteAll: muteAll, onDismiss: () => setBlocked([]) };

  return (
    <section ref={section} aria-label="Streams" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {streams.length > 1 && (
          <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto" role="group" aria-label="Streams to show">
            {streams.map((s) => {
              const on = !off.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => toggle(s.id)} aria-pressed={on}
                  className={`flex shrink-0 items-center gap-2 min-h-[40px] rounded-full border pl-3 pr-3.5 text-sm font-medium transition-colors ${on ? 'border-line2 bg-panel2 text-ink' : 'border-line text-dim hover:text-muted'}`}>
                  <span className={`h-2 w-2 rounded-full ${on ? dot(s) : 'bg-line2'}`} />
                  {s.title}
                </button>
              );
            })}
          </div>
        )}
        <div className="ml-auto flex gap-1.5">
          {big && !theaterView && <button type="button" onClick={() => setFocus(null)} className="flex h-10 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium text-muted hover:border-line2 hover:text-ink"><LayoutGrid className="h-4 w-4" /> Grid</button>}
          {shown.length > 0 && (
            <button type="button" onClick={flipTheater} aria-pressed={theater} title={theater ? 'Leave theater mode' : 'Theater mode'}
              className={`hidden h-10 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium transition-colors lg:flex ${theater ? 'border-line2 bg-panel2 text-ink' : 'border-line text-muted hover:border-line2 hover:text-ink'}`}>
              <MonitorPlay className="h-4 w-4" /> Theater
            </button>
          )}
          {shown.length > 0 && (
            <button type="button" onClick={() => enter()} className="flex h-10 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium text-muted hover:border-line2 hover:text-ink">
              <Expand className="h-4 w-4" /> Full screen
            </button>
          )}
        </div>
      </div>

      <div ref={stage} tabIndex={filling ? -1 : undefined} className={filling ? 'fixed inset-0 z-[100] !m-0 flex flex-col bg-black text-white outline-none landscape:flex-row' : ''}>
        {/* Inside the stage, so it's there in real full screen too (only the stage shows then) */}
        {filling && art && <div className="wp-stage-backdrop" aria-hidden><div style={{ backgroundImage: `url("${sized(art, 320).replace(/"/g, '%22')}")` }} /></div>}
        {filling ? (
          <div className="flex shrink-0 items-center gap-1 p-1.5 landscape:flex-col">
            <button type="button" onClick={leave} className={railBtn} aria-label="Leave full screen" title="Leave full screen"><Minimize2 className="h-5 w-5" /></button>
            <button type="button" onClick={() => setSoundOpen((o) => !o)} aria-expanded={soundOpen} aria-label="Sound" title="Sound"
              className={`${railBtn} relative ${soundOpen ? '!bg-accent !text-accent-ink' : ''}`}>
              {shown.some((s) => !(audio[s.id] ?? START).muted) ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
              {blocked.length > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400" />}
            </button>
            {big && <button type="button" onClick={() => setFocus(null)} className={railBtn} aria-label="Back to the grid" title="Back to the grid"><LayoutGrid className="h-5 w-5" /></button>}
            {touch && <span className="px-2 text-[13px] text-white/60 landscape:hidden">Turn your phone sideways for a bigger picture</span>}
          </div>
        ) : null}

        <div className={`flex min-h-0 min-w-0 flex-1 gap-2 ${filling ? 'flex-col p-1.5 sm:flex-row landscape:pl-0' : `flex-col ${chatSrc || (theaterView && side) ? 'lg:flex-row' : ''} ${theaterView ? 'lg:gap-4' : ''}`}`}>
          {/* Filling the screen: the streams and the live matches under them, centred together */}
          <div ref={area} className={`min-h-0 min-w-0 flex-1 ${filling ? 'flex flex-col gap-2' : ''}`}>
            {!shown.length ? (
              <p className="rounded-card bg-panel px-4 py-14 text-center text-[15px] text-muted">You&apos;ve switched every stream off. Tap one above to bring it back.</p>
            ) : (
              <div className={gridClass} style={gridStyle}>{tiles}</div>
            )}
            {/* Under the main stream, in the room beside the small ones' column: the live
                matches side by side, then the bracket, stats and prizes */}
            {withMain && cardsBelow && mainFit?.beside && (
              <div ref={belowRow} className="mx-auto shrink-0 [@media(max-height:560px)]:hidden" style={{ width: mainFit.main + GAP + mainFit.side }}>
                <div className="flex flex-wrap items-start gap-2" style={{ width: mainFit.main }}>
                  <LiveNow matches={live} maps={liveMaps} stacked />
                  {panelToggles}
                </div>
              </div>
            )}
            {theaterView && shown.length > 0 && <div className="mt-3"><Sound {...soundProps} floating={false} /></div>}
            {/* Under the streams: the live matches, and the bracket, stats and prizes to open without leaving */}
            {filling && (cardsBelow ? !!panel : live.length > 0 || panels.length > 0) && (
              <div ref={liveBar} className="flex shrink-0 flex-col gap-2 [@media(max-height:560px)]:hidden">
                {!cardsBelow && <div ref={barRow} className="no-scrollbar flex items-center gap-2 overflow-x-auto [&>*:first-child]:ml-auto [&>*:last-child]:mr-auto">
                  <LiveNow matches={live} maps={liveMaps} />
                  {panelToggles}
                </div>}
                {panel && (
                  // Links in it would leave the page and stop the streams, so they don't go anywhere here
                  <div role="region" aria-label={panels.find((p) => p.key === panel)?.label}
                    className="flex h-[min(44vh,520px)] flex-col overflow-hidden rounded-lg border border-white/10 bg-black/60 text-ink backdrop-blur-md">
                    <div className="flex shrink-0 items-center gap-2 py-1.5 pl-4 pr-1.5">
                      <p className="flex-1 text-sm font-semibold">{panels.find((p) => p.key === panel)?.label}</p>
                      <button type="button" onClick={() => setPanel(null)} aria-label="Close" className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-auto px-4 pb-4 [&_a]:pointer-events-none">{panels.find((p) => p.key === panel)?.node}</div>
                  </div>
                )}
              </div>
            )}
          </div>
          {chatSrc && chatting && (
            <aside className={`flex shrink-0 flex-col overflow-hidden rounded-card border border-line bg-panel text-ink ${filling ? 'h-[45%] w-full sm:h-auto sm:w-[300px]' : 'h-[420px] w-full lg:h-auto lg:min-h-[420px] lg:w-[340px]'}`}>
              <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                <Badge s={chatting} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{chatting.title} chat</span>
                <button type="button" onClick={() => setChat(null)} aria-label="Close the chat" className="rounded-md p-1.5 text-muted hover:bg-panel2 hover:text-ink"><X className="h-4 w-4" /></button>
              </div>
              <iframe src={chatSrc} title={`${chatting.title} chat`} className="min-h-0 w-full flex-1 bg-white" />
            </aside>
          )}
          {/* Theater mode: the rail beside the streams, where the chat goes when it's open */}
          {theaterView && side && !chatSrc && <aside aria-label="Matches" className="hidden w-[340px] shrink-0 self-start lg:block">{side}</aside>}
        </div>

        {filling && soundOpen ? <Sound {...soundProps} floating onClose={() => setSoundOpen(false)} /> : null}
      </div>

      {!filling && !theaterView && shown.length > 0 && <Sound {...soundProps} floating={false} />}
    </section>
  );
}
