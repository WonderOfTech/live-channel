import { describe, expect, it, vi } from "vitest";
import {
  fetchProfile,
  fetchTweet,
  mapFxTweet,
  parseProfileUrl,
  parseTweetUrl,
} from "../../supabase/functions/_shared/tweet.ts";
import photo from "./fixtures/fx-photo.json";
import video from "./fixtures/fx-video.json";

describe("parseTweetUrl", () => {
  const expected = { handle: "nd_dokutokage", id: "123" };
  it.each([
    "https://x.com/ND_dokutokage/status/123",
    "https://twitter.com/ND_dokutokage/status/123?s=20&t=x",
    "https://mobile.x.com/ND_dokutokage/status/123/photo/1",
    "https://fxtwitter.com/ND_dokutokage/status/123",
  ])("parses %s", (url) => {
    expect(parseTweetUrl(url)).toEqual(expected);
  });
  it("rejects reserved handles such as /i/status and /i/web/status", () => {
    expect(parseTweetUrl("https://x.com/i/status/123")).toBeNull();
    expect(parseTweetUrl("https://x.com/i/web/status/123")).toBeNull();
  });
  it("returns null for profile link and garbage", () => {
    expect(parseTweetUrl("https://x.com/ND_dokutokage")).toBeNull();
    expect(parseTweetUrl("hello")).toBeNull();
  });
});

describe("parseProfileUrl", () => {
  it("parses a profile", () => {
    expect(parseProfileUrl("https://x.com/ND_dokutokage")).toBe("nd_dokutokage");
    expect(parseProfileUrl("https://twitter.com/ND_dokutokage?s=20")).toBe("nd_dokutokage");
  });
  it("rejects status links, reserved paths and garbage", () => {
    expect(parseProfileUrl("https://x.com/ND_dokutokage/status/123")).toBeNull();
    for (const p of ["home", "i", "search", "explore"]) {
      expect(parseProfileUrl(`https://x.com/${p}`)).toBeNull();
    }
    expect(parseProfileUrl("hello")).toBeNull();
  });
});

describe("mapFxTweet", () => {
  it("maps a photo tweet", () => {
    const t = mapFxTweet(photo);
    expect(t.id).toBe("1850000000000000001");
    expect(t.handle).toBe("nd_dokutokage");
    expect(t.authorName).toBe("Dokutokage");
    expect(t.postedAt).toBe(new Date(1765276200 * 1000).toISOString());
    expect(t.media).toEqual([
      { type: "photo", url: "https://pbs.twimg.com/media/AAA.jpg", thumb: "https://pbs.twimg.com/media/AAA.jpg" },
      { type: "photo", url: "https://pbs.twimg.com/media/BBB.jpg", thumb: "https://pbs.twimg.com/media/BBB.jpg" },
    ]);
  });
  it("maps a video tweet with empty text", () => {
    const t = mapFxTweet(video);
    expect(t.text).toBe("");
    expect(t.media).toEqual([
      { type: "video", url: "https://video.twimg.com/v1.mp4", thumb: "https://pbs.twimg.com/media/V1.jpg" },
      { type: "gif", url: "https://video.twimg.com/g1.mp4", thumb: "https://pbs.twimg.com/media/G1.jpg" },
    ]);
  });
  it("falls back to created_at, throws when no valid time", () => {
    const { created_timestamp: _omit, ...rest } = photo.tweet;
    const t = mapFxTweet({ ...photo, tweet: rest });
    expect(t.postedAt).toBe("2025-12-09T10:30:00.000Z");
    const { created_at: _o2, ...rest2 } = rest;
    expect(() => mapFxTweet({ ...photo, tweet: rest2 })).toThrow();
  });
  it("throws on error code or missing tweet", () => {
    expect(() => mapFxTweet({ code: 404, message: "NOT_FOUND", tweet: null })).toThrow(/NOT_FOUND/);
    expect(() => mapFxTweet({ code: 200 })).toThrow();
    expect(() => mapFxTweet("x")).toThrow();
  });
});

describe("fetchTweet / fetchProfile", () => {
  it("calls the FxTwitter status endpoint", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(photo)));
    const t = await fetchTweet("ND_dokutokage", "1850000000000000001", fetchFn as unknown as typeof fetch);
    expect(fetchFn).toHaveBeenCalledWith("https://api.fxtwitter.com/ND_dokutokage/status/1850000000000000001");
    expect(t.media).toHaveLength(2);
  });
  it("throws when http fails", async () => {
    const fetchFn = vi.fn(async () => new Response("nope", { status: 500 }));
    await expect(fetchTweet("a", "1", fetchFn as unknown as typeof fetch)).rejects.toThrow();
  });
  it("validates handle and id before fetching", async () => {
    const fetchFn = vi.fn(async () => new Response("{}")) as unknown as typeof fetch;
    await expect(fetchTweet("a/../b", "1", fetchFn)).rejects.toThrow();
    await expect(fetchTweet("abc", "1x", fetchFn)).rejects.toThrow();
    await expect(fetchProfile("bad handle", fetchFn)).rejects.toThrow();
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it("maps a profile", async () => {
    const body = { code: 200, message: "OK", user: { screen_name: "ND_dokutokage", name: "Doku", avatar_url: "https://a/b.jpg" } };
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(body)));
    const p = await fetchProfile("ND_dokutokage", fetchFn as unknown as typeof fetch);
    expect(fetchFn).toHaveBeenCalledWith("https://api.fxtwitter.com/ND_dokutokage");
    expect(p).toEqual({ handle: "nd_dokutokage", displayName: "Doku", avatarUrl: "https://a/b.jpg" });
  });
});
