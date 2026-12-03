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
