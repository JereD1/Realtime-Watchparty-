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

/** The player to show. `host` is this site's own address, which Twitch needs. */
export function playerUrl(source: Source, host: string): string {
  if (source.platform === "twitch") {
    const what = "channel" in source ? `channel=${encodeURIComponent(source.channel)}` : `video=v${encodeURIComponent(source.video)}`;
    // Starts muted: browsers only start a video by themselves without sound
    return `https://player.twitch.tv/?${what}&parent=${encodeURIComponent(host)}&muted=true&autoplay=true`;
  }
  const common = "autoplay=1&mute=1&playsinline=1&rel=0";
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
