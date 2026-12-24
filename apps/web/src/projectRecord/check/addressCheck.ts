import "server-only";

// Check any project by its address, with no account: a site, a shop, a show's
// page or a public GitHub repository. One read, right now, of what the
// address itself shows, and the Stage that evidence supports, computed by the
// same `productState` every Project on the record uses. Nothing is stored.
//
// Every line names where it came from. Nothing here is advice: a line says
// what the address showed, never what someone should do about it.
//
// A pasted address is untrusted. Only http(s) on a public hostname is read;
// every hop of a redirect is checked again, and a name that resolves to a
// private, loopback or link-local address is refused before anything is sent.
// The connection goes to the exact address that was checked (the pinned fetch
// `fetchPublic` uses), so DNS can't answer differently in between.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { connect } from "node:tls";

import { recognizePublic, readPublicSource } from "../read/public";

import { githubRepoOf, nameFor, normalizeAddress } from "./linkAddress";
import { productState, type ProductState } from "./productState";

import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { fetchPinnedHttp } from "@/lib/http/pinnedHttpFetch";
import { timeAgo } from "@/time/ago";
import { DAY_MS } from "@/time/duration";

const USER_AGENT =
  "BuffaloProjectsCheck/1.0 (+https://buffaloprojects.com/check)";
const FETCH_TIMEOUT_MS = 8_000;
const MAX_HOPS = 3;
const MAX_HTML_BYTES = 1_000_000;
const SLOW_MS = 3_000;
const CERTIFICATE_WARN_DAYS = 14;
const CACHE_MS = 10 * 60_000;
const CACHE_LIMIT = 300;
/** Fresh checks one server runs in an hour, whoever asks: each reads a few pages elsewhere. */
const FRESH_CHECKS_PER_HOUR = 240;

/**
 * Hosts whose pages belong to a platform, not the person: a channel, a shop, a
 * profile. Their certificate, sitemap and redirects are the platform's, so a
 * check of one of their pages reports only what the page itself showed.
 */
const PLATFORM_HOSTS = new Set([
  "youtube.com",
  "instagram.com",
  "tiktok.com",
  "x.com",
  "twitter.com",
  "facebook.com",
  "linkedin.com",
  "threads.net",
  "bsky.app",
  "etsy.com",
  "indiegogo.com",
  "kickstarter.com",
  "eventbrite.com",
  "meetup.com",
  "lu.ma",
  "luma.com",
  "npmjs.com",
  "pypi.org",
  "huggingface.co",
  "substack.com",
  "medium.com",
  "podcasts.apple.com",
  "open.spotify.com",
  "bandcamp.com",
  "itch.io",
  "patreon.com",
  "gumroad.com",
  "linktr.ee",
  "behance.net",
  "dribbble.com",
  "soundcloud.com",
  "twitch.tv",
]);

/** True when the address is a page on someone else's platform. */
export function onPlatform(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^(?:www|m)\./u, "");
  for (const platform of PLATFORM_HOSTS) {
    if (host === platform || host.endsWith(`.${platform}`)) {
      return true;
    }
  }
  return false;
}

const SIGN_IN_TITLE =
  /^(?:log ?in|sign ?in|sign up)\b|\b(?:log ?in|sign ?in) (?:to|•|\||-)/iu;

const HOSTNAME =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

