import { describe, expect, it } from "vitest";

import { isBrowserNavigation, isLikelyBot, isPrefetch } from "./botTraffic";

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const SAFARI_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const FIREFOX =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0";

describe("isLikelyBot", () => {
  it("lets ordinary browsers through", () => {
    for (const agent of [CHROME, SAFARI_IPHONE, FIREFOX]) {
      expect(isLikelyBot(agent)).toBe(false);
    }
  });

  it("flags crawlers, AI agents, unfurlers, monitors and automation", () => {
    for (const agent of [
      null,
      "",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; GoogleOther)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
      "Mozilla/5.0 (compatible; PerplexityBot/1.0)",
      "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
      "Mozilla/5.0 (compatible; SemrushBot/7~bl)",
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "facebookexternalhit/1.1",
      "WhatsApp/2.23.20.0",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/141.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0 Mobile Safari/537.36 Chrome-Lighthouse",
      "curl/8.7.1",
      "python-requests/2.32.3",
      "python-httpx/0.27.0",
      "node-fetch/1.0 (+https://github.com/bitinn/node-fetch)",
      "undici",
      "axios/1.7.7",
      "Go-http-client/2.0",
      "okhttp/4.12.0",
      "Wget/1.24.5",
      "Scrapy/2.11.2 (+https://scrapy.org)",
      "Pingdom.com_bot_version_1.4",
      "Mozilla/5.0 (compatible; UptimeRobot/2.0)",
    ]) {
      expect(isLikelyBot(agent), String(agent)).toBe(true);
    }
  });
});

function get(headers: HeadersInit, method = "GET") {
  return new Request("https://buffaloprojects.com/go/job/x", {
    method,
    headers,
  });
}

describe("isPrefetch and isBrowserNavigation", () => {
  it("accepts a clicked link in a current browser", () => {
    expect(
      isBrowserNavigation(
        get({
          "sec-fetch-mode": "navigate",
          "sec-fetch-dest": "document",
          "sec-fetch-user": "?1",
        }),
      ),
    ).toBe(true);
  });

  it("accepts a navigation from a client without fetch metadata", () => {
    expect(isBrowserNavigation(get({}))).toBe(true);
  });

  it("rejects HEAD and every flavor of prefetch or prerender", () => {
    expect(isBrowserNavigation(get({}, "HEAD"))).toBe(false);
    for (const headers of [
      { purpose: "prefetch" },
      { "sec-purpose": "prefetch" },
      { "sec-purpose": "prefetch;prerender" },
      { "x-purpose": "preview" },
      { "x-moz": "prefetch" },
      { "next-router-prefetch": "1" },
      { rsc: "1" },
    ]) {
      expect(isPrefetch(new Headers(headers)), JSON.stringify(headers)).toBe(
        true,
      );
      expect(isBrowserNavigation(get(headers))).toBe(false);
    }
  });

  it("rejects fetch(), subresource and iframe loads", () => {
    expect(
      isBrowserNavigation(
        get({ "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" }),
      ),
    ).toBe(false);
    expect(
      isBrowserNavigation(
        get({ "sec-fetch-mode": "no-cors", "sec-fetch-dest": "image" }),
      ),
    ).toBe(false);
    expect(
      isBrowserNavigation(
        get({ "sec-fetch-mode": "navigate", "sec-fetch-dest": "iframe" }),
      ),
    ).toBe(false);
  });
});
