#!/usr/bin/env node

const baseUrl = (process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const delayMs = Number.parseInt(process.env.SMOKE_DELAY_MS ?? "0", 10);
const skipSitemap = process.env.SMOKE_SKIP_SITEMAP === "1";

const checks = [
  {
    name: "home",
    path: "/",
    status: 200,
    includes: [
      "Buffalo Projects | Make things happen in Buffalo",
      "Explore Spaces in Buffalo",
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
      "Email me a confirmation link",
    ],
  },
  {
    name: "retired targets redirect",
    path: "/targets",
    init: { redirect: "manual" },
    status: 308,
    includes: ["/jobs"],
  },
  {
    name: "retired join redirect",
    path: "/join",
    init: { redirect: "manual" },
    status: 307,
    includes: ["/open-cohort"],
  },
  {
    name: "Buffalo calendar",
    path: "/events",
    status: 200,
    includes: ["Events in Buffalo", "Explore Spaces in Buffalo"],
  },
  {
    name: "Buffalo jobs",
    path: "/jobs",
    status: 200,
    includes: [
      "Jobs across Buffalo and Western New York",
      "Explore Spaces in Buffalo",
    ],
  },
  {
    name: "Organizations",
    path: "/organizations",
    status: 200,
    includes: ["Organizations"],
  },
  { name: "Spaces", path: "/spaces", status: 200, includes: ["Spaces"] },
  {
    name: "469 Franklin",
    path: "/spaces/469-franklin",
    status: 200,
    includes: ["469 Franklin"],
  },
  {
    name: "management sign-in",
    path: "/signin?redirect=%2Fmanage",
    status: 200,
    includes: ["Sign in"],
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
