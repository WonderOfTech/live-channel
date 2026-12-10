// Polite HTTP for the scraper: robots.txt, <= 1 request/second/host, fixed UA, <= 2 retries, timeouts.
export const USER_AGENT = "KenhLiveInternalBot/1.0";
const UA_TOKEN = "kenhliveinternalbot";

export type HttpOptions = {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  userAgent?: string;
  minIntervalMs?: number;
  retries?: number;
  timeoutMs?: number;
};

type Rule = { allow: boolean; pattern: string };

function patternToRegex(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((p) => p.replace(/[.+?^${}()|[\]\\]/g, (ch) => `\\${ch}`))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** Minimal RFC 9309 matcher: our UA group, else `*`; longest matching rule wins, Allow wins ties. */
export function isAllowedByRobots(robotsTxt: string, path: string, userAgent: string = USER_AGENT): boolean {
  if (/^\s*<(!doctype|html)/i.test(robotsTxt)) return true; // SPA fallback page, not a robots file
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let current: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "allow" || key === "disallow") && current) {
      lastWasAgent = false;
      if (value) current.rules.push({ allow: key === "allow", pattern: value });
    } else {
      lastWasAgent = false;
    }
  }
  const token = (userAgent.split("/")[0] || UA_TOKEN).toLowerCase();
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && (token === a || token.startsWith(a))));
  const chosen = own.length ? own : groups.filter((g) => g.agents.includes("*"));
  let best: { len: number; allow: boolean } | null = null;
  for (const g of chosen) {
    for (const r of g.rules) {
      if (!patternToRegex(r.pattern).test(path)) continue;
      const len = r.pattern.length;
      if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow };
    }
  }
  return best ? best.allow : true;
}

export function createHttp(opts: HttpOptions = {}) {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  const ua = opts.userAgent ?? USER_AGENT;
  const minInterval = opts.minIntervalMs ?? 1100;
  const retries = opts.retries ?? 2;
  const timeoutMs = opts.timeoutMs ?? 20000;

  const lastRequest = new Map<string, number>();
  const robots = new Map<string, Promise<string | null>>(); // null = everything disallowed

  async function throttle(host: string) {
    // Reserve the slot synchronously so concurrent callers on the same host get distinct, spaced slots.
    const last = lastRequest.get(host);
    const next = last === undefined ? now() : Math.max(now(), last + minInterval);
    lastRequest.set(host, next);
    const wait = next - now();
    if (wait > 0) await sleep(wait);
  }

  async function request(url: string, method: "GET" | "HEAD"): Promise<Response> {
    const u = new URL(url);
    await throttle(u.host);
    const signal = typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(timeoutMs) : undefined;
    return fetchImpl(url, { method, headers: { "user-agent": ua, accept: "*/*" }, redirect: "follow", signal });
  }

  function loadRobots(origin: string): Promise<string | null> {
    let p = robots.get(origin);
    if (!p) {
      p = (async () => {
        try {
          const res = await request(`${origin}/robots.txt`, "GET");
          if (res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) return null; // blocked / unavailable: stay away
          if (!res.ok) return ""; // 404 etc: no rules
          return await res.text();
        } catch {
          return null;
        }
      })();
      robots.set(origin, p);
    }
    return p;
  }

  async function allowed(url: string): Promise<boolean> {
    const u = new URL(url);
    const txt = await loadRobots(u.origin);
    if (txt === null) return false;
    return isAllowedByRobots(txt, u.pathname + u.search, ua);
  }

  async function withRetries(url: string, method: "GET" | "HEAD"): Promise<Response> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) await sleep(1000 * 2 ** (attempt - 1));
      try {
        const res = await request(url, method);
        if (res.status === 429 || res.status >= 500) {
          lastErr = new Error(`HTTP ${res.status} for ${url}`);
          continue;
        }
        return res;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  async function fetchText(url: string): Promise<string> {
    if (!(await allowed(url))) throw new Error(`Blocked by robots.txt (or robots unreadable): ${url}`);
    const res = await withRetries(url, "GET");
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.text();
  }

  /** HEAD (no referer): the status, "robots" if disallowed, or "error" if it could not be checked. */
  async function headStatus(url: string): Promise<number | "robots" | "error"> {
    try {
      if (!(await allowed(url))) return "robots";
      return (await withRetries(url, "HEAD")).status;
    } catch {
      return "error";
    }
  }

  async function fetchBuffer(url: string): Promise<Buffer> {
    if (!(await allowed(url))) throw new Error(`Blocked by robots.txt: ${url}`);
    const res = await withRetries(url, "GET");
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return Buffer.from(await res.arrayBuffer());
  }

  return { fetchText, headStatus, fetchBuffer };
}

export function createFetchHtml(opts: HttpOptions = {}): (url: string) => Promise<string> {
  return createHttp(opts).fetchText;
}
