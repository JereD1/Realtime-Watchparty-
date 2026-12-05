'use client';
// A tournament's prizes: the places, what each team there gets, and (as the
// tournament goes on) the teams who finished there. Saved in this site's
// database and shown on the tournament's Prizes tab.
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Trash2, TriangleAlert, X } from 'lucide-react';
import AdminHeader, { AdminBar } from '@/components/AdminHeader';
import { Logo } from '@/components/bits';
import { CURRENCIES, STANDARD_16, checkPrizes, money, placeLabel, spots, total, type Prizes } from '@/lib/prize-rules';

type TeamOption = { id: string; name: string; logo_url: string | null; in: boolean; group: string | null };
type Row = { id: string; from: string; to: string; amount: string; teams: string[] };
type Note = { ok: boolean; text: string } | null;

const input = 'h-10 w-full rounded-lg border border-line2 bg-page/70 px-3 text-base text-ink placeholder:text-dim focus:border-accent focus:outline-none sm:text-sm';
const label = 'mb-1 block text-[12px] font-medium text-muted';

const toRows = (p: Prizes | null): Row[] => (p?.rows ?? []).map((r) => ({ id: r.id, from: String(r.from), to: String(r.to), amount: r.amount.toLocaleString('en-US'), teams: [...r.teams] }));
const amountOf = (s: string) => Number(s.replace(/[,\s]/g, ''));
const newId = () => crypto.randomUUID();

