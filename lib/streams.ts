// lib/streams.ts
// The streams on the site, as one list, in this site's own database: Upstash
// Redis on Vercel (KV_REST_API_URL / KV_REST_API_TOKEN, set by Vercel when the
// database is added). On your own computer without those, a file stands in.
//
// The site reads the list through Next's cache, so the database is only asked
// again after the admin saves (or every few minutes), however many people watch.
import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { Redis } from "@upstash/redis";
import { defaultTitle, parseStream, type Stream } from "@/lib/stream-url";

const KEY = "watchparty:streams";
const TAG = "streams";
const FILE = path.join(process.cwd(), ".data", "streams.json");
export const MAX_STREAMS = 16;

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

/** Where the streams are kept, for the admin to show */
export const storage = redis ? "database" : process.env.NODE_ENV === "production" ? "missing" : "file";

async function load(): Promise<Stream[]> {
  if (redis) return (await redis.get<Stream[]>(KEY)) ?? [];
  if (storage === "missing") return [];
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Stream[];
  } catch {
    return [];
  }
}

/** Every stream, hidden ones too (the admin) */
export const allStreams = load;

/** The ones on the site, cached */
export const liveStreams = unstable_cache(async () => (await load()).filter((s) => !s.hidden), ["streams-v1"], { tags: [TAG], revalidate: 300 });

type Result = { ok: true; streams: Stream[] } | { ok: false; message: string };

/** Checks what the admin sent and saves it as the whole new list */
export async function saveStreams(raw: unknown): Promise<Result> {
  if (storage === "missing") return { ok: false, message: "No database is set up for the streams. Add Upstash for Redis in the project's Storage tab on Vercel." };
  if (!Array.isArray(raw)) return { ok: false, message: "Nothing to save." };
  if (raw.length > MAX_STREAMS) return { ok: false, message: `Up to ${MAX_STREAMS} streams.` };
  const out: Stream[] = [];
  for (const [i, item] of (raw as Partial<Stream>[]).entries()) {
    const link = String(item?.url ?? "").trim().slice(0, 500);
    const parsed = parseStream(link);
    if (!parsed.ok) return { ok: false, message: `Stream ${i + 1}: ${parsed.message}` };
    const title = String(item?.title ?? "").trim().slice(0, 80) || defaultTitle(parsed.source);
    const id = /^[0-9a-f-]{36}$/.test(String(item?.id ?? "")) ? String(item.id) : randomUUID();
    if (out.some((s) => s.id === id)) return { ok: false, message: `Stream ${i + 1} is in the list twice.` };
    out.push({ id, title, url: link, source: parsed.source, hidden: item?.hidden === true });
  }
  if (redis) await redis.set(KEY, out);
  else {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(out, null, 2));
  }
  revalidateTag(TAG);
  return { ok: true, streams: out };
}
