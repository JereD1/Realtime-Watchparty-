// lib/stream-url.ts
// Turns a link pasted into the admin into something we can show in the grid,
// and builds the player and chat addresses for it. Pure, so it can be tested.

export type Source =
  | { platform: "twitch"; channel: string }
  | { platform: "twitch"; video: string }
  | { platform: "youtube"; video: string }
  | { platform: "youtube"; channel: string };

export type Stream = {
  id: string;
  title: string;
  url: string;
  source: Source;
  /** Kept in the list but not shown on the site */
  hidden: boolean;
};

const TWITCH_NAME = /^[a-zA-Z0-9_]{3,25}$/;
const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_CHANNEL = /^UC[a-zA-Z0-9_-]{22}$/;
// twitch.tv/<these> are pages, not channels
const TWITCH_PAGES = new Set(["videos", "directory", "settings", "subscriptions", "inventory", "wallet", "drops", "search", "p", "downloads", "jobs", "turbo"]);

export type Parsed = { ok: true; source: Source } | { ok: false; message: string };

export function parseStream(input: string): Parsed {
  const text = input.trim();
  if (!text) return { ok: false, message: "Paste a Twitch or YouTube link." };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { ok: false, message: "That isn't a link." };
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|go)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "twitch.tv" || host === "player.twitch.tv") {
    const channel = url.searchParams.get("channel");
    if (channel && TWITCH_NAME.test(channel)) return { ok: true, source: { platform: "twitch", channel: channel.toLowerCase() } };
    const video = url.searchParams.get("video")?.replace(/^v/, "");
    if (video && /^\d+$/.test(video)) return { ok: true, source: { platform: "twitch", video } };
    if (parts[0] === "videos" && /^\d+$/.test(parts[1] ?? "")) return { ok: true, source: { platform: "twitch", video: parts[1] } };
    if (parts[0] && !TWITCH_PAGES.has(parts[0].toLowerCase()) && TWITCH_NAME.test(parts[0])) return { ok: true, source: { platform: "twitch", channel: parts[0].toLowerCase() } };
    return { ok: false, message: "Use the Twitch channel link, like twitch.tv/yourchannel." };
  }

  if (host === "youtu.be") {
    return YOUTUBE_ID.test(parts[0] ?? "") ? { ok: true, source: { platform: "youtube", video: parts[0] } } : { ok: false, message: "That YouTube link has no video in it." };
  }
  if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    const v = url.searchParams.get("v");
    if (v && YOUTUBE_ID.test(v)) return { ok: true, source: { platform: "youtube", video: v } };
    if (["live", "embed", "shorts", "v"].includes(parts[0]) && YOUTUBE_ID.test(parts[1] ?? "")) return { ok: true, source: { platform: "youtube", video: parts[1] } };
    if (parts[0] === "channel" && YOUTUBE_CHANNEL.test(parts[1] ?? "")) return { ok: true, source: { platform: "youtube", channel: parts[1] } };
    const ch = url.searchParams.get("channel");
    if (parts[0] === "embed" && parts[1] === "live_stream" && ch && YOUTUBE_CHANNEL.test(ch)) return { ok: true, source: { platform: "youtube", channel: ch } };
    if (parts[0]?.startsWith("@")) {
      return { ok: false, message: "YouTube can't show a channel by its @name here. Use the live video's link (Share → Copy link), or the channel's /channel/UC… address." };
    }
    return { ok: false, message: "Use the YouTube video or live link." };
  }

  return { ok: false, message: "Only Twitch and YouTube links work here." };
}

/**
 * The player to show. `host` is this site's own address, which Twitch needs.
 * With `origin` (this page's own), YouTube takes sound commands from the page.
 */
export function playerUrl(source: Source, host: string, origin?: string): string {
  if (source.platform === "twitch") {
    const what = "channel" in source ? `channel=${encodeURIComponent(source.channel)}` : `video=v${encodeURIComponent(source.video)}`;
    // Starts muted: browsers only start a video by themselves without sound
    return `https://player.twitch.tv/?${what}&parent=${encodeURIComponent(host)}&muted=true&autoplay=true`;
  }
  const common = `autoplay=1&mute=1&playsinline=1&rel=0${origin ? `&enablejsapi=1&origin=${encodeURIComponent(origin)}` : ""}`;
  return "video" in source
    ? `https://www.youtube.com/embed/${encodeURIComponent(source.video)}?${common}`
    : `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(source.channel)}&${common}`;
}

