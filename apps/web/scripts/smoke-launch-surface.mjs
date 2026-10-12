#!/usr/bin/env node

import { chromium, expect } from "@playwright/test";

const baseUrl = (process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const delayMs = Number.parseInt(process.env.SMOKE_DELAY_MS ?? "0", 10);
const skipSitemap = process.env.SMOKE_SKIP_SITEMAP === "1";
// Match the deployed intake flag explicitly when the working room is paused.
const cohortInterestEnabled = process.env.COHORT_INTEREST_ENABLED !== "false";

const checks = [
  {
    name: "Community Commons alpha access",
    path: "/datatest",
    status: 200,
    includes: ["Community Commons", 'id="commons-password"'],
  },
  {
    name: "Community Commons data requires its private session",
    path: "/datatest/api/people",
    status: 401,
    includes: ["Enter the password to continue."],
  },
  {
    name: "home",
    path: "/",
    status: 200,
    includes: ["Buffalo Projects | Startup Community, Jobs &amp; Events"],
  },
  {
    name: "Open Cohort",
    path: "/open-cohort",
    status: 200,
    includes: [
      "Find your people.",
      "Cohorts start October 13, 2026",
      "meet Tuesdays, 6–9 pm",
      "Participation will be confirmed separately.",
      ...(cohortInterestEnabled
        ? ["Which cohort interests you?", 'name="email"', "Sign up"]
        : [
            "Signup is temporarily unavailable.",
            "We are not accepting new signups while confirmation email is unavailable.",
          ]),
    ],
    excludes: cohortInterestEnabled
      ? ["Signup is temporarily unavailable."]
      : ['name="email"', "Sign up"],
  },
  {
    name: "October 13 cohort night",
    path: "/cohorts/october-13",
    status: 200,
    includes: [
      "Every Tuesday,",
      "Upcoming Tuesdays",
      "come build.",
      "/cohorts/october-13/calendar.ics",
    ],
  },
  {
    name: "October 13 essay",
    path: "/cohorts/october-13/why",
    status: 200,
    includes: [
      "What exists on Wednesday",
      "I was born in Buffalo in 2003.",
      "/cohorts/interest",
    ],
  },
  {
    name: "October 13 calendar feed",
    path: "/cohorts/october-13/calendar.ics",
    status: 200,
    includes: ["BEGIN:VCALENDAR", "RRULE:FREQ=WEEKLY;BYDAY=TU"],
  },
  {
    name: "retired targets route is gone",
    path: "/targets",
    init: { redirect: "manual" },
    status: 404,
    includes: [],
  },
  {
    name: "bare join redirects to public cohort information",
    path: "/join",
    init: { redirect: "manual" },
    status: 307,
    redirectTo: "/open-cohort",
    includes: [],
  },
  {
    name: "explicit account handoff remains available",
    path: "/join?start=account",
    init: { redirect: "manual" },
    status: 200,
    includes: ["Account handoff", "Preparing your account"],
  },
  {
    name: "Buffalo calendar",
    path: "/events",
    status: 200,
    includes: ["Buffalo Events, Networking &amp; Workshops | Buffalo Projects"],
  },
  {
    name: "Buffalo jobs",
    path: "/jobs",
    status: 200,
    includes: [
      "Buffalo NY Jobs &amp; Western New York Careers | Buffalo Projects",
    ],
  },
  {
    name: "Organizations",
    path: "/organizations",
    status: 200,
    includes: [
      "Organizations in Buffalo",
      "Find an organization",
      'aria-labelledby="directory-title"',
    ],
  },
  {
    name: "Spaces",
    path: "/spaces",
    status: 200,
    includes: ["Spaces in Buffalo", "Explore 469 Franklin"],
  },
  {
    name: "469 Franklin",
    path: "/spaces/469-franklin",
    status: 200,
    includes: ["469 Franklin", 'href="https://469franklin.com/"'],
  },
  {
    name: "management requires sign-in",
    path: "/manage",
    init: { redirect: "manual" },
    status: 307,
    redirectTo: "/signin?redirect=%2Fmanage&source=middleware",
    includes: [],
  },
  {
    name: "management sign-in",
    path: "/signin?redirect=%2Fmanage",
    status: 200,
    includes: ["Sign in to manage.", 'type="email"', 'type="password"'],
  },
];

const sitemapExclusions = [
  "/programs",
  "/programs/example",
  "/join",
  "/apply",
  "/signup",
  "/signin",
];
let failed = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function bodyText(response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

for (const check of checks) {
  let response;
  try {
    response = await fetch(`${baseUrl}${check.path}`, {
      ...check.init,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    console.log(`FAIL ${check.name}: ${error.message}`);
    failed = true;
    continue;
  }
  const text = await bodyText(response);
  const haystack = `${response.headers.get("location") ?? ""}\n${text}`;
  const statusOk = response.status === check.status;

  console.log(
    `${statusOk ? "PASS" : "FAIL"} ${check.name}: ${response.status}`,
  );
  failed ||= !statusOk;

  if (check.redirectTo) {
    const location = response.headers.get("location");
    const redirectOk =
      location !== null &&
      new URL(location, baseUrl).href ===
        new URL(check.redirectTo, baseUrl).href;
    console.log(
      `${redirectOk ? "PASS" : "FAIL"} ${check.name} redirects to ${check.redirectTo}`,
    );
    failed ||= !redirectOk;
  }

  if (response.status === 429) {
    console.log(
      "FAIL rate limited: production smoke cannot prove the launch surface while the domain returns 429.",
    );
    process.exit(1);
  }

  for (const expected of check.includes) {
    const includes = haystack.includes(expected);
    console.log(
      `${includes ? "PASS" : "FAIL"} ${check.name} includes ${JSON.stringify(
        expected,
      )}`,
    );
    failed ||= !includes;
  }

  for (const unexpected of check.excludes ?? []) {
    const excluded = !text.includes(unexpected);
    console.log(
      `${excluded ? "PASS" : "FAIL"} ${check.name} excludes ${JSON.stringify(unexpected)}`,
    );
    failed ||= !excluded;
  }

  if (delayMs > 0) {
    await sleep(delayMs);
  }
}

if (!skipSitemap) {
  const sitemapResponse = await fetch(`${baseUrl}/sitemap.xml`);
  const sitemap = await bodyText(sitemapResponse);
  const sitemapOk = sitemapResponse.status === 200;
  console.log(
    `${sitemapOk ? "PASS" : "FAIL"} sitemap: ${sitemapResponse.status}`,
  );
  failed ||= !sitemapOk;

  const sitemapPaths = [];
  for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    try {
      sitemapPaths.push(new URL(match[1]).pathname);
    } catch {
      // Ignore malformed entries; the status and exclusion assertions still
      // report whether this sitemap proves the expected launch surface.
    }
  }

  for (const path of sitemapExclusions) {
    const excluded = !sitemapPaths.includes(path);
    console.log(`${excluded ? "PASS" : "FAIL"} sitemap excludes ${path}`);
    failed ||= !excluded;
  }
}

// Production streams a loading shell before these client-rendered routes.
// HTTP metadata alone cannot prove that discovery actually becomes usable.
const discoveryChecks = [
  { path: "/", heading: "Explore Buffalo", lens: "all" },
  { path: "/jobs", heading: "Jobs in Buffalo", lens: "job" },
  { path: "/events", heading: "Events in Buffalo", lens: "event" },
];
let browser;
try {
  browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  for (const check of discoveryChecks) {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    try {
      const response = await page.goto(`${baseUrl}${check.path}`, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
      expect(response?.status()).toBe(200);
      const shell = page.locator('[data-bp-map-shell][data-hydrated="true"]');
      await expect(shell).toBeVisible({ timeout: 60_000 });
      const introduction = page.getByRole("button", {
        name: "Dismiss introduction",
      });
      if (await introduction.isVisible()) await introduction.click();
      await expect(shell).toHaveAttribute("data-lens", check.lens);
      const results = page.getByRole("region", {
        name: "Local results",
        exact: true,
      });
      await expect(results).toBeVisible({ timeout: 30_000 });
      await expect(
        results.getByRole("heading", { name: check.heading, exact: true }),
      ).toBeVisible();
      await expect(results).toHaveAttribute(
        "data-result-state",
        /^(ready|empty)$/,
      );
      await expect(
        page.getByRole("searchbox", { name: "Search the Buffalo map" }),
      ).toBeEnabled();
      await expect(
        page.getByRole("heading", { name: "Loading Buffalo.", exact: true }),
      ).toHaveCount(0);
      expect(errors, `Browser errors on ${check.path}`).toEqual([]);
      console.log(
        `PASS browser ${check.path}: hydrated ${check.heading}, visible results, usable search, no browser errors`,
      );
    } catch (error) {
      failed = true;
      console.log(`FAIL browser ${check.path}: ${error.message}`);
    } finally {
      await page.close();
    }
  }
  await context.close();
} catch (error) {
  failed = true;
  console.log(`FAIL discovery browser smoke: ${error.message}`);
} finally {
  await browser?.close();
}

process.exit(failed ? 1 : 0);
