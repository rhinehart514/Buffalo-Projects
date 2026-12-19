// Measurement (outbound click counts, search demand) counts people. These
// checks decide whether a request is worth counting; they never decide
// whether it is served.

/**
 * Crawlers, link unfurlers, monitors, HTTP libraries and browser automation.
 * Matched against the whole user agent, case-insensitively.
 */
const BOT_USER_AGENT = new RegExp(
  [
    // Generic self-descriptions.
    "bot\\b",
    "bot/",
    "crawl",
    "spider",
    "slurp",
    "scraper",
    "archiver",
    "preview",
    "fetcher",
    "validator",
    "checker",
    "monitor",
    "uptime",
    "scan",
    // Named crawlers that do not say "bot".
    "googleother",
    "google-inspectiontool",
    "google-extended",
    "storebot",
    "feedfetcher",
    "mediapartners",
    "adsbot",
    "bingpreview",
    "yandex",
    "baiduspider",
    "bytespider",
    "petalbot",
    "ahrefs",
    "semrush",
    "mj12",
    "dotbot",
    "seznam",
    "sogou",
    "exabot",
    "duckduckgo",
    "applebot",
    "amazonbot",
    "gptbot",
    "chatgpt-user",
    "oai-searchbot",
    "claudebot",
    "claude-user",
    "claude-web",
    "anthropic",
    "perplexity",
    "ccbot",
    "cohere",
    "diffbot",
    "meta-externalagent",
    "facebookexternalhit",
    "facebookcatalog",
    "twitterbot",
    "linkedinbot",
    "slackbot",
    "slack-imgproxy",
    "discordbot",
    "telegrambot",
    "whatsapp",
    "skypeuripreview",
    "embedly",
    "iframely",
    "pinterest",
    "redditbot",
    "ia_archiver",
    // Performance and uptime tools.
    "lighthouse",
    "pagespeed",
    "gtmetrix",
    "pingdom",
    "statuscake",
    "datadog",
    "newrelic",
    "site24x7",
    "vercel-screenshot",
    "vercel-favicon",
    // Headless and automated browsers.
    "headless",
    "phantomjs",
    "puppeteer",
    "playwright",
    "selenium",
    "webdriver",
    "electron/",
    // HTTP libraries and command-line clients.
    "curl",
    "wget",
    "httpie",
    "python",
    "aiohttp",
    "httpx",
    "scrapy",
    "go-http-client",
    "node-fetch",
    "undici",
    "axios",
    "got \\(",
    "okhttp",
    "java/",
    "apache-httpclient",
    "httpclient",
    "libwww",
    "lwp::",
    "ruby",
    "php/",
    "guzzle",
    "postman",
    "insomnia",
    "dart:io",
    "deno/",
    "bun/",
  ].join("|"),
  "i",
);

/** A browser engine token; real navigations carry one. */
const BROWSER_ENGINE = /mozilla\/5\.0/i;

/**
 * True for an absent, non-browser, or self-identified automated user agent.
 * Such requests are served as usual but not counted.
 */
export function isLikelyBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) {
    return true;
  }
  return BOT_USER_AGENT.test(userAgent) || !BROWSER_ENGINE.test(userAgent);
}

/** What App Hosting hands the app in place of every caller's user agent. */
const HOSTED_USER_AGENT = "Google";

/**
 * `isLikelyBot` for a request on the server. Behind App Hosting the user
 * agent is always "Google", which names nobody, so there the fetch-metadata
 * header decides: every current browser sends Sec-Fetch-Mode on every
 * request, and crawlers and HTTP libraries don't. Anywhere the real user
 * agent arrives, it decides as before.
 */
export function isLikelyBotRequest(headers: Headers): boolean {
  const userAgent = headers.get("user-agent");
  return userAgent === HOSTED_USER_AGENT
    ? !headers.has("sec-fetch-mode")
    : isLikelyBot(userAgent);
}

/**
 * Speculative loads: Next.js router prefetches, `<link rel=prefetch>`,
 * Chrome prerender and Speculation Rules, Firefox prefetch, and Safari's
 * link previews. None of them is a person following a link.
 */
export function isPrefetch(headers: Headers): boolean {
  const purpose = [
    headers.get("purpose"),
    headers.get("sec-purpose"),
    headers.get("x-purpose"),
    headers.get("x-moz"),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return (
    /prefetch|prerender|preview/u.test(purpose) ||
    headers.has("next-router-prefetch") ||
    headers.get("rsc") === "1"
  );
}

/**
 * A plausible top-level browser navigation. Fetch-metadata headers are
 * trusted where a browser sends them (every current engine does for
 * navigations); where they are absent the request is not rejected on that
 * basis alone.
 */
export function isBrowserNavigation(request: Request): boolean {
  if (request.method !== "GET") {
    return false;
  }
  const { headers } = request;
  if (isPrefetch(headers)) {
    return false;
  }
  const mode = headers.get("sec-fetch-mode");
  if (mode !== null && mode !== "navigate") {
    return false;
  }
  const dest = headers.get("sec-fetch-dest");
  if (dest !== null && dest !== "document") {
    return false;
  }
  return true;
}
