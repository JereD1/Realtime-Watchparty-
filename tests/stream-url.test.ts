import { describe, expect, it } from "vitest";
import { chatUrl, columnsFor, parseStream, playerUrl, watchUrl } from "@/lib/stream-url";
import { samePassword, signSession, validSession } from "@/lib/session";

const ok = (input: string) => {
  const r = parseStream(input);
  if (!r.ok) throw new Error(r.message);
  return r.source;
};

describe("reading a stream link", () => {
  it("takes Twitch channels and videos", () => {
    expect(ok("https://www.twitch.tv/Shroud")).toEqual({ platform: "twitch", channel: "shroud" });
    expect(ok("twitch.tv/realtime_prod?sr=a")).toEqual({ platform: "twitch", channel: "realtime_prod" });
    expect(ok("https://m.twitch.tv/abc_123")).toEqual({ platform: "twitch", channel: "abc_123" });
    expect(ok("https://www.twitch.tv/videos/2245678901")).toEqual({ platform: "twitch", video: "2245678901" });
    expect(ok("https://player.twitch.tv/?channel=esl_csgo&parent=x.com")).toEqual({ platform: "twitch", channel: "esl_csgo" });
  });

  it("takes YouTube videos, live links and channels", () => {
    expect(ok("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toEqual({ platform: "youtube", video: "dQw4w9WgXcQ" });
    expect(ok("https://youtu.be/dQw4w9WgXcQ?si=abc")).toEqual({ platform: "youtube", video: "dQw4w9WgXcQ" });
    expect(ok("https://www.youtube.com/live/dQw4w9WgXcQ?feature=share")).toEqual({ platform: "youtube", video: "dQw4w9WgXcQ" });
    expect(ok("youtube.com/channel/UCxxxxxxxxxxxxxxxxxxxxxx/live")).toEqual({ platform: "youtube", channel: "UCxxxxxxxxxxxxxxxxxxxxxx" });
  });

  it("explains what's wrong", () => {
    expect(parseStream("").ok).toBe(false);
    expect(parseStream("https://www.youtube.com/@somechannel/live")).toMatchObject({ ok: false, message: expect.stringContaining("@name") });
    expect(parseStream("https://www.twitch.tv/directory")).toMatchObject({ ok: false });
    expect(parseStream("https://kick.com/someone")).toMatchObject({ ok: false, message: expect.stringContaining("Twitch and YouTube") });
    expect(parseStream("javascript:alert(1)").ok).toBe(false);
  });

  it("builds the player, chat and site addresses", () => {
    const tw = ok("twitch.tv/shroud"), yt = ok("youtu.be/dQw4w9WgXcQ");
    expect(playerUrl(tw, "watch.example.com")).toBe("https://player.twitch.tv/?channel=shroud&parent=watch.example.com&muted=true&autoplay=true");
    expect(playerUrl(yt, "x")).toContain("youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1");
    expect(chatUrl(tw, "x.com")).toBe("https://www.twitch.tv/embed/shroud/chat?parent=x.com&darkpopout");
    expect(chatUrl(yt, "x.com")).toContain("live_chat?v=dQw4w9WgXcQ&embed_domain=x.com");
    expect(chatUrl(ok("twitch.tv/videos/123"), "x")).toBeNull();
    expect(watchUrl(tw)).toBe("https://www.twitch.tv/shroud");
  });

  it("lays out the grid", () => {
    expect([1, 2, 3, 4, 5, 9, 10].map(columnsFor)).toEqual([1, 2, 2, 2, 3, 3, 4]);
  });
});

describe("the admin sign-in", () => {
  it("accepts its own cookie until it runs out", async () => {
    const now = Date.UTC(2026, 11, 3);
    const c = await signSession("secret", now);
    expect(await validSession(c, "secret", now + 1000)).toBe(true);
    expect(await validSession(c, "secret", now + 31 * 864e5)).toBe(false);
  });

  it("refuses a changed password, a forged cookie or nothing", async () => {
    const c = await signSession("secret");
    expect(await validSession(c, "other")).toBe(false);
    expect(await validSession(c.replace(/^\d+/, "99999999999999"), "secret")).toBe(false);
    expect(await validSession(undefined, "secret")).toBe(false);
    expect(await validSession(c, undefined)).toBe(false);
  });

  it("compares passwords", async () => {
    expect(await samePassword("abc", "abc")).toBe(true);
    expect(await samePassword("abd", "abc")).toBe(false);
  });
});

describe("filling the screen", () => {
  it("picks the columns that make the biggest tiles", async () => {
    const { fitTiles } = await import("@/lib/stream-url");
    // A phone on its side: one stream fills the height
    expect(fitTiles(1, 844, 390, 8)).toEqual({ cols: 1, width: 693 });
    // Two side by side beat two stacked
    expect(fitTiles(2, 844, 390, 8).cols).toBe(2);
    // Four on a wide screen: 2 x 2
    expect(fitTiles(4, 1920, 1080, 8).cols).toBe(2);
    expect(fitTiles(0, 100, 100).width).toBe(0);
    // A 38px bar under the video leaves less height for it
    expect(fitTiles(1, 844, 390, 8, 38).width).toBe(625);
  });

  it("keeps the other streams in view beside or under a main one", async () => {
    const { fitMain } = await import("@/lib/stream-url");
    const tall = (w: number) => (w * 9) / 16 + 38;
    // A wide screen: the others in a column beside the main stream, all inside the screen
    const wide = fitMain(2, 1920, 1040, 8, 38);
    expect(wide.beside).toBe(true);
    expect(wide.main + 8 + wide.side).toBeLessThanOrEqual(1920);
    expect(tall(wide.main)).toBeLessThanOrEqual(1040);
    expect(2 * tall(wide.side) + 8).toBeLessThanOrEqual(1040);
    expect(wide.main).toBeGreaterThan(wide.side * 3);
    // A phone held upright: the others in a row under it, and everything fits the height
    const phone = fitMain(2, 390, 780, 8, 38);
    expect(phone.beside).toBe(false);
    expect(phone.cols).toBe(2);
    expect(phone.main).toBeLessThanOrEqual(390);
    expect(tall(phone.main) + 8 + tall(phone.side)).toBeLessThanOrEqual(780);
    // Nothing else on: the main stream alone, as big as it fits
    expect(fitMain(0, 844, 390, 8, 38).main).toBe(625);
  });
});

describe("player sound", () => {
  it("builds Twitch and YouTube commands and reads their replies", async () => {
    const { audioCommands, readAudio } = await import("@/lib/player-audio");
    expect(audioCommands("twitch", { muted: false })).toEqual([{ eventName: 10, params: false, namespace: "twitch-embed-player-proxy" }]);
    expect(audioCommands("twitch", { volume: 2 })).toEqual([{ eventName: 11, params: 1, namespace: "twitch-embed-player-proxy" }]);
    expect(audioCommands("youtube", { muted: true, volume: 0.5 }).map((m) => JSON.parse(m as string).func)).toEqual(["setVolume", "mute"]);
    expect(JSON.parse(audioCommands("youtube", { volume: 0.5 })[0] as string).args).toEqual([50]);
    expect(readAudio("twitch", { namespace: "twitch-embed-player-proxy", eventName: "UPDATE_STATE", params: { muted: true, volume: 0.4, playback: "Playing" } })).toEqual({ muted: true, volume: 0.4, playback: "Playing" });
    expect(readAudio("twitch", { namespace: "other", eventName: "UPDATE_STATE", params: { muted: true } })).toBeNull();
    expect(readAudio("youtube", JSON.stringify({ event: "infoDelivery", info: { muted: false, volume: 80, playerState: 1 } }))).toEqual({ muted: false, volume: 0.8, playback: "1" });
    expect(readAudio("youtube", JSON.stringify({ event: "infoDelivery", info: { currentTime: 3 } }))).toBeNull();
    expect(readAudio("youtube", "not json")).toBeNull();
  });
});

describe("site version", () => {
  it("changes when a score or status changes, not when the order does", async () => {
    const { versionOf } = await import("@/lib/version");
    const a = { _id: "m1", status: "live", series_score_team1: 1, series_score_team2: 0, team1: { _id: "t1" }, team2: { _id: "t2" } };
    const b = { _id: "m2", status: "upcoming", match_date: "2026-12-05T18:00:00Z" };
    const t = [{ _id: "x", name: "Cup", status: "live" }];
    const v = versionOf([a, b], t);
    expect(versionOf([b, a], t)).toBe(v);
    expect(versionOf([{ ...a, series_score_team1: 2 }, b], t)).not.toBe(v);
    expect(versionOf([{ ...a, status: "completed" }, b], t)).not.toBe(v);
    expect(versionOf([a, b], [{ ...t[0], status: "completed" }])).not.toBe(v);
  });
});

describe("a player going muted", () => {
  it("tells the viewer muting it from the player or the phone doing it", async () => {
    const { afterMute } = await import("@/lib/player-audio");
    const now = 100_000;
    // Steady playing, then muted: the viewer did it
    expect(afterMute({ now, changedAt: now - 60_000, apple: false })).toBe("viewer");
    // Muted right after an ad or reconnect: the player did it, so turn it back on...
    expect(afterMute({ now, changedAt: now - 2000, apple: false })).toBe("retry");
    // ...but only once in a while
    expect(afterMute({ now, changedAt: now - 2000, retriedAt: now - 10_000, apple: false })).toBe("blocked");
    // iPhones: never try by script, ask the viewer to tap the player
    expect(afterMute({ now, changedAt: now - 2000, apple: true })).toBe("blocked");
    expect(afterMute({ now, backAt: now - 1000, apple: true })).toBe("blocked");
    // We asked for sound and the player said no
    expect(afterMute({ now, askedAt: now - 3000, apple: false })).toBe("blocked");
  });
});

describe("staying live", () => {
  it("reads how far behind a YouTube live stream is", async () => {
    const { readAudio } = await import("@/lib/player-audio");
    const msg = { event: "infoDelivery", info: { videoData: { isLive: true }, progressState: { allowSeeking: true, current: 980, seekableEnd: 1000, isAtLiveHead: false } } };
    expect(readAudio("youtube", JSON.stringify(msg))).toEqual({ isLive: true, live: { behind: 20, atHead: false, edge: 1000 } });
  });

  it("jumps back to live after stalling, but not after the viewer went back", async () => {
    const { shouldJumpToLive } = await import("@/lib/player-audio");
    const live = (behind: number) => ({ behind, atHead: behind < 1, edge: 1000 });
    // Stalling: behind grows about as fast as time passes
    const t = {};
    let now = 0;
    const tick = (behind: number, playing = true) => { now += 1000; return shouldJumpToLive(t, live(behind), playing, now); };
    expect([0, 1, 2, 4, 9, 10, 11, 12].map((b) => tick(b))).toEqual([false, false, false, false, false, false, false, false]);
    expect(tick(13)).toBe(true);
    // Only once every 15 seconds
    expect(tick(14)).toBe(false);

    // The viewer pulls the stream back 60 seconds: left there
    const v = {};
    now = 0;
    const tick2 = (behind: number) => { now += 1000; return shouldJumpToLive(v, live(behind), true, now); };
    tick2(0);
    expect([60, 61, 62, 63, 64, 65, 66].map(tick2).some(Boolean)).toBe(false);
    // Paused: left alone
    expect(shouldJumpToLive({}, live(30), false, 1)).toBe(false);
  });
});
