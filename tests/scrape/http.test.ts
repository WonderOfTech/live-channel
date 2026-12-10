// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createFetchHtml, isAllowedByRobots } from "../../scripts/scrape/http";

function res(body: string, status = 200) {
  return new Response(body, { status });
}

describe("robots", () => {
  it("honors Disallow for * and our UA, longest match wins", () => {
    const txt = "User-agent: *\nDisallow: /w/\nAllow: /w/favicon.ico\n\nUser-agent: badbot\nDisallow: /";
    expect(isAllowedByRobots(txt, "/w/thumb.php", "KenhLiveInternalBot/1.0")).toBe(false);
    expect(isAllowedByRobots(txt, "/w/favicon.ico", "KenhLiveInternalBot/1.0")).toBe(true);
    expect(isAllowedByRobots(txt, "/List_of_Characters", "KenhLiveInternalBot/1.0")).toBe(true);
    expect(isAllowedByRobots("User-agent: KenhLiveInternalBot\nDisallow: /", "/x", "KenhLiveInternalBot/1.0")).toBe(false);
  });
  it("matches the UA group by product token, not arbitrary substring", () => {
    expect(isAllowedByRobots("User-agent: bot\nDisallow: /", "/x", "KenhLiveInternalBot/1.0")).toBe(true);
    expect(isAllowedByRobots("User-agent: KenhLive\nDisallow: /", "/x", "KenhLiveInternalBot/1.0")).toBe(false);
  });
  it("supports * wildcards, $ anchors and Allow winning an equal-length tie", () => {
    const txt = "User-agent: *\nDisallow: /*.pdf$\nDisallow: /a/\nAllow: /a/";
    expect(isAllowedByRobots(txt, "/docs/file.pdf", "KenhLiveInternalBot/1.0")).toBe(false);
    expect(isAllowedByRobots(txt, "/docs/file.pdf?x=1", "KenhLiveInternalBot/1.0")).toBe(true);
    expect(isAllowedByRobots(txt, "/a/page", "KenhLiveInternalBot/1.0")).toBe(true); // tie -> Allow
  });
  it("an HTML body served as robots.txt allows everything", () => {
    expect(isAllowedByRobots("<!doctype html><html></html>", "/x", "KenhLiveInternalBot/1.0")).toBe(true);
  });
});

describe("createFetchHtml", () => {
  function setup(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
    const calls: { url: string; at: number; ua: string | null }[] = [];
    let clock = 0;
    const fetchImpl = async (url: string | URL, init?: RequestInit) => {
      calls.push({ url: String(url), at: clock, ua: new Headers(init?.headers).get("user-agent") });
      return handler(String(url), init ?? {});
    };
    const sleep = async (ms: number) => {
      clock += ms;
    };
    const fetchHtml = createFetchHtml({ fetchImpl: fetchImpl as typeof fetch, sleep, now: () => clock });
    return { fetchHtml, calls };
  }

  it("sends the bot UA, fetches robots.txt first and spaces requests >= 1s per host", async () => {
    const { fetchHtml, calls } = setup((url) => (url.endsWith("/robots.txt") ? res("User-agent: *\nDisallow: /private") : res("ok")));
    expect(await fetchHtml("https://a.test/one")).toBe("ok");
    expect(await fetchHtml("https://a.test/two")).toBe("ok");
    expect(calls.map((c) => c.url)).toEqual(["https://a.test/robots.txt", "https://a.test/one", "https://a.test/two"]);
    expect(calls.every((c) => c.ua === "KenhLiveInternalBot/1.0")).toBe(true);
    for (let i = 1; i < calls.length; i++) expect(calls[i].at - calls[i - 1].at).toBeGreaterThanOrEqual(1000);
  });

  it("keeps >= 1s spacing for concurrent callers on the same host", async () => {
    vi.useFakeTimers();
    try {
      const times: number[] = [];
      const fetchImpl = async (url: string | URL) => {
        times.push(Date.now());
        return String(url).endsWith("/robots.txt") ? res("", 404) : res("ok");
      };
      const fetchHtml = createFetchHtml({ fetchImpl: fetchImpl as typeof fetch });
      const all = Promise.all([fetchHtml("https://g.test/1"), fetchHtml("https://g.test/2"), fetchHtml("https://g.test/3")]);
      await vi.runAllTimersAsync();
      await all;
      expect(times).toHaveLength(4); // robots + 3 pages
      for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(1000);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses URLs disallowed by robots.txt without requesting them", async () => {
    const { fetchHtml, calls } = setup((url) => (url.endsWith("/robots.txt") ? res("User-agent: *\nDisallow: /private") : res("ok")));
    await expect(fetchHtml("https://a.test/private/x")).rejects.toThrow(/robots/i);
    expect(calls.map((c) => c.url)).toEqual(["https://a.test/robots.txt"]);
  });

  it("treats 403/429 robots.txt as disallowed, 404 as allowed", async () => {
    const blocked = setup(() => res("blocked", 403));
    await expect(blocked.fetchHtml("https://b.test/x")).rejects.toThrow(/robots/i);
    const limited = setup(() => res("slow down", 429));
    await expect(limited.fetchHtml("https://b2.test/x")).rejects.toThrow(/robots/i);
    const open = setup((url) => (url.endsWith("/robots.txt") ? res("nf", 404) : res("fine")));
    expect(await open.fetchHtml("https://c.test/x")).toBe("fine");
  });

  it("retries at most twice on 5xx then fails", async () => {
    let n = 0;
    const { fetchHtml } = setup((url) => (url.endsWith("/robots.txt") ? res("", 404) : (n++, res("err", 500))));
    await expect(fetchHtml("https://d.test/x")).rejects.toThrow(/500/);
    expect(n).toBe(3);
  });

  it("recovers when a retry succeeds and does not retry 404", async () => {
    let n = 0;
    const a = setup((url) => (url.endsWith("/robots.txt") ? res("", 404) : ++n < 2 ? res("e", 503) : res("yay")));
    expect(await a.fetchHtml("https://e.test/x")).toBe("yay");
    let m = 0;
    const b = setup((url) => (url.endsWith("/robots.txt") ? res("", 404) : (m++, res("gone", 404))));
    await expect(b.fetchHtml("https://f.test/x")).rejects.toThrow(/404/);
    expect(m).toBe(1);
  });
});