export default function PrizesAdmin({ tournaments, tournamentId, teams, initial, storage }: {
  tournaments: { id: string; name: string }[];
  tournamentId: string;
  teams: TeamOption[];
  initial: Prizes | null;
  storage: string;
}) {
  const router = useRouter();
  const [currency, setCurrency] = useState(initial?.currency ?? 'USD');
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  const [saved, setSaved] = useState(() => JSON.stringify({ c: initial?.currency ?? 'USD', r: toRows(initial) }));
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);

  const byId = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const inIt = teams.filter((t) => t.in).sort((a, b) => a.name.localeCompare(b.name));
  const others = teams.filter((t) => !t.in).sort((a, b) => a.name.localeCompare(b.name));
  const taken = new Set(rows.flatMap((r) => r.teams));

  const dirty = JSON.stringify({ c: currency, r: rows }) !== saved;
  const asSent = { currency, rows: rows.map((r) => ({ id: r.id, from: Number(r.from), to: Number(r.to || r.from), amount: r.amount.trim() === '' ? NaN : amountOf(r.amount), teams: r.teams })) };
  const check = checkPrizes(asSent, newId);
  const sum = check.ok ? total(check.prizes.rows) : null;

  const change = (id: string, c: Partial<Row>) => { setNote(null); setRows((list) => list.map((r) => (r.id === id ? { ...r, ...c } : r))); };
  const addRow = () => {
    const last = rows.reduce((n, r) => Math.max(n, Number(r.to || r.from) || 0), 0);
    setRows([...rows, { id: newId(), from: String(last + 1), to: String(last + 1), amount: '', teams: [] }]);
  };
  const standard = () => setRows(STANDARD_16.map(([from, to]) => ({ id: newId(), from: String(from), to: String(to), amount: '', teams: [] })));

  const save = async () => {
    if (!check.ok) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch('/api/admin/prizes', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tournament_id: tournamentId, ...asSent }) });
      const data = await res.json().catch(() => null);
      if (res.status === 401) { window.location.href = '/admin/login'; return; }
      if (!res.ok) setNote({ ok: false, text: data?.message ?? 'Could not save. Try again.' });
      else {
        const next = toRows(data.prizes);
        setRows(next);
        setSaved(JSON.stringify({ c: currency, r: next }));
        setNote({ ok: true, text: data.prizes ? 'Saved. The tournament page shows it now.' : 'Prizes taken off the tournament page.' });
      }
    } catch {
      setNote({ ok: false, text: 'Couldn’t reach the site. Check your connection.' });
    }
    setBusy(false);
  };

  // Leaving with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const pick = (id: string) => {
    if (dirty && !window.confirm('You have prize changes that aren’t saved. Switch tournament anyway?')) return;
    router.push(`/admin/prizes?t=${id}`);
  };

  const option = (t: TeamOption) => <option key={t.id} value={t.id} disabled={taken.has(t.id)}>{t.name}{t.group ? ` · ${t.group}` : ''}{taken.has(t.id) ? ' (has a place)' : ''}</option>;

  return (
    <>
    <AdminBar current="/admin/prizes" />
    <main className="mx-auto max-w-4xl px-4 pb-32 pt-8 sm:px-6 sm:pt-12">
      <AdminHeader title="Prizes" text="What each place wins, and who finished there." />

      {storage === 'missing' && <p className="mt-5 flex gap-2 rounded-lg border border-live/40 bg-live/10 px-3 py-2.5 text-sm"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-live" /> No database is set up, so nothing can be saved. On Vercel, open this project’s Storage tab and add Upstash for Redis.</p>}
      {storage === 'file' && <p className="mt-5 rounded-lg border border-line bg-panel px-3 py-2.5 text-[13px] text-muted">Running on this computer without the database, so prizes are saved in <code className="font-mono">.data/prizes.json</code>.</p>}

      {!tournaments.length ? (
        <p className="mt-6 rounded-card border border-dashed border-line2 px-4 py-12 text-center text-sm text-muted">No Watch Party tournaments yet. Make one in Realtime’s admin under Watch Party.</p>
      ) : (
        <>
          <div className="mt-6 grid gap-3 rounded-card border border-line bg-panel p-4 sm:grid-cols-[minmax(0,1fr)_160px]">
            <label className="min-w-0">
              <span className={label}>Tournament</span>
              <select className={input} value={tournamentId} onChange={(e) => pick(e.target.value)}>
                {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label>
              <span className={label}>Currency</span>
              <select className={input} value={currency} onChange={(e) => { setNote(null); setCurrency(e.target.value); }}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>

          {!rows.length ? (
            <div className="mt-6 rounded-card border border-dashed border-line2 px-4 py-10 text-center">
              <p className="text-sm font-medium">No prizes for this tournament yet</p>
              <p className="mt-1 text-sm text-muted">Start with the usual 16-team places (1st, 2nd, 3rd, 4th, 5th–6th, 7th–8th, 9th–12th, 13th–16th), or add them one at a time.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={standard} className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:brightness-110">Use the 16-team places</button>
                <button type="button" onClick={addRow} className="flex h-10 items-center gap-1.5 rounded-lg border border-line2 px-4 text-sm font-medium hover:bg-panel2"><Plus className="h-4 w-4" /> Add a place</button>
              </div>
            </div>
          ) : (
            <>
              <ul className="mt-6 space-y-2">
                {rows.map((r, i) => {
                  const from = Number(r.from), to = Number(r.to || r.from);
                  const room = Number.isInteger(from) && Number.isInteger(to) && to >= from ? spots({ from, to }) : 0;
                  const full = r.teams.length >= room;
                  return (
                    <li key={r.id} className="rounded-card border border-line bg-panel p-3 sm:p-4">
                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[90px_90px_minmax(0,1fr)_auto] sm:items-end">
                        <label><span className={label}>From place</span><input className={`${input} font-mono`} inputMode="numeric" value={r.from} onChange={(e) => change(r.id, { from: e.target.value.replace(/\D/g, '').slice(0, 3), to: r.to === r.from ? e.target.value.replace(/\D/g, '').slice(0, 3) : r.to })} aria-label={`Row ${i + 1}: first place`} /></label>
                        <label><span className={label}>To place</span><input className={`${input} font-mono`} inputMode="numeric" value={r.to} onChange={(e) => change(r.id, { to: e.target.value.replace(/\D/g, '').slice(0, 3) })} aria-label={`Row ${i + 1}: last place`} /></label>
                        <button type="button" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} className="flex h-10 w-10 items-center justify-center self-end rounded-lg text-muted hover:bg-panel2 hover:text-live sm:order-last" aria-label={`Remove ${room ? placeLabel({ from, to }) : `row ${i + 1}`}`}><Trash2 className="h-4 w-4" /></button>
                        <label className="col-span-3 sm:col-span-1"><span className={label}>Prize per team ({currency})</span><input className={`${input} font-mono`} inputMode="decimal" placeholder="0" value={r.amount} onChange={(e) => change(r.id, { amount: e.target.value.replace(/[^\d.,]/g, '').slice(0, 14) })} aria-label={`Row ${i + 1}: prize per team`} /></label>
                      </div>
                      <p className="mt-2 text-[13px] font-semibold">
                        {room ? placeLabel({ from, to }) : 'Check the places'}
                        {room > 0 && Number.isFinite(amountOf(r.amount)) && r.amount !== '' && <span className="font-normal text-muted"> · {money(amountOf(r.amount), currency)}{room > 1 ? ` each, ${money(amountOf(r.amount) * room, currency)} in all` : ''}</span>}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {r.teams.map((id) => {
                          const t = byId.get(id);
                          return (
                            <span key={id} className="flex h-9 items-center gap-2 rounded-lg bg-panel2 pl-2 pr-1 text-sm ring-1 ring-inset ring-line2">
                              <Logo team={t ?? { name: '?' }} size={20} />
                              <span className="max-w-[160px] truncate font-medium">{t?.name ?? 'Team not found'}</span>
                              <button type="button" onClick={() => change(r.id, { teams: r.teams.filter((x) => x !== id) })} className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-panel hover:text-ink" aria-label={`Take ${t?.name ?? 'this team'} off ${placeLabel({ from, to })}`}><X className="h-3.5 w-3.5" /></button>
                            </span>
                          );
                        })}
                        {room > 0 && !full && (
                          <select className={`${input} h-9 w-auto min-w-[180px] max-w-full text-muted`} value="" onChange={(e) => e.target.value && change(r.id, { teams: [...r.teams, e.target.value] })} aria-label={`Add a team to ${placeLabel({ from, to })}`}>
                            <option value="">{r.teams.length ? `+ Add a team (${room - r.teams.length} left)` : '+ Add the team who finished here'}</option>
                            {inIt.length > 0 && <optgroup label="In this tournament">{inIt.map(option)}</optgroup>}
                            {others.length > 0 && <optgroup label={inIt.length ? 'Other teams' : 'Teams'}>{others.map(option)}</optgroup>}
                          </select>
                        )}
                        {!r.teams.length && full && room > 0 && <span className="text-[13px] text-dim">No room</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={addRow} disabled={rows.length >= 32} className="mt-3 flex h-10 items-center gap-1.5 rounded-lg border border-dashed border-line2 px-4 text-sm font-medium text-muted hover:border-accent hover:text-ink disabled:opacity-40"><Plus className="h-4 w-4" /> Add a place</button>
            </>
          )}
        </>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-page/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <p role={(note && !note.ok) || (!check.ok && dirty) ? 'alert' : 'status'} className={`text-[13px] ${note ? (note.ok ? 'text-win' : 'text-live') : !check.ok && dirty ? 'text-live' : 'text-muted'}`}>
              {note?.text ?? (!check.ok && dirty ? check.message : dirty ? 'You have changes that aren’t saved.' : 'Everything is saved.')}
            </p>
            {sum !== null && rows.length > 0 && <p className="text-[12px] text-dim">Total <span className="font-mono text-muted">{money(sum, currency)}</span></p>}
          </div>
          <button type="button" onClick={() => void save()} disabled={!dirty || busy || !check.ok || !tournamentId} className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-ink hover:brightness-110 disabled:opacity-40">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </button>
        </div>
      </div>
    </main>
    </>
  );
}
