// The pictures shown when a link to the site is shared (WhatsApp, Discord, X,
// iMessage...): 1200 by 630, drawn on the server from the live data, in the
// site's colours.
import 'server-only';
import type { Match, Tournament } from '@/lib/realtime';
import { BLUE, W_PATH } from '@/components/Mark';

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = 'image/png';

const C = { page: '#09090c', ink: '#f0f0f5', muted: '#a0a0af', dim: '#6e6e7d', accent: '#f4b522', live: '#ef3636', panel: '#1a1a21' };

/** A Cloudinary picture made to measure (and as PNG, which the renderer can read). Chained steps split with '/'. */
export function cld(url: string | null | undefined, t: string) {
  if (!url) return null;
  return url.includes('/image/upload/') ? url.replace('/image/upload/', `/image/upload/${t}/`) : url;
}

// Geist, the site's face, from Google Fonts (as TTF, which the renderer reads).
// Without it the pictures still draw, in the renderer's own face.
type Font = { name: string; data: ArrayBuffer; weight: 600 | 800; style: 'normal' };
let fonts: Promise<Font[]> | null = null;
async function geist(weight: 600 | 800): Promise<Font> {
  const css = await fetch(`https://fonts.googleapis.com/css2?family=Geist:wght@${weight}`).then((r) => r.text());
  const src = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
  if (!src) throw new Error('No Geist font file');
  return { name: 'Geist', data: await fetch(src).then((r) => r.arrayBuffer()), weight, style: 'normal' };
}
export function ogFonts(): Promise<Font[]> {
  fonts ??= Promise.all([geist(600), geist(800)]).catch(() => { fonts = null; return []; });
  return fonts;
}

