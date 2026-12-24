'use client';
// A bracket: rounds as columns, each match a card, and lines from every match
// to the one its winner goes on to. The lines are measured from the drawn
// cards, so they follow the layout at any size.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { Bracket, Match, Slot, Team } from '@/lib/realtime';
import { Logo } from './bits';

type Column = { key: string; label: string; slots: Slot[] };
type Line = { d: string; state: 'idle' | 'done' | 'live' };

function roundName(fromEnd: number, round: number, side: 'upper' | 'lower', double: boolean) {
  if (side === 'lower') return fromEnd === 0 ? 'Lower Final' : `Lower Round ${round}`;
  if (fromEnd === 0) return double ? 'Upper Final' : 'Final';
  if (fromEnd === 1) return double ? 'Upper Semifinals' : 'Semifinals';
  if (fromEnd === 2 && !double) return 'Quarterfinals';
  return double ? `Upper Round ${round}` : `Round ${round}`;
}

export default function BracketView({ bracket, teams, matches }: { bracket: Bracket; teams: Team[]; matches: Match[] }) {
  const teamOf = useMemo(() => new Map(teams.map((t) => [t._id, t])), [teams]);
  const matchOf = useMemo(() => new Map(matches.map((m) => [m._id, m])), [matches]);

  // Rounds of each side, and the grand final when the upper side ends in two one-match rounds
  const layout = useMemo(() => {
    const slots = bracket.slots ?? [];
    const side = (s: Slot) => (s.bracket_type === 'lower' ? 'lower' : 'upper');
    const rounds = (which: 'upper' | 'lower') => {
      const mine = slots.filter((s) => side(s) === which);
      return [...new Set(mine.map((s) => s.round))].sort((a, b) => a - b)
        .map((r) => ({ round: r, slots: mine.filter((s) => s.round === r).sort((a, b) => a.position - b.position) }));
    };
    let upper = rounds('upper');
    const lower = rounds('lower');
    const double = lower.length > 0;
    let final: Column | null = null;
    const last = upper[upper.length - 1], before = upper[upper.length - 2];
    if (double && last?.slots.length === 1 && before?.slots.length === 1) {
      final = { key: `gf-${last.round}`, label: 'Grand Final', slots: last.slots };
      upper = upper.slice(0, -1);
    }
    return {
      upper: upper.map((r, i): Column => ({ key: `u-${r.round}`, label: roundName(upper.length - 1 - i, r.round, 'upper', double), slots: r.slots })),
      lower: lower.map((r, i): Column => ({ key: `l-${r.round}`, label: roundName(lower.length - 1 - i, r.round, 'lower', double), slots: r.slots })),
      final,
    };
  }, [bracket]);

  // Which match each one leads to: half its position in the next round (or the
  // same position when that round is as big); both finals lead to the grand final.
  // Rounds of any other size get no lines rather than wrong ones.
  const links = useMemo(() => {
    const ids = new Set((bracket.slots ?? []).map((s) => s.id));
    const pairs: [string, string][] = [];
    const chain = (cols: Column[]) => {
      for (let i = 0; i < cols.length - 1; i++) {
        const next = cols[i + 1].slots, size = cols[i].slots.length;
        const halves = size > 1 && next.length === Math.ceil(size / 2);
        if (!halves && next.length !== size) continue;
        cols[i].slots.forEach((s, p) => {
          const target = next[halves ? Math.floor(p / 2) : p];
          if (target) pairs.push([s.id, target.id]);
        });
      }
    };
    chain(layout.upper);
    chain(layout.lower);
    if (layout.final) {
      const gf = layout.final.slots[0].id;
      const ub = layout.upper[layout.upper.length - 1]?.slots[0], lb = layout.lower[layout.lower.length - 1]?.slots[0];
      if (ub) pairs.push([ub.id, gf]);
      if (lb) pairs.push([lb.id, gf]);
    }
    // Where Realtime records it, its own link wins
    const own = (bracket.slots ?? []).flatMap((s) => (s.feeds_to && ids.has(s.feeds_to) ? [[s.id, s.feeds_to] as [string, string]] : []));
    if (own.length) return own;
    return pairs;
  }, [layout, bracket]);

  const root = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const [lines, setLines] = useState<Line[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const draw = () => {
      const box = el.getBoundingClientRect();
      const out: Line[] = [];
      for (const [from, to] of links) {
        const a = cards.current.get(from)?.getBoundingClientRect(), b = cards.current.get(to)?.getBoundingClientRect();
        if (!a || !b) continue;
        const x1 = a.right - box.left, y1 = a.top + a.height / 2 - box.top;
        const x2 = b.left - box.left, y2 = b.top + b.height / 2 - box.top;
        if (x2 <= x1) continue;
        const mid = x1 + (x2 - x1) / 2, dir = Math.sign(y2 - y1), r = Math.min(6, Math.abs(y2 - y1) / 2);
        const d = dir === 0
          ? `M${x1},${y1} H${x2}`
          : `M${x1},${y1} H${mid - r} Q${mid},${y1} ${mid},${y1 + dir * r} V${y2 - dir * r} Q${mid},${y2} ${mid + r},${y2} H${x2}`;
        const slot = bracket.slots?.find((s) => s.id === from);
        const m = slot?.match_id ? matchOf.get(slot.match_id) : undefined;
        out.push({ d, state: m?.status === 'live' ? 'live' : m?.winner_team_id || slot?.winner_id ? 'done' : 'idle' });
      }
      setLines(out);
      setSize({ w: el.scrollWidth, h: el.scrollHeight });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [links, bracket, matchOf]);

  const card = (s: Slot) => {
    const m = s.match_id ? matchOf.get(s.match_id) : undefined;
    const played = m && (m.status === 'completed' || m.status === 'live');
    const winner = m?.winner_team_id || s.winner_id;
    // The bracket may list the two teams the other way round from the match,
    // so each score goes with its team, not with its place
    const scoreOf = (team: Match['team1'] | undefined, place: 1 | 2) => {
      if (!m) return undefined;
      if (team?._id && team._id === m.team1?._id) return m.series_score_team1;
      if (team?._id && team._id === m.team2?._id) return m.series_score_team2;
      return place === 1 ? m.series_score_team1 : m.series_score_team2;
    };
    const line = (tid: string | null | undefined, fallback: Match['team1'] | undefined, place: 1 | 2) => {
      const team = (tid ? teamOf.get(tid) : undefined) ?? fallback;
      const score = scoreOf(team, place);
      const won = !!team?._id && winner === team._id;
      return (
        <span className={`flex items-center gap-2 px-3 py-2 ${won ? 'text-ink' : winner ? 'text-muted' : 'text-ink'}`}>
          <Logo team={team} size={20} />
          <span className={`min-w-0 flex-1 truncate text-[15px] ${won ? 'font-semibold' : ''}`}>{team?.name ?? 'TBD'}</span>
          {played && <span className={`font-mono text-[15px] tabular-nums ${won ? 'font-semibold text-accent' : 'text-accent/70'}`}>{score ?? 0}</span>}
        </span>
      );
    };
    const box = (
      <span className={`block overflow-hidden rounded-lg border bg-panel ${m?.status === 'live' ? 'border-live/50' : 'border-line'}`}>
        {line(s.team1_id, m?.team1, 1)}
        <span className="block border-t border-line" />
        {line(s.team2_id, m?.team2, 2)}
      </span>
    );
    const keep = (el: HTMLElement | null) => { if (el) cards.current.set(s.id, el); else cards.current.delete(s.id); };
    return m
      ? <Link key={s.id} ref={keep} href={`/matches/${m._id}`} className="relative z-10 block transition-opacity hover:opacity-90">{box}</Link>
      : <div key={s.id} ref={keep} className="relative z-10">{box}</div>;
  };

  const columns = (cols: Column[]) => cols.map((c) => (
    <div key={c.key} className="flex w-[248px] shrink-0 flex-col">
      <p className="mb-3 truncate text-sm font-medium text-muted">{c.label}</p>
      <div className="flex flex-1 flex-col justify-around gap-4">{c.slots.map(card)}</div>
    </div>
  ));

  const stroke = { idle: 'rgb(var(--line2))', done: 'rgb(var(--accent) / 0.8)', live: 'rgb(var(--live))' };

  return (
    <section>
      {bracket.subtitle && <h2 className="mb-4 text-lg font-semibold">{bracket.subtitle}</h2>}
      <div className="no-scrollbar overflow-x-auto pb-2">
        <div ref={root} className="relative w-max">
          <svg className="pointer-events-none absolute left-0 top-0" width={size.w} height={size.h} aria-hidden>
            {lines.map((l, i) => <path key={i} d={l.d} fill="none" stroke={stroke[l.state]} strokeWidth={l.state === 'idle' ? 1.5 : 2} className={l.state === 'live' ? 'animate-pulse' : undefined} />)}
          </svg>
          <div className="flex items-stretch gap-10">
            <div className="flex flex-col gap-10">
              <div className="flex items-stretch gap-10">{columns(layout.upper)}</div>
              {layout.lower.length > 0 && <div className="flex items-stretch gap-10">{columns(layout.lower)}</div>}
            </div>
            {layout.final && <div className="flex">{columns([layout.final])}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
