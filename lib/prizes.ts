// lib/prizes.ts
// Each tournament's prizes, in this site's own database (the same Upstash
// Redis as the streams), one key per tournament. On your own computer without
// the database, a file stands in, like the streams.
import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { Redis } from "@upstash/redis";
import { checkPrizes, type Prizes } from "@/lib/prize-rules";
import { storage } from "@/lib/streams";

const key = (tid: string) => `watchparty:prizes:${tid}`;
const tag = (tid: string) => `prizes:${tid}`;
const FILE = path.join(process.cwd(), ".data", "prizes.json");

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const validId = (tid: string) => /^[0-9a-f]{24}$/.test(tid);

async function readFile(): Promise<Record<string, Prizes>> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Record<string, Prizes>;
  } catch {
    return {};
  }
}

/** Straight from the database (the admin) */
export async function loadPrizes(tid: string): Promise<Prizes | null> {
  if (!validId(tid) || storage === "missing") return null;
  if (redis) return (await redis.get<Prizes>(key(tid))) ?? null;
  return (await readFile())[tid] ?? null;
}

/** For the public pages: cached until the admin saves, or a few minutes */
export function getPrizes(tid: string): Promise<Prizes | null> {
  return unstable_cache(() => loadPrizes(tid).catch(() => null), ["prizes-v1", tid], { tags: [tag(tid)], revalidate: 300 })();
}

type Result = { ok: true; prizes: Prizes | null } | { ok: false; message: string };

/** Checks and saves a tournament's prizes; no rows takes them off */
export async function savePrizes(tid: string, raw: unknown): Promise<Result> {
  if (!validId(tid)) return { ok: false, message: "Pick a tournament." };
  if (storage === "missing") return { ok: false, message: "No database is set up. Add Upstash for Redis in the project's Storage tab on Vercel." };
  const checked = checkPrizes(raw, () => randomUUID());
  if (!checked.ok) return checked;
  const prizes: Prizes | null = checked.prizes.rows.length ? { ...checked.prizes, updated_at: new Date().toISOString() } : null;
  if (redis) {
    if (prizes) await redis.set(key(tid), prizes);
    else await redis.del(key(tid));
  } else {
    const all = await readFile();
    if (prizes) all[tid] = prizes;
    else delete all[tid];
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(all, null, 2));
  }
  revalidateTag(tag(tid));
  return { ok: true, prizes };
}
