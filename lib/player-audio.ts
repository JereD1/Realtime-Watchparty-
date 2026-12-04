// lib/player-audio.ts
// Sound for the embedded players, from outside them, and keeping YouTube live
// streams at the live edge. Twitch and YouTube both take commands sent to their
// frame with postMessage, and both report back whether they're muted and how
// loud they are; YouTube also says how far behind live it is. Pure, so it can
// be tested.
import type { Source } from "./stream-url";

/** volume is 0 to 1 */
export type Audio = { muted: boolean; volume: number };
type Platform = Source["platform"];

export const PLAYER_ORIGIN: Record<Platform, string> = {
  twitch: "https://player.twitch.tv",
  youtube: "https://www.youtube.com",
};

// What Twitch's own embed library (player.twitch.tv/js/embed/v1.js) sends
const TWITCH = "twitch-embed-player-proxy";
const TWITCH_SET_MUTED = 10;
const TWITCH_SET_VOLUME = 11;

const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 1));

/** The messages that change a player's sound */
export function audioCommands(platform: Platform, change: Partial<Audio>): unknown[] {
  const out: unknown[] = [];
  if (platform === "twitch") {
    if (change.volume !== undefined) out.push({ eventName: TWITCH_SET_VOLUME, params: clamp(change.volume), namespace: TWITCH });
    if (change.muted !== undefined) out.push({ eventName: TWITCH_SET_MUTED, params: change.muted, namespace: TWITCH });
  } else {
    if (change.volume !== undefined) out.push(JSON.stringify({ event: "command", func: "setVolume", args: [Math.round(clamp(change.volume) * 100)] }));
    if (change.muted !== undefined) out.push(JSON.stringify({ event: "command", func: change.muted ? "mute" : "unMute", args: [] }));
  }
  return out;
}

/** YouTube only reports back after the page says it's listening */
export const youtubeListening = (id: string) => JSON.stringify({ event: "listening", id, channel: "widget" });

/** How far a live stream is behind live (seconds), and where live is */
export type Live = { behind: number; atHead: boolean; edge: number };

/** What a player reports: its sound, what it's doing (playing, buffering, an ad...), and for YouTube whether it's live and how far behind */
export type Report = Partial<Audio> & { playback?: string; isLive?: boolean; live?: Live };

/** What a player's message says about its sound and playback, or null if it says nothing */
export function readAudio(platform: Platform, data: unknown): Report | null {
  if (platform === "twitch") {
    if (!data || typeof data !== "object") return null;
    const d = data as { namespace?: unknown; eventName?: unknown; params?: Record<string, unknown> };
    if (d.namespace !== TWITCH || d.eventName !== "UPDATE_STATE" || !d.params) return null;
    return pick(d.params.muted, d.params.volume, 1, d.params.playback);
  }
  let msg: { event?: unknown; info?: Record<string, unknown> } | null = null;
  try { msg = typeof data === "string" ? JSON.parse(data) : null; } catch { return null; }
  if (!msg || (msg.event !== "infoDelivery" && msg.event !== "initialDelivery") || !msg.info) return null;
  const out: Report = pick(msg.info.muted, msg.info.volume, 100, msg.info.playerState) ?? {};
  const video = msg.info.videoData as { isLive?: unknown } | undefined;
  if (typeof video?.isLive === "boolean") out.isLive = video.isLive;
  const p = msg.info.progressState as Record<string, unknown> | undefined;
  if (p && p.allowSeeking === true && typeof p.current === "number" && typeof p.seekableEnd === "number" && typeof p.isAtLiveHead === "boolean" && p.seekableEnd > 0) {
    out.live = { behind: Math.max(0, p.seekableEnd - p.current), atHead: p.isAtLiveHead, edge: p.seekableEnd };
  }
  return Object.keys(out).length ? out : null;
}

function pick(muted: unknown, volume: unknown, scale: number, playback: unknown): Report | null {
  const out: Report = {};
  if (typeof muted === "boolean") out.muted = muted;
  if (typeof volume === "number" && Number.isFinite(volume)) out.volume = clamp(volume / scale);
  if (typeof playback === "string" || typeof playback === "number") out.playback = String(playback);
  return Object.keys(out).length ? out : null;
}

/** A player that mutes within this long of an ad, a reconnect or the page coming back did it by itself */
export const SETTLE_MS = 6000;

/**
 * A player went muted while the viewer wanted sound. Who did it, and what now?
 * - "viewer": they muted it in the player itself; leave it muted.
 * - "retry": the player did it by itself; turn the sound back on (not on
 *   iPhones, and not again within 30 seconds, so it never loops).
 * - "blocked": the page can't turn it back on; ask the viewer to tap the
 *   player's own speaker.
 */
export function afterMute(t: { now: number; askedAt?: number; changedAt?: number; backAt?: number; retriedAt?: number; apple: boolean }): "viewer" | "retry" | "blocked" {
  const refused = t.now - (t.askedAt ?? 0) < SETTLE_MS;
  const byItself = t.now - Math.max(t.changedAt ?? 0, t.backAt ?? 0) < SETTLE_MS;
  if (!refused && !byItself) return "viewer";
  if (!refused && !t.apple && t.now - (t.retriedAt ?? 0) > 30_000) return "retry";
  return "blocked";
}

/** Back to the live edge (YouTube) */
export const youtubeToLive = (edge: number) => JSON.stringify({ event: "command", func: "seekTo", args: [edge, true] });

/** What the page remembers about one live stream between reports */
export type LiveTrack = { prevBehind?: number; prevAt?: number; behindSince?: number; rewound?: boolean; jumpedAt?: number };
export const STAY_LIVE = { behindS: 8, holdMs: 4000, gapMs: 15_000 };

/**
 * Should this live stream jump back to live now? Several streams at once can
 * stall and fall behind; this brings them back. Not while paused, not when the
 * viewer went back on purpose (until they return to live themselves), only after
 * being behind for a few seconds, and never more than once every 15 seconds.
 */
export function shouldJumpToLive(t: LiveTrack, live: Live, playing: boolean, now: number): boolean {
  // Behind growing faster than time passes: the viewer went back in the stream
  if (t.prevAt !== undefined && t.prevBehind !== undefined) {
    const passed = (now - t.prevAt) / 1000;
    if (live.behind - t.prevBehind > 4 + passed * 1.2) t.rewound = true;
  }
  t.prevBehind = live.behind;
  t.prevAt = now;
  if (live.atHead || live.behind < 3) {
    t.rewound = false;
    t.behindSince = undefined;
    return false;
  }
  if (t.rewound || !playing || live.behind < STAY_LIVE.behindS) {
    t.behindSince = undefined;
    return false;
  }
  t.behindSince ??= now;
  if (now - t.behindSince < STAY_LIVE.holdMs || (t.jumpedAt !== undefined && now - t.jumpedAt < STAY_LIVE.gapMs)) return false;
  t.jumpedAt = now;
  t.behindSince = undefined;
  return true;
}