// Hosts that mean "a stranger can pay here". Read from the raw HTML, so a
// checkout drawn by script can be missed; the line says what was found, never
// that nothing exists. Each host must end where the address's host ends, so
// `buy.stripe.com.example.net` is not read as Stripe.
const CHECKOUT_RE =
  /https?:\/\/(?:buy\.stripe\.com|checkout\.stripe\.com|[a-z0-9-]+\.gumroad\.com|gumroad\.com\/l|[a-z0-9-]+\.lemonsqueezy\.com|checkout\.paddle\.com|(?:www\.)?paypal\.com\/(?:cgi-bin|checkoutnow|ncp)|square\.link|checkout\.square\.site|buy\.polar\.sh|polar\.sh\/checkout|[a-z0-9-]+\.myshopify\.com|(?:www\.)?etsy\.com\/(?:shop|listing))(?=[/?#"'\s<>)]|$)[^\s"'<>)]*/gi;
const PRICE_RE = /\$\s?\d{1,5}(?:\.\d{2})?/g;

export type CheckLineTone = "good" | "problem" | "fact";

/** One thing the address showed, and where it showed it. */
export interface CheckLine {
  readonly tone: CheckLineTone;
  readonly text: string;
  /** The page or API answer this line was read from. */
  readonly source: string;
}

export interface CheckedSite {
  readonly url: string;
  readonly finalUrl: string | null;
  readonly status: number | null;
  readonly ms: number | null;
  readonly title: string | null;
}

export interface CheckedRepository {
  readonly fullName: string;
  readonly url: string;
  readonly description: string | null;
  /** Null when GitHub answered for the repository but not for its commits. */
  readonly commits30d: number | null;
  readonly commitsCapped: boolean;
  readonly lastCommit: {
    readonly message: string;
    readonly at: string;
    readonly url: string;
  } | null;
  readonly pushedAt: string | null;
  readonly homepage: string | null;
}

export interface AddressCheck {
  readonly address: string;
  readonly name: string;
  readonly checkedAt: string;
  readonly stage: ProductState;
  readonly site: CheckedSite | null;
  readonly repository: CheckedRepository | null;
  readonly lines: readonly CheckLine[];
}

export type AddressCheckResult =
  | { readonly status: "checked"; readonly check: AddressCheck }
  | {
      readonly status: "refused";
      readonly reason: "unreadable" | "not-public" | "busy";
      readonly message: string;
    };

/** What a check needs from the outside world; tests pass their own. */
export interface AddressCheckDeps {
  readonly fetcher?: typeof fetch;
  /** Every address a hostname resolves to. */
  readonly resolve?: (hostname: string) => Promise<readonly string[]>;
  /** Days left on the certificate the host presents; null when unknown. */
  readonly certificateDaysLeft?: (
    hostname: string,
    address: string,
  ) => Promise<number | null>;
  readonly now?: () => Date;
  /** The fetch that connects to a given address; a test sees what it was asked. */
  readonly pinnedFetch?: typeof fetchPinnedHttp;
}

// ---------------------------------------------------------------------------
// Which addresses may be read

/** True for loopback, private, link-local, carrier-grade NAT and reserved ranges. */
export function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a = 0, b = 0] = address.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (version === 6) {
    const words = ipv6Words(address);
    if (!words) {
      return true;
    }
    const [w0 = 0, w1 = 0, w2 = 0, w3 = 0, w4 = 0, w5 = 0, w6 = 0, w7 = 0] =
      words;
    const embedded = `${w6 >> 8}.${w6 & 0xff}.${w7 >> 8}.${w7 & 0xff}`;
    const zeroHead = w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0;
    // ::/96 (unspecified, loopback, IPv4-compatible): never a public host.
    if (zeroHead && w4 === 0 && w5 === 0) {
      return true;
    }
    // ::ffff:0:0/96 (IPv4-mapped) and ::ffff:0:0:0/96 (IPv4-translated), in any spelling.
    if (
      zeroHead &&
      ((w4 === 0 && w5 === 0xffff) || (w4 === 0xffff && w5 === 0))
    ) {
      return isPrivateAddress(embedded);
    }
    // 6to4 carries an IPv4 address in its second and third words.
    if (w0 === 0x2002) {
      return isPrivateAddress(
        `${w1 >> 8}.${w1 & 0xff}.${w2 >> 8}.${w2 & 0xff}`,
      );
    }
    return (
      // NAT64 (64:ff9b::/96 and the local-use 64:ff9b:1::/48) reaches IPv4 by translation.
      (w0 === 0x64 && w1 === 0xff9b) ||
      // Discard-only 100::/64.
      (w0 === 0x100 && w1 === 0 && w2 === 0 && w3 === 0) ||
      // Teredo 2001::/32 and documentation 2001:db8::/32.
      (w0 === 0x2001 && (w1 === 0 || w1 === 0xdb8)) ||
      // Unique local fc00::/7, link-local fe80::/10, old site-local fec0::/10, multicast ff00::/8.
      (w0 & 0xfe00) === 0xfc00 ||
      (w0 & 0xffc0) === 0xfe80 ||
      (w0 & 0xffc0) === 0xfec0 ||
      (w0 & 0xff00) === 0xff00
    );
  }
  return true;
}