const when = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(+d)) return null;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC`;
};

export const dates = (t: Tournament) => {
  const f = (s?: string | null) => (s ? new Date(`${s.slice(0, 10)}T12:00:00Z`) : null);
  const a = f(t.start_date), b = f(t.end_date);
  if (!a || Number.isNaN(+a)) return null;
  const day = (d: Date, month: boolean, year: boolean) => d.toLocaleDateString('en-GB', { day: 'numeric', ...(month ? { month: 'short' } : {}), ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  if (!b || Number.isNaN(+b) || +a === +b) return day(a, true, true);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  return `${day(a, !sameMonth, a.getUTCFullYear() !== b.getUTCFullYear())}–${day(b, true, true)}`;
};
export const prize = (n?: number | null) => (n ? `$${n.toLocaleString('en-US')} prize pool` : null);
export const meta = (m: Match) => [m.round, m.series_type?.toUpperCase().replace('BO', 'Bo')].filter(Boolean).join(', ');


function Pill({ status }: { status: string | null }) {
  if (!status) return null;
  if (status === 'live') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(239,54,54,0.18)', color: '#ff7070', borderRadius: 999, padding: '10px 22px', fontSize: 26, fontWeight: 800, letterSpacing: 2 }}>
        <div style={{ width: 14, height: 14, borderRadius: 999, background: C.live }} /> LIVE
      </div>
    );
  }
  return <div style={{ display: 'flex', background: 'rgba(255,255,255,0.1)', color: C.ink, borderRadius: 999, padding: '10px 22px', fontSize: 24, fontWeight: 600 }}>{status}</div>;
}

/** The frame every picture shares: the site's dark, a yellow glow, the mark, and a status on the right */
export function Frame({ status, children }: { status?: string | null; children: React.ReactNode }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: C.page, color: C.ink, fontFamily: 'Geist' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, display: 'flex', background: 'radial-gradient(70% 85% at 50% -5%, rgba(244,181,34,0.26) 0%, rgba(244,181,34,0.06) 45%, rgba(9,9,12,0) 75%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, display: 'flex', background: 'radial-gradient(60% 60% at 100% 110%, rgba(37,99,235,0.16) 0%, rgba(9,9,12,0) 70%)' }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', padding: '52px 64px 56px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <svg width="56" height="56" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="15" fill={BLUE} />
            <path d={W_PATH} fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>Watch Party</div>
          <div style={{ display: 'flex', marginLeft: 'auto' }}><Pill status={status ?? null} /></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', paddingTop: 20 }}>{children}</div>
      </div>
    </div>
  );
}

function TeamLogo({ team, size }: { team: Match['team1']; size: number }) {
  // Trimmed of the empty edges many logos have, so they all fill the space
  const src = cld(team?.logo_url, `e_trim/c_pad,w_${size * 2},h_${size * 2},f_png`);
  return src
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    ? <img src={src} width={size} height={size} style={{ width: size, height: size, objectFit: 'contain' }} />
    : <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 24, background: C.panel, color: C.muted, fontSize: size / 2.4, fontWeight: 800 }}>{(team?.name ?? '?').charAt(0).toUpperCase()}</div>;
}

const fit = (name: string, big: number) => (name.length > 18 ? big * 0.72 : name.length > 12 ? big * 0.86 : big);

/** A match: the two teams, the series score (or when it starts), and where it's played */
export function MatchCard({ m, tournament, more }: { m: Match; tournament?: string | null; more?: string | null }) {
  const s1 = m.series_score_team1 ?? 0, s2 = m.series_score_team2 ?? 0;
  const played = m.status === 'live' || m.status === 'completed';
  const side = (t: Match['team1'], lost: boolean) => {
    const name = t?.name ?? 'TBD';
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, width: 360 }}>
        <TeamLogo team={t} size={150} />
        <div style={{ display: 'flex', fontSize: fit(name, 44), fontWeight: 800, letterSpacing: -1, color: lost ? C.muted : C.ink, textAlign: 'center', justifyContent: 'center' }}>{name}</div>
      </div>
    );
  };
  const line = [tournament, meta(m)].filter(Boolean).join('  /  ');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
        {side(m.team1, played && s1 < s2)}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 300 }}>
          {played ? (
            <div style={{ display: 'flex', alignItems: 'center', fontSize: 128, fontWeight: 800, color: C.accent, letterSpacing: -4 }}>
              <span style={{ opacity: s1 < s2 ? 0.5 : 1 }}>{s1}</span>
              <span style={{ fontSize: 72, color: C.dim, margin: '0 22px' }}>–</span>
              <span style={{ opacity: s2 < s1 ? 0.5 : 1 }}>{s2}</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ display: 'flex', fontSize: 80, fontWeight: 800, color: C.dim, letterSpacing: -2 }}>VS</div>
              {when(m.match_date) && <div style={{ display: 'flex', marginTop: 8, fontSize: 28, fontWeight: 600, color: C.accent, textAlign: 'center' }}>{when(m.match_date)}</div>}
            </div>
          )}
        </div>
        {side(m.team2, played && s2 < s1)}
      </div>
      {(line || more) && (
        <div style={{ display: 'flex', marginTop: 36, fontSize: 26, fontWeight: 600, color: C.muted, gap: 20 }}>
          {line && <span>{line}</span>}
          {more && <span style={{ color: '#ff7070' }}>{more}</span>}
        </div>
      )}
    </div>
  );
}

/** A tournament: its name big, with when and the prize pool */
export function TournamentCard({ t, tagline }: { t: Tournament; tagline?: string }) {
  const sub = [dates(t), prize(t.prize_pool)].filter(Boolean).join('  /  ');
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', fontSize: t.name.length > 40 ? 64 : 80, fontWeight: 800, letterSpacing: -3, lineHeight: 1.02, maxWidth: 1060 }}>{t.name}</div>
      {sub && <div style={{ display: 'flex', marginTop: 24, fontSize: 32, fontWeight: 600, color: C.accent }}>{sub}</div>}
      {tagline && <div style={{ display: 'flex', marginTop: 14, fontSize: 28, fontWeight: 600, color: C.muted }}>{tagline}</div>}
    </div>
  );
}
