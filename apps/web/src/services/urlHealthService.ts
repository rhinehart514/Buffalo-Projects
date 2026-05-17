// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// URL HEALTH SERVICE
// Pure checkUrl probe + helpers. Cron uses this to re-verify every URL on
// a published milestone and project page.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const TIMEOUT_MS = 10_000;

export type UrlStatus = "live" | "down" | "unknown";

export interface UrlCheckResult {
  status: UrlStatus;
  httpStatus?: number;
  latencyMs: number;
  finalUrl: string;
  error?: string;
}

export async function checkUrl(url: string): Promise<UrlCheckResult> {
  const start = Date.now();
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      status: "unknown",
      latencyMs: 0,
      finalUrl: url,
      error: "invalid-url",
    };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      status: "unknown",
      latencyMs: 0,
      finalUrl: url,
      error: `bad-scheme:${parsed.protocol}`,
    };
  }

  // HEAD first.
  const head = await probe(url, "HEAD", start);
  if (head.httpStatus === 405 || head.httpStatus === 501) {
    return probe(url, "GET", start);
  }
  return head;
}

async function probe(
  url: string,
  method: "HEAD" | "GET",
  startedAt: number,
): Promise<UrlCheckResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      redirect: "follow",
      headers: {
        "User-Agent": "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)",
        ...(method === "GET" ? { Range: "bytes=0-1023" } : {}),
      },
      signal: controller.signal,
    });
    const status = classify(res.status);
    return {
      status,
      httpStatus: res.status,
      latencyMs: Date.now() - startedAt,
      finalUrl: res.url,
    };
  } catch (err) {
    return {
      status: "down",
      latencyMs: Date.now() - startedAt,
      finalUrl: url,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

function classify(httpStatus: number): UrlStatus {
  if (httpStatus >= 200 && httpStatus < 400) {
    return "live";
  }
  if (httpStatus === 429) {
    return "unknown";
  } // rate-limited, inconclusive
  return "down";
}

/**
 * In-memory per-host rate limiter. Runs in a single cron invocation so
 * per-host state lives for the duration of the run only.
 */
export class PerHostLimiter {
  private last = new Map<string, number>();
  constructor(private minGapMs: number = 5000) {}
  async waitFor(host: string): Promise<void> {
    const prev = this.last.get(host) ?? 0;
    const wait = prev + this.minGapMs - Date.now();
    if (wait > 0) {
      await new Promise((r) => setTimeout(r, wait));
    }
    this.last.set(host, Date.now());
  }
}

export function registrableDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}
