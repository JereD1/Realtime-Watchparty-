'use client';
// The teams in a tournament as cards; "Show rosters" opens every card's
// players, and each card's arrow opens just that one.
import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Logo } from './bits';
import { Switch } from './Upcoming';
import { sized } from '@/lib/image-url';

export type TeamCard = {
  id: string; name: string; logo_url?: string | null;
  tag: string | null;
  /** A prize place: shown brighter */
  placed?: boolean;
  players: { id: string; name: string; photo?: string | null }[];
};

const SAVED = 'wp-rosters';

export default function TeamsGrid({ teams }: { teams: TeamCard[] }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  useEffect(() => {
    try { setAll(localStorage.getItem(SAVED) === '1'); } catch { /* private mode */ }
  }, []);
  const toggleAll = (v: boolean) => {
    setAll(v);
    setOpen(new Set());
    try { localStorage.setItem(SAVED, v ? '1' : '0'); } catch { /* private mode */ }
  };
  const flip = (id: string) => setOpen((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] text-muted">{teams.length} team{teams.length === 1 ? '' : 's'}</p>
        <Switch on={all} onChange={toggleAll} label="Show rosters" />
      </div>
      <ul className="grid grid-cols-1 items-start gap-2.5 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
        {teams.map((t) => {
          // With "Show rosters" on, a card's arrow closes just that one
          const shown = all ? !open.has(t.id) : open.has(t.id);
          return (
            <li key={t.id} className="overflow-hidden rounded-card border border-line bg-panel">
              <button type="button" onClick={() => flip(t.id)} aria-expanded={shown} className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-panel2/60">
                <Logo team={t} size={36} />
                <span className="min-w-0 flex-1 break-words text-[15px] font-semibold leading-tight">{t.name}</span>
                {t.tag && <span className={`shrink-0 rounded px-2 py-0.5 text-[13px] font-medium ring-1 ring-inset ${t.placed ? 'bg-accent/15 text-ink ring-accent/40' : 'bg-panel2 text-muted ring-line2'}`}>{t.tag}</span>}
                <ChevronDown className={`h-4 w-4 shrink-0 text-dim transition-transform ${shown ? 'rotate-180' : ''}`} aria-hidden />
                <span className="sr-only">{shown ? 'Hide' : 'Show'} {t.name}’s roster</span>
              </button>
              {shown && (
                <ul className="border-t border-line px-3 py-2">
                  {t.players.length ? t.players.map((p) => (
                    <li key={p.id} className="flex items-center gap-2.5 py-1.5">
                      {p.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={sized(p.photo, 28)} alt="" width={24} height={24} loading="lazy" className="h-7 w-7 shrink-0 rounded-full bg-panel2 object-cover" />
                      ) : <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-panel2 text-[13px] font-semibold text-muted">{p.name.charAt(0).toUpperCase()}</span>}
                      <span className="min-w-0 break-words text-[15px]">{p.name}</span>
                    </li>
                  )) : <li className="py-1.5 text-sm text-muted">No players listed</li>}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