/** An IPv6 address as its eight 16-bit words, whatever its spelling; null when unreadable. */
function ipv6Words(address: string): number[] | null {
  let text = address.toLowerCase().replace(/%.*$/u, "");
  const dotted = text.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/u);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(2).map(Number) as [
      number,
      number,
      number,
      number,
    ];
    if ([a, b, c, d].some((part) => part > 255)) {
      return null;
    }
    text = `${dotted[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) {
    return null;
  }
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) {
    return null;
  }
  const words = [...head, ...Array<string>(fill).fill("0"), ...tail].map(
    (word) => (/^[0-9a-f]{1,4}$/u.test(word) ? Number.parseInt(word, 16) : NaN),
  );
  return words.length === 8 && words.every((word) => !Number.isNaN(word))
    ? words
    : null;
}

/** An http(s) address on a public-looking hostname: never an IP, a port or a login. */
export function readableUrl(value: string, base?: string): URL | null {
  try {
    const url = new URL(value, base);
    const host = url.hostname;
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password &&
      !url.port &&
      HOSTNAME.test(host) &&
      !/^[\d.]+$/.test(host) &&
      !/(^localhost$|\.localhost$|\.local$|\.internal$|\.home\.arpa$)/i.test(
        host,
      )
      ? url
      : null;
  } catch {
    return null;
  }
}

async function defaultResolve(hostname: string): Promise<readonly string[]> {
  const found = await lookup(hostname, { all: true, verbatim: true });
  return found.map((entry) => entry.address);
}

/** The first public address a hostname resolves to; null when any is private. */
async function publicAddressFor(
  hostname: string,
  resolve: (hostname: string) => Promise<readonly string[]>,
): Promise<string | null> {
  const addresses = await resolve(hostname).catch(() => []);
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    return null;
  }
  return addresses[0]!;
}

/** One request to `url`, connected to `address`, the public address its host was checked to resolve to. */
type FetchAt = (
  url: URL,
  init: RequestInit,
  address: string,
) => Promise<Response>;

/** The pinned fetch: no second DNS lookup between the check and the connection. */
const pinnedAt =
  (pinned: typeof fetchPinnedHttp): FetchAt =>
  (url, init, address) =>
    pinned(url.href, {
      headers: init.headers,
      signal: init.signal,
      redirect: "manual",
      resolvedAddress: { address, family: isIP(address) === 6 ? 6 : 4 },
    });

type SiteDeps = Required<AddressCheckDeps> & { readonly fetchAt: FetchAt };

interface Read {
  readonly response: Response;
  readonly url: URL;
  /** The public address the final hop's host resolved to. */
  readonly address: string;
}

/**
 * Fetch an address, following at most a few redirects by hand and checking
 * every hop's host again. Null when a hop is not public or nothing answers.
 */
async function guardedRead(
  start: URL,
  deps: Pick<SiteDeps, "fetchAt" | "resolve">,
  init: { readonly follow?: boolean } = {},
): Promise<Read | { readonly error: string }> {
  let url: URL | null = start;
  for (let hop = 0; url && hop <= MAX_HOPS; hop += 1) {
    const address = await publicAddressFor(url.hostname, deps.resolve);
    if (!address) {
      return { error: `${url.hostname} isn’t a public address` };
    }
    let response: Response;
    try {
      response = await deps.fetchAt(
        url,
        {
          redirect: "manual",
          headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*" },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        },
        address,
      );
    } catch (error) {
      return {
        error: describeFetchError(error instanceof Error ? error : null),
      };
    }
    const next = response.headers.get("Location");
    if (
      init.follow !== false &&
      response.status >= 300 &&
      response.status < 400 &&
      next
    ) {
      url = readableUrl(next, url.href);
      if (!url) {
        return { error: "it redirects somewhere that isn’t public" };
      }
      continue;
    }
    return { response, url, address };
  }
  return { error: "too many redirects" };
}

function describeFetchError(error: Error | null): string {
  if (!error) {
    return "no answer";
  }
  if (error.name === "TimeoutError" || error.name === "AbortError") {
    return `no answer in ${FETCH_TIMEOUT_MS / 1000} seconds`;
  }
  const { cause } = error;
  const code =
    cause instanceof Object && "code" in cause ? String(cause.code) : "";
  if (code === "ENOTFOUND") {
    return "the name doesn’t resolve";
  }
  if (code === "ECONNREFUSED") {
    return "the connection was refused";
  }
  if (/CERT|SSL|TLS/i.test(code)) {
    return "its certificate isn’t valid";
  }
  return "no answer";
}

async function textOf(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  while (bytes < MAX_HTML_BYTES) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    bytes += value.byteLength;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => undefined);
  return text;
}

function defaultCertificateDaysLeft(
  hostname: string,
  address: string,
): Promise<number | null> {
  return new Promise((resolve) => {
    const socket = connect(
      { host: address, port: 443, servername: hostname, timeout: 6_000 },
      () => {
        const validTo = socket.getPeerCertificate()?.valid_to;
        socket.end();
        resolve(
          validTo
            ? Math.floor((Date.parse(validTo) - Date.now()) / DAY_MS)
            : null,
        );
      },
    );
    socket.on("error", () => resolve(null));
    socket.on("timeout", () => {
      socket.destroy();
      resolve(null);
    });
  });
}

// ---------------------------------------------------------------------------
// What a page shows

export interface PageSignals {
  readonly title: string | null;
  readonly description: string | null;
  readonly picture: boolean;
  readonly checkout: readonly string[];
  readonly price: string | null;
}

function metaContent(html: string, key: string): string | null {
  for (const pattern of [
    new RegExp(
      `<meta[^>]+(?:name|property)=["']${key}["'][^>]*content=["']([^"']*)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${key}["']`,
      "i",
    ),
  ]) {
    const value = html.match(pattern)?.[1]?.trim();
    if (value) {
      return value;
    }
  }
  return null;
}