/** The chat beside the player, where there is one */
export function chatUrl(source: Source, host: string): string | null {
  if (source.platform === "twitch") return "channel" in source ? `https://www.twitch.tv/embed/${encodeURIComponent(source.channel)}/chat?parent=${encodeURIComponent(host)}&darkpopout` : null;
  return "video" in source ? `https://www.youtube.com/live_chat?v=${encodeURIComponent(source.video)}&embed_domain=${encodeURIComponent(host)}` : null;
}

/** The stream on its own site */
export function watchUrl(source: Source): string {
  if (source.platform === "twitch") return "channel" in source ? `https://www.twitch.tv/${source.channel}` : `https://www.twitch.tv/videos/${source.video}`;
  return "video" in source ? `https://www.youtube.com/watch?v=${source.video}` : `https://www.youtube.com/channel/${source.channel}/live`;
}

/** A name for it when none was given */
export const defaultTitle = (source: Source) =>
  source.platform === "twitch" ? ("channel" in source ? source.channel : "Twitch video") : "video" in source ? "YouTube live" : "YouTube channel";

/** How many columns a grid of n streams uses */
export const columnsFor = (n: number) => (n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4);

/**
 * The biggest 16:9 tiles that fit n streams into a w x h space: how many
 * columns, and how wide each tile is. `bar` is the height of anything under
 * each video. Used when the streams fill the screen.
 */
export function fitTiles(n: number, w: number, h: number, gap = 8, bar = 0): { cols: number; width: number } {
  let best = { cols: 1, width: 0 };
  if (n < 1 || w <= 0 || h <= 0) return best;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const byWidth = (w - gap * (cols - 1)) / cols;
    const byHeight = ((h - gap * (rows - 1)) / rows - bar) * (16 / 9);
    const width = Math.floor(Math.min(byWidth, byHeight));
    if (width > best.width) best = { cols, width };
  }
  return best;
}

export type MainFit = { beside: boolean; main: number; side: number; cols: number };

/**
 * One main stream with the others small, all inside w x h: the others in a
 * column beside it (wide screens) or in a row under it (tall ones), whichever
 * leaves the main stream bigger. main and side are tile widths; cols is how
 * many small tiles sit side by side when they're under it.
 */
export function fitMain(others: number, w: number, h: number, gap = 8, bar = 0): MainFit {
  const none = { beside: true, main: 0, side: 0, cols: 1 };
  if (w <= 0 || h <= 0) return none;
  if (others < 1) return { ...none, main: fitTiles(1, w, h, gap, bar).width };
  const r = 9 / 16;

  // Beside: as wide a column as the stacked tiles allow in the height, within reason
  const fitsHeight = ((h - gap * (others - 1)) / others - bar) / r;
  const side = Math.floor(Math.max(120, Math.min(340, Math.max(160, w * 0.22), fitsHeight)));
  const beside = { beside: true, main: Math.floor(Math.min(w - side - gap, (h - bar) / r)), side, cols: 1 };

  // Under: the main stream as wide as the row of small ones under it
  const cols = Math.min(others, w < 640 ? 2 : 4);
  const rows = Math.ceil(others / cols);
  // Height for a main width m: m*r + bar + gap + rows * (smallWidth*r + bar) + (rows - 1) * gap,
  // where smallWidth = (m - gap * (cols - 1)) / cols
  const fixed = bar + gap + rows * bar + (rows - 1) * gap - (rows * r * gap * (cols - 1)) / cols;
  const m = Math.floor(Math.min(w, (h - fixed) / (r * (1 + rows / cols))));
  const small = Math.floor((m - gap * (cols - 1)) / cols);
  const under = { beside: false, main: small * cols + gap * (cols - 1), side: small, cols };

  return under.main > beside.main && small >= 100 ? under : beside;
}
