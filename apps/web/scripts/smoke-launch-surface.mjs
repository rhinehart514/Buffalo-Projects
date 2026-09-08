#!/usr/bin/env node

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
    name: "home",
    path: "/",
    status: 200,
    includes: [
      "Buffalo Projects | Make things happen in Buffalo",
      "Explore Buffalo",
      'aria-label="Search the Buffalo map"',
      'aria-label="Local results"',
    ],
  },
  {
    name: "Open Cohort",
    path: "/open-cohort",
    status: 200,
    includes: [
      "Bring something you want to move forward.",
      "Late September 2026 is being explored",
      "The evening and operating details are not confirmed.",
      ...(cohortInterestEnabled
        ? [
            "Which evening could work for you?",
            'name="email"',
            "Email me a confirmation link",
          ]
        : [
            "Signup is temporarily unavailable.",
            "We are not accepting new signups while confirmation email is unavailable.",
          ]),
    ],
    excludes: cohortInterestEnabled
      ? ["Signup is temporarily unavailable."]
      : ['name="email"', "Email me a confirmation link"],
  },
  {
    name: "retired targets redirect",
    path: "/targets",
    init: { redirect: "manual" },
    status: 308,
    redirectTo: "/jobs",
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
    name: "legacy account handoff remains available",
    path: "/join?start=account",
    init: { redirect: "manual" },
    status: 200,
    includes: ["Account handoff", "Preparing your account"],
  },
  {
    name: "Buffalo calendar",
    path: "/events",
    status: 200,
    includes: [
      "Events in Buffalo",
      'data-lens="event"',
      'aria-label="Local results"',
    ],
  },
  {
    name: "Buffalo jobs",
    path: "/jobs",
    status: 200,
    includes: [
      "Jobs across Buffalo and Western New York",
      "Jobs in Buffalo",
      'data-lens="job"',
      'aria-label="Local results"',
    ],
  },
  {
    name: "Organizations",
    path: "/organizations",
    status: 200,
    includes: [
      "Organizations in Buffalo",
      "Find an organization",
      'aria-label="Organization directory"',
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

process.exit(failed ? 1 : 0);