function visibleText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  ).replace(/\s+/g, " ");
}

/** Title, description, preview picture, a price and checkout links, as the HTML has them. */
export function pageSignals(html: string): PageSignals {
  const rawTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = rawTitle
    ? decodeHtmlEntities(rawTitle).replace(/\s+/g, " ").trim().slice(0, 160)
    : "";
  const price =
    [...visibleText(html).matchAll(PRICE_RE)]
      .map((match) => match[0].replace(/\s+/g, ""))
      .find((text) => Number(text.replace(/[^\d.]/g, "")) > 0) ?? null;
  const checkout = [
    ...new Set(
      (html.match(CHECKOUT_RE) ?? []).map((link) => {
        try {
          return new URL(link).hostname;
        } catch {
          return link;
        }
      }),
    ),
  ].slice(0, 3);
  const description =
    metaContent(html, "description") ?? metaContent(html, "og:description");
  return {
    title: title || null,
    description: description
      ? decodeHtmlEntities(description).slice(0, 300)
      : null,
    picture: metaContent(html, "og:image") !== null,
    checkout,
    price,
  };
}

// ---------------------------------------------------------------------------
// A public GitHub repository

interface RepoAnswer {
  readonly full_name?: string;
  readonly html_url?: string;
  readonly description?: string | null;
  readonly homepage?: string | null;
  readonly pushed_at?: string | null;
  readonly private?: boolean;
}

interface CommitAnswer {
  readonly sha?: string;
  readonly html_url?: string;
  readonly commit?: {
    readonly message?: string;
    readonly author?: { readonly date?: string } | null;
  };
}

type RepositoryRead =
  | { readonly status: "read"; readonly repository: CheckedRepository }
  | { readonly status: "missing" | "limited" | "failed" };

