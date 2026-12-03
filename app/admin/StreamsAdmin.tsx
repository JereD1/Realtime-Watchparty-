'use client';
// The streams on the site: add a Twitch or YouTube link, name it, put them in
// order, hide one for a while, or take it off. Saved as one list.
import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ExternalLink, Eye, EyeOff, Loader2, LogOut, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { defaultTitle, parseStream, watchUrl, type Stream } from '@/lib/stream-url';

type Row = { id: string; title: string; url: string; hidden: boolean };
type Note = { ok: boolean; text: string } | null;

const input = 'h-10 w-full rounded-lg border border-line2 bg-page px-3 text-base text-ink placeholder:text-dim focus:border-accent focus:outline-none sm:text-sm';
const icon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-panel2 hover:text-ink disabled:opacity-30';

export default function StreamsAdmin() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [saved, setSaved] = useState('');
  const [storage, setStorage] = useState('');
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');

  const take = (streams: Stream[]) => {
    const next = streams.map(({ id, title, url, hidden }) => ({ id, title, url, hidden }));
    setRows(next);
    setSaved(JSON.stringify(next));
  };
  useEffect(() => {
    void (async () => {
      const res = await fetch('/api/admin/streams', { cache: 'no-store' });
      if (res.status === 401) { window.location.href = '/admin/login'; return; }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return setNote({ ok: false, text: data?.message ?? 'Could not load the streams.' });
      take(data.streams);
      setStorage(data.storage);
    })();
  }, []);

  const dirty = rows !== null && JSON.stringify(rows) !== saved;
  const parsed = useMemo(() => (link.trim() ? parseStream(link) : null), [link]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed?.ok || !rows) return;
    setRows([...rows, { id: crypto.randomUUID(), title: title.trim() || defaultTitle(parsed.source), url: link.trim(), hidden: false }]);
    setLink('');
    setTitle('');
  };
  const change = (id: string, c: Partial<Row>) => setRows((list) => list?.map((r) => (r.id === id ? { ...r, ...c } : r)) ?? list);
  const move = (i: number, by: number) => setRows((list) => {
    if (!list || !list[i + by]) return list;
    const copy = [...list];
    [copy[i], copy[i + by]] = [copy[i + by], copy[i]];
    return copy;
  });

  const save = async () => {
    if (!rows) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch('/api/admin/streams', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rows) });
      const data = await res.json().catch(() => null);
      if (res.status === 401) { window.location.href = '/admin/login'; return; }
      if (!res.ok) setNote({ ok: false, text: data?.message ?? 'Could not save. Try again.' });
      else { take(data.streams); setNote({ ok: true, text: 'Saved. The site shows it within a minute.' }); }
    } catch {
      setNote({ ok: false, text: 'Couldn’t reach the site. Check your connection.' });
    }
    setBusy(false);
  };
  const logout = async () => { await fetch('/api/admin/logout', { method: 'POST' }); window.location.href = '/admin/login'; };

  // Leaving with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-6 sm:px-6 sm:pt-10">
      <header className="flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-xs font-black text-white">W</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Streams</h1>
          <p className="text-[13px] text-muted">What plays on the Watch page, in this order.</p>
        </div>
        <a href="/" target="_blank" className="hidden h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted hover:text-ink sm:flex"><ExternalLink className="h-4 w-4" /> View site</a>
        <button type="button" onClick={() => void logout()} className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted hover:text-ink"><LogOut className="h-4 w-4" /> Sign out</button>
      </header>

      {storage === 'missing' && <p className="mt-5 flex gap-2 rounded-lg border border-live/40 bg-live/10 px-3 py-2.5 text-sm"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-live" /> No database is set up, so nothing can be saved. On Vercel, open this project’s Storage tab and add Upstash for Redis.</p>}
      {storage === 'file' && <p className="mt-5 rounded-lg border border-line bg-panel px-3 py-2.5 text-[13px] text-muted">Running on this computer without the database, so the streams are saved in <code className="font-mono">.data/streams.json</code>.</p>}

      <form onSubmit={add} className="mt-6 rounded-card border border-line bg-panel p-4">
        <p className="text-sm font-semibold">Add a stream</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
          <input className={input} value={link} onChange={(e) => setLink(e.target.value)} placeholder="Twitch or YouTube link" aria-label="Twitch or YouTube link" inputMode="url" autoComplete="off" />
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={parsed?.ok ? defaultTitle(parsed.source) : 'Name (optional)'} aria-label="Name shown on the stream" maxLength={80} />
          <button type="submit" disabled={!parsed?.ok || !rows || rows.length >= 16} className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40"><Plus className="h-4 w-4" /> Add</button>
        </div>
        {parsed && (
          <p className={`mt-2 text-[13px] ${parsed.ok ? 'text-win' : 'text-live'}`}>
            {parsed.ok ? <><Check className="mr-1 inline h-3.5 w-3.5" />{parsed.source.platform === 'twitch' ? 'Twitch' : 'YouTube'}: {'channel' in parsed.source ? `channel ${parsed.source.channel}` : `video ${parsed.source.video}`}</> : parsed.message}
          </p>
        )}
      </form>

      <section className="mt-6">
        {!rows ? (
          !note && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : !rows.length ? (
          <p className="rounded-card border border-dashed border-line2 px-4 py-12 text-center text-sm text-muted">No streams yet. Add the first one above.</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r, i) => {
              const p = parseStream(r.url);
              return (
                <li key={r.id} className={`flex flex-col gap-2 rounded-card border border-line bg-panel p-3 sm:flex-row sm:items-center ${r.hidden ? 'opacity-60' : ''}`}>
                  <span className="hidden w-6 shrink-0 text-center font-mono text-sm text-dim sm:block">{i + 1}</span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <input className={`${input} font-medium`} value={r.title} maxLength={80} onChange={(e) => change(r.id, { title: e.target.value })} aria-label={`Name of stream ${i + 1}`} />
                    <p className="flex min-w-0 items-center gap-2 text-[12px] text-dim">
                      {p.ok && <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${p.source.platform === 'twitch' ? 'bg-[#9146ff] text-white' : 'bg-[#ff0033] text-white'}`}>{p.source.platform}</span>}
                      <span className="truncate">{r.url}</span>
                      {p.ok && <a href={watchUrl(p.source)} target="_blank" rel="noopener noreferrer" className="shrink-0 hover:text-ink" aria-label="Open"><ExternalLink className="h-3.5 w-3.5" /></a>}
                      {r.hidden && <span className="shrink-0 text-muted">· hidden</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 justify-end border-t border-line pt-1 sm:border-0 sm:pt-0">
                    <button type="button" className={icon} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${r.title} up`}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" className={icon} onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label={`Move ${r.title} down`}><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" className={icon} onClick={() => change(r.id, { hidden: !r.hidden })} aria-label={r.hidden ? `Show ${r.title}` : `Hide ${r.title}`} title={r.hidden ? 'Show on the site' : 'Hide from the site'}>{r.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                    <button type="button" className={`${icon} hover:!text-live`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))} aria-label={`Remove ${r.title}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-page/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
          <p role={note && !note.ok ? 'alert' : 'status'} className={`min-w-0 flex-1 text-[13px] ${note ? (note.ok ? 'text-win' : 'text-live') : 'text-muted'}`}>
            {note?.text ?? (dirty ? 'You have changes that aren’t saved.' : 'Everything is saved.')}
          </p>
          <button type="button" onClick={() => void save()} disabled={!dirty || busy} className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </button>
        </div>
      </div>
    </main>
  );
}
