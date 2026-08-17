#!/usr/bin/env node

const baseUrl = (process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const delayMs = Number.parseInt(process.env.SMOKE_DELAY_MS ?? "0", 10);

const checks = [
  {
    name: "home",
    path: "/",
    status: 200,
    includes: [
      "Open Cohort · Planning now",
      "Learn and build with AI, in Buffalo.",
      "469 Franklin Makerspace",
      "Register interest",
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
    includes: ["/"],
  },
  {
    name: "Buffalo calendar",
    path: "/events",
    status: 200,
    includes: [
      "Events in Buffalo",
      "Meetups, talks, workshops, and other things happening around Western New York.",
      "Subscribe to calendar",
    ],
  },
  {
    name: "programs list API",
    path: "/api/programs",
    status: 200,
    includes: ["Programs are paused.", "programs"],
  },
  {
    name: "programs create API",
    path: "/api/programs",
    init: { method: "POST" },
    status: 410,
    includes: ["Programs are paused."],
  },
  {
    name: "program parser API",
    path: "/api/programs/parse",
    init: { method: "POST" },
    status: 410,
    includes: ["Programs are paused."],
  },
  {
    name: "program detail API",
    path: "/api/programs/example",
    status: 410,
    includes: ["Programs are paused."],
  },
  {
    name: "program detail route",
    path: "/programs/example",
    init: { redirect: "manual" },
    status: 307,
    includes: ["/programs"],
  },
  {
    name: "legacy program redirect",
    path: "/program",
    init: { redirect: "manual" },
    status: 307,
    includes: ["/#room"],
  },
  {
    name: "legacy builders redirect",
    path: "/builders",
    init: { redirect: "manual" },
    status: 307,
    includes: ["/"],
  },
  {
    name: "legacy mentor redirect",
    path: "/mentor",
    init: { redirect: "manual" },
    status: 307,
    includes: ["/"],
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
  const response = await fetch(`${baseUrl}${check.path}`, check.init ?? {});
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

process.exit(failed ? 1 : 0);