async function readRepository(
  owner: string,
  repo: string,
  fetcher: typeof fetch,
  now: Date,
): Promise<RepositoryRead> {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const since = new Date(now.getTime() - 30 * DAY_MS).toISOString();
  try {
    const [repoResponse, commitsResponse] = await Promise.all([
      fetcher(base, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }),
      fetcher(`${base}/commits?since=${since}&per_page=100`, {
        headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }),
    ]);
    if (repoResponse.status === 404) {
      return { status: "missing" };
    }
    if (repoResponse.status === 403 || repoResponse.status === 429) {
      return { status: "limited" };
    }
    if (!repoResponse.ok) {
      return { status: "failed" };
    }
    // SAFETY: the documented shape of GitHub's repository answer; every field
    // is read optionally below, so a missing one reads as "not stated".
    const answer = (await repoResponse.json()) as RepoAnswer;
    if (answer.private) {
      return { status: "missing" };
    }
    // An empty repository answers 409; it has no commits to read. Any other
    // failure means the history is unknown, never that it is empty.
    // SAFETY: GitHub's documented list-commits shape, read optionally.
    const commits: unknown = commitsResponse.ok
      ? ((await commitsResponse.json()) as CommitAnswer[])
      : commitsResponse.status === 409
        ? []
        : null;
    const list: CommitAnswer[] = Array.isArray(commits)
      ? (commits as CommitAnswer[])
      : [];
    const historyRead = Array.isArray(commits);
    const latest = list[0];
    const homepage = answer.homepage?.trim()
      ? (readableUrl(
          /^https?:\/\//i.test(answer.homepage.trim())
            ? answer.homepage.trim()
            : `https://${answer.homepage.trim()}`,
        )?.href ?? null)
      : null;
    return {
      status: "read",
      repository: {
        fullName: answer.full_name ?? `${owner}/${repo}`,
        url: answer.html_url ?? `https://github.com/${owner}/${repo}`,
        description: answer.description?.slice(0, 300) ?? null,
        commits30d: historyRead ? list.length : null,
        commitsCapped: list.length >= 100,
        lastCommit:
          latest?.commit?.author?.date && latest.html_url
            ? {
                message: (latest.commit.message ?? "")
                  .split("\n")[0]!
                  .slice(0, 140),
                at: latest.commit.author.date,
                url: latest.html_url,
              }
            : null,
        pushedAt: answer.pushed_at ?? null,
        homepage:
          homepage && !/^(www\.)?github\.com$/i.test(new URL(homepage).hostname)
            ? homepage
            : null,
      },
    };
  } catch {
    return { status: "failed" };
  }
}

// ---------------------------------------------------------------------------
// A site

interface SiteRead {
  readonly site: CheckedSite;
  readonly lines: CheckLine[];
}

/** A sign-in or bot wall: the page is there, it just won't be read. */
function isWall(status: number): boolean {
  return status === 401 || status === 403 || status === 429;
}

