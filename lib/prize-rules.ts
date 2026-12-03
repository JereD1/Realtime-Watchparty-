// lib/prize-rules.ts
// A tournament's prizes: places (one, or a range like 5th to 6th), what each
// team in those places gets, and the teams once they've finished there.
// Pure, so tested; lib/prizes.ts keeps them in the database.

export type PrizeRow = { id: string; from: number; to: number; amount: number; teams: string[] };
export type Prizes = { currency: string; rows: PrizeRow[]; updated_at?: string };

export const CURRENCIES = ["USD", "EUR", "GBP", "NGN", "ZAR", "KES", "GHS", "SAR", "AED", "INR", "BRL", "PHP", "IDR"] as const;
export const MAX_ROWS = 32;
export const MAX_PLACE = 256;

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st */
export function ordinal(n: number): string {
  const tens = n % 100, ones = n % 10;
  const end = tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
  return `${n}${end}`;
}

/** "1st place", "5th to 6th place" */
export const placeLabel = (r: Pick<PrizeRow, "from" | "to">) => (r.from === r.to ? `${ordinal(r.from)} place` : `${ordinal(r.from)} to ${ordinal(r.to)} place`);

/** "1st", "5th–6th": short, for a team's tag */
export const placeShort = (r: Pick<PrizeRow, "from" | "to">) => (r.from === r.to ? ordinal(r.from) : `${ordinal(r.from)}–${ordinal(r.to)}`);

/** How many teams finish in these places */
export const spots = (r: Pick<PrizeRow, "from" | "to">) => r.to - r.from + 1;

/** Everything paid out: each place's amount for every team in it */
export const total = (rows: PrizeRow[]) => rows.reduce((sum, r) => sum + r.amount * spots(r), 0);

export function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  } catch {
    return `${amount.toLocaleString("en-US")} ${currency}`;
  }
}

/** The usual layout for 16 teams, amounts left for the admin */
export const STANDARD_16: Array<[number, number]> = [[1, 1], [2, 2], [3, 3], [4, 4], [5, 6], [7, 8], [9, 12], [13, 16]];

type Checked = { ok: true; prizes: Prizes } | { ok: false; message: string };

const whole = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);

/** Checks what the admin sent: places in range, no place twice, a team in one place only */
export function checkPrizes(raw: unknown, newId: () => string): Checked {
  if (!raw || typeof raw !== "object") return { ok: false, message: "Nothing to save." };
  const body = raw as { currency?: unknown; rows?: unknown };
  const currency = String(body.currency ?? "USD").toUpperCase();
  if (!(CURRENCIES as readonly string[]).includes(currency)) return { ok: false, message: "Pick a currency from the list." };
  if (!Array.isArray(body.rows)) return { ok: false, message: "Nothing to save." };
  if (body.rows.length > MAX_ROWS) return { ok: false, message: `Up to ${MAX_ROWS} prize rows.` };

  const rows: PrizeRow[] = [];
  const seenTeams = new Set<string>();
  for (const [i, item] of (body.rows as Partial<PrizeRow>[]).entries()) {
    const from = whole(item?.from), to = whole(item?.to ?? item?.from), amount = whole(item?.amount);
    const n = `Row ${i + 1}`;
    if (!Number.isInteger(from) || from < 1 || from > MAX_PLACE) return { ok: false, message: `${n}: the place should be a whole number from 1 to ${MAX_PLACE}.` };
    if (!Number.isInteger(to) || to < from || to > MAX_PLACE) return { ok: false, message: `${n}: the last place can't be before the first.` };
    if (!Number.isFinite(amount) || amount < 0 || amount > 1e9) return { ok: false, message: `${n}: enter the prize as a number (0 or more).` };
    const teams = Array.isArray(item?.teams) ? item.teams.map(String) : [];
    if (teams.some((t) => !/^[0-9a-f]{24}$/.test(t))) return { ok: false, message: `${n}: one of the teams isn't valid.` };
    if (new Set(teams).size !== teams.length) return { ok: false, message: `${n}: a team is in it twice.` };
    if (teams.length > to - from + 1) return { ok: false, message: `${n}: ${placeLabel({ from, to })} has room for ${to - from + 1} team${to === from ? "" : "s"}.` };
    for (const t of teams) {
      if (seenTeams.has(t)) return { ok: false, message: `${n}: that team already has another place.` };
      seenTeams.add(t);
    }
    const id = /^[\w-]{1,40}$/.test(String(item?.id ?? "")) ? String(item.id) : newId();
    rows.push({ id, from, to, amount: Math.round(amount * 100) / 100, teams });
  }
  rows.sort((a, b) => a.from - b.from);
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].from <= rows[i - 1].to) return { ok: false, message: `${placeLabel(rows[i - 1])} and ${placeLabel(rows[i])} overlap.` };
  }
  if (new Set(rows.map((r) => r.id)).size !== rows.length) return { ok: false, message: "A row is in the list twice." };
  return { ok: true, prizes: { currency, rows } };
}

/** Each team that has a place: team id → its prize row */
export function placesOf(prizes: Prizes | null): Map<string, PrizeRow> {
  const out = new Map<string, PrizeRow>();
  for (const r of prizes?.rows ?? []) for (const t of r.teams) out.set(t, r);
  return out;
}