async function readSite(
  url: URL,
  deps: SiteDeps,
  platform = false,
): Promise<SiteRead> {
  const lines: CheckLine[] = [];
  const started = Date.now();
  const read = await guardedRead(url, deps);
  if ("error" in read) {
    lines.push({
      tone: "problem",
      text: `${url.hostname} didn’t answer: ${read.error}`,
      source: url.href,
    });
    return {
      site: {
        url: url.href,
        finalUrl: null,
        status: null,
        ms: null,
        title: null,
      },
      lines,
    };
  }
  const ms = Date.now() - started;
  const { response, address } = read;
  const finalUrl = read.url.href;
  const status = response.status;
  const wall = isWall(status);
  if (status < 400) {
    lines.push({
      tone: ms > SLOW_MS ? "problem" : "good",
      text:
        ms > SLOW_MS
          ? `Answers ${status}, but took ${(ms / 1000).toFixed(1)} seconds`
          : `Answers ${status} in ${ms} ms`,
      source: finalUrl,
    });
  } else if (wall) {
    lines.push({
      tone: "fact",
      text: `Answers ${status}: a sign-in or bot wall, so the page is there but couldn’t be read`,
      source: finalUrl,
    });
  } else {
    lines.push({
      tone: "problem",
      text: `Answers ${status}, so visitors see an error`,
      source: finalUrl,
    });
  }

  const html =
    status < 400 && /html/i.test(response.headers.get("Content-Type") ?? "")
      ? await textOf(response).catch(() => "")
      : (await response.body?.cancel().catch(() => undefined), "");
  const page = html ? pageSignals(html) : null;

  if (platform) {
    // The platform's certificate, sitemap and meta tags aren't the person's.
    const title = page?.title ?? null;
    if (title && SIGN_IN_TITLE.test(title)) {
      lines.push({
        tone: "fact",
        text: `${read.url.hostname} shows strangers a sign-in page here, so what the page holds couldn’t be read`,
        source: finalUrl,
      });
    } else if (title) {
      lines.push({ tone: "fact", text: `Titled “${title}”`, source: finalUrl });
    }
    if (page && page.checkout.length > 0) {
      lines.push({
        tone: "good",
        text: `Takes payment through ${page.checkout.join(", ")}`,
        source: finalUrl,
      });
    }
    return {
      site: {
        url: url.href,
        finalUrl,
        status,
        ms,
        title: title && !SIGN_IN_TITLE.test(title) ? title : null,
      },
      lines,
    };
  }

  const httpsUrl = read.url.protocol === "https:" ? read.url : null;
  const [certificate, redirect, sitemap] = await Promise.all([
    httpsUrl
      ? deps.certificateDaysLeft(httpsUrl.hostname, address)
      : Promise.resolve(null),
    guardedRead(new URL(`http://${url.host}${url.pathname}`), deps, {
      follow: false,
    }).then((answer) =>
      "error" in answer
        ? null
        : (answer.response.body?.cancel().catch(() => undefined),
          (answer.response.headers.get("Location") ?? "").startsWith(
            "https://",
          )),
    ),
    guardedRead(new URL("/sitemap.xml", finalUrl), deps).then((answer) =>
      "error" in answer
        ? null
        : (answer.response.body?.cancel().catch(() => undefined),
          answer.response.ok),
    ),
  ]);

  if (!httpsUrl) {
    lines.push({
      tone: "problem",
      text: "Served over plain http, so browsers mark it not secure",
      source: finalUrl,
    });
  } else if (certificate !== null) {
    lines.push(
      certificate < 0
        ? {
            tone: "problem",
            text: "Its certificate has expired",
            source: httpsUrl.origin,
          }
        : {
            tone: certificate < CERTIFICATE_WARN_DAYS ? "problem" : "good",
            text: `Certificate good for ${certificate} more ${certificate === 1 ? "day" : "days"}`,
            source: httpsUrl.origin,
          },
    );
  }
  if (httpsUrl && redirect === false) {
    lines.push({
      tone: "problem",
      text: "http:// doesn’t send people on to https://",
      source: `http://${url.host}${url.pathname}`,
    });
  }

  if (page) {
    lines.push(
      page.title
        ? { tone: "fact", text: `Titled “${page.title}”`, source: finalUrl }
        : {
            tone: "problem",
            text: "No page title, so tabs and search results show only the address",
            source: finalUrl,
          },
    );
    if (!page.description) {
      lines.push({
        tone: "problem",
        text: "No description, so search results and shared links say nothing about it",
        source: finalUrl,
      });
    }
    if (!page.picture) {
      lines.push({
        tone: "fact",
        text: "No preview picture, so a shared link shows no image",
        source: finalUrl,
      });
    }
    if (page.checkout.length > 0) {
      lines.push({
        tone: "good",
        text: `Takes payment through ${page.checkout.join(", ")}`,
        source: finalUrl,
      });
    } else if (page.price) {
      lines.push({
        tone: "fact",
        text: `Shows a price (${page.price}); no checkout link in the page itself`,
        source: finalUrl,
      });
    }
  }
  if (sitemap === true) {
    lines.push({
      tone: "good",
      text: "Has a sitemap for search engines",
      source: new URL("/sitemap.xml", finalUrl).href,
    });
  } else if (sitemap === false) {
    lines.push({
      tone: "fact",
      text: "No sitemap at /sitemap.xml",
      source: new URL("/sitemap.xml", finalUrl).href,
    });
  }

  return {
    site: { url: url.href, finalUrl, status, ms, title: page?.title ?? null },
    lines,
  };
}

// ---------------------------------------------------------------------------
// The check

const cache = new Map<string, { at: number; result: AddressCheckResult }>();

/** A repeated check of the same address inside ten minutes reads the first. */
function cached(key: string, nowMs: number): AddressCheckResult | null {
  const hit = cache.get(key);
  if (!hit || nowMs - hit.at > CACHE_MS) {
    cache.delete(key);
    return null;
  }
  return hit.result;
}

function remember(key: string, nowMs: number, result: AddressCheckResult) {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  cache.set(key, { at: nowMs, result });
}

let budget = { hourStartedAt: 0, used: 0 };

/** True while this server has fresh checks left this hour. */
function spend(nowMs: number): boolean {
  if (nowMs - budget.hourStartedAt >= 3_600_000) {
    budget = { hourStartedAt: nowMs, used: 0 };
  }
  if (budget.used >= FRESH_CHECKS_PER_HOUR) {
    return false;
  }
  budget.used += 1;
  return true;
}

/** Clears remembered checks and the hourly budget; tests only. */
export function forgetAddressChecks(): void {
  cache.clear();
  budget = { hourStartedAt: 0, used: 0 };
}

/** The address a pasted line stands for, as the check will read it; null when unreadable. */
/** A package named the way people say it: "npm zod", "pypi:requests". */
const PACKAGE_NAME = /^(npm|pypi)[\s:]+(@?[\w.-]+(?:\/[\w.-]+)?)$/iu;

function packagePage(input: string): string | null {
  const [, registry, name] = PACKAGE_NAME.exec(input) ?? [];
  if (!registry || !name) {
    return null;
  }
  return registry.toLowerCase() === "npm"
    ? `https://www.npmjs.com/package/${name}`
    : `https://pypi.org/project/${name}/`;
}

export function checkableAddress(input: string): URL | null {
  const trimmed = packagePage(input.trim()) ?? input.trim();
  if (!trimmed || trimmed.length > 500) {
    return null;
  }
  const explicitHttp = /^http:\/\//i.test(trimmed);
  const url = normalizeAddress(trimmed);
  if (!url) {
    return null;
  }
  if (explicitHttp) {
    url.protocol = "http:";
  }
  return readableUrl(url.href);
}

/**
 * Check one address now. A GitHub repository is read from GitHub's public
 * API, and its homepage, when it names one, is checked as its site.
 */
export async function checkAddress(
  input: string,
  options: AddressCheckDeps = {},
): Promise<AddressCheckResult> {
  const { fetcher } = options;
  const deps: SiteDeps = {
    // GitHub's API, a fixed public host; a pasted address goes through fetchAt.
    fetcher: fetcher ?? fetch,
    // A test's own fetcher answers in place of the network.
    fetchAt: fetcher
      ? (url, init) => fetcher(url, init)
      : pinnedAt(options.pinnedFetch ?? fetchPinnedHttp),
    pinnedFetch: options.pinnedFetch ?? fetchPinnedHttp,
    resolve: options.resolve ?? defaultResolve,
    certificateDaysLeft:
      options.certificateDaysLeft ?? defaultCertificateDaysLeft,
    now: options.now ?? (() => new Date()),
  };
  const url = checkableAddress(input);
  if (!url) {
    return {
      status: "refused",
      reason: "unreadable",
      message:
        "That doesn’t read as a web address. Paste the address of a site, a shop page or a public GitHub repository. For a package, its registry page, or “npm name”.",
    };
  }
  const now = deps.now();
  // URL parsing already lowercases the host; a path or query keeps its case.
  const key = url.href;
  const hit = cached(key, now.getTime());
  if (hit) {
    return hit;
  }
  if (!spend(now.getTime())) {
    return {
      status: "refused",
      reason: "busy",
      message:
        "A lot of checks are running right now. Try again in a few minutes.",
    };
  }
  const resolved = await deps.resolve(url.hostname).catch(() => []);
  if (resolved.length === 0) {
    return {
      status: "refused",
      reason: "not-public",
      message: `Nothing answers at ${url.hostname}: the name doesn’t exist, or isn’t pointed anywhere yet.`,
    };
  }
  if (resolved.some(isPrivateAddress)) {
    return {
      status: "refused",
      reason: "not-public",
      message: `${url.hostname} points inside a private network, so there is nothing public to check.`,
    };
  }

  const lines: CheckLine[] = [];
  const repoRef = githubRepoOf(url);
  let repository: CheckedRepository | null = null;
  let siteUrl: URL | null = repoRef ? null : url;

  if (repoRef) {
    const read = await readRepository(
      repoRef.owner,
      repoRef.repo,
      deps.fetcher,
      now,
    );
    const repoPage = `https://github.com/${repoRef.owner}/${repoRef.repo}`;
    if (read.status === "read") {
      repository = read.repository;
      const { commits30d, commitsCapped, lastCommit } = repository;
      lines.push(
        commits30d === null
          ? {
              tone: "problem",
              text: "GitHub didn’t return the commit history just now, so recent commits aren’t known",
              source: `${repository.url}/commits`,
            }
          : {
              tone: commits30d > 0 ? "good" : "fact",
              text:
                commits30d > 0
                  ? `${commitsCapped ? "100 or more" : commits30d} ${commits30d === 1 ? "commit" : "commits"} in the last 30 days`
                  : "No commits in the last 30 days",
              source: `${repository.url}/commits`,
            },
      );
      if (lastCommit) {
        lines.push({
          tone: "fact",
          text: `Last commit ${timeAgo(lastCommit.at, now.getTime(), "short")}: “${lastCommit.message}”`,
          source: lastCommit.url,
        });
      }
      if (repository.homepage) {
        siteUrl = readableUrl(repository.homepage);
      } else {
        lines.push({
          tone: "fact",
          text: "The repository names no website, so there was no live address to check",
          source: repository.url,
        });
      }
    } else {
      lines.push({
        tone: "problem",
        text:
          read.status === "missing"
            ? "GitHub shows no public repository here"
            : read.status === "limited"
              ? "GitHub is limiting how often it can be read right now; try again in a few minutes"
              : "GitHub didn’t answer",
        source: repoPage,
      });
    }
  }

  // A channel, feed, package, shop or events page is read from its own
  // service, the same reader a kept Project uses.
  const known = repoRef ? null : recognizePublic(url);
  let published: { count30d: number; latestAt: string | null } | null = null;
  if (known?.reader) {
    const read = await readPublicSource(
      known.reader,
      { id: "check", url: known.ref, label: known.label },
      options.fetcher
        ? {
            now,
            fetcher: (target: string, init: RequestInit) =>
              deps.fetcher(target, init).catch(() => null),
          }
        : { now },
    ).catch(() => null);
    if (read) {
      for (const line of read.lines) {
        lines.push({ tone: "fact", text: line.text, source: line.source });
      }
      for (const measure of read.measures) {
        const value = measure.value.toLocaleString("en-US");
        // A reader's own line often already states the number.
        if (read.lines.some((line) => line.text.includes(value))) {
          continue;
        }
        lines.push({
          tone: "fact",
          text: `${measure.name}: ${value}`,
          source: known.ref,
        });
      }
      const times = read.events
        .flatMap((event) => (event.at ? [event.at] : []))
        .sort()
        .reverse();
      const monthAgo = now.getTime() - 30 * DAY_MS;
      published = {
        count30d: times.filter((at) => Date.parse(at) >= monthAgo).length,
        latestAt: times[0] ?? null,
      };
    } else {
      lines.push({
        tone: "fact",
        text: `What ${known.service} published couldn’t be read just now: it didn’t answer as its public pages do, or its rules don’t allow automated readers`,
        source: known.ref,
      });
    }
  } else if (known) {
    lines.push({
      tone: "fact",
      text: `${known.service} refuses automated reads, so only whether the page answers was checked`,
      source: known.ref,
    });
  }

  let site: CheckedSite | null = null;
  if (siteUrl) {
    const read = await readSite(siteUrl, deps, onPlatform(siteUrl));
    site = read.site;
    // Its own service already answered (a registry, a feed), so a bot wall
    // on the page a person opens says nothing more: npm's page answers 403
    // to every reader while the registry reads fine.
    lines.push(
      ...(published && site?.status != null && isWall(site.status)
        ? read.lines.filter((line) => !line.text.includes("bot wall"))
        : read.lines),
    );
  }
  const readFromService =
    known !== null &&
    published !== null &&
    site?.status != null &&
    isWall(site.status);

  const checkedAt = now.toISOString();
  const stage = productState({
    nowMs: now.getTime(),
    hasRepo: repository !== null,
    address: site?.url ?? null,
    siteStatus: site?.status ?? null,
    siteCheckedAt: site ? checkedAt : null,
    deploy: null,
    // What a channel or package put out counts as work, as on a kept Project.
    commits30d: repository?.commits30d ?? published?.count30d ?? 0,
    lastCommitAt: repository?.lastCommit?.at ?? published?.latestAt ?? null,
    pushedAt: repository?.pushedAt ?? published?.latestAt ?? null,
    opens: [],
    answers: [],
    checks: [],
  });

  const proof =
    known && published?.latestAt
      ? `published on ${known.service}, latest ${published.latestAt.slice(0, 10)}`
      : `published on ${known?.service ?? "its service"}`;
  const result: AddressCheckResult = {
    status: "checked",
    check: {
      address: url.href,
      name: repoRef
        ? repoRef.repo
        : // A package or channel behind a wall has no title to read: its own name, never the host's.
          readFromService
          ? known.label
          : nameFor(url, site?.title ?? ""),
      checkedAt,
      stage: readFromService
        ? { ...stage, proof, line: `${stage.word} · ${proof}` }
        : stage,
      site,
      repository,
      lines: orderLines(lines),
    },
  };
  remember(key, now.getTime(), result);
  return result;
}

/** Problems first; everything else keeps the order it was read in. */
const TONE_ORDER: Record<CheckLineTone, number> = {
  problem: 0,
  good: 1,
  fact: 1,
};

function orderLines(lines: readonly CheckLine[]): CheckLine[] {
  return [...lines].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
}
