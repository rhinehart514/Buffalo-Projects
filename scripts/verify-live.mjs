#!/usr/bin/env node
// Is production serving this commit, and do the surfaces people and agents
// depend on answer? deploy.yml runs it after every rollout; run it by hand
// after any deploy.
//
//   node scripts/verify-live.mjs                     smoke the live site now
//   GCP_ACCESS_TOKEN=... node scripts/verify-live.mjs --plan <sha>
//                                                    print live, failed, wait
//                                                    or create (deploy.yml)
//   GCP_ACCESS_TOKEN=... node scripts/verify-live.mjs --hold <sha>
//                                                    print how many seconds to
//                                                    wait before rolling <sha>
//                                                    out (0: go now)
//   GCP_ACCESS_TOKEN=... node scripts/verify-live.mjs --create <sha>
//                                                    build and roll out <sha>
//   node scripts/verify-live.mjs --sha <sha> --wait 40
//                                                    wait up to 40 minutes for
//                                                    /api/health to report <sha>
//   GCP_ACCESS_TOKEN=... node scripts/verify-live.mjs --rollout <sha> --wait 45
//                                                    wait for App Hosting's git
//                                                    rollout of <sha> to succeed
//
// BASE_URL overrides https://buffaloprojects.com.

import { pathToFileURL } from "node:url";

const TIMEOUT_MS = 20_000;

async function get(fetcher, url, init) {
  return fetcher(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Polls /api/health until it reports `sha`. Returns the last sha seen. */
export async function waitForSha({
  base,
  sha,
  minutes,
  fetcher = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log = console.log,
  intervalMs = 20_000,
}) {
  const deadline = Date.now() + minutes * 60_000;
  let seen = null;
  for (;;) {
    try {
      const response = await get(fetcher, `${base}/api/health?at=${Date.now()}`);
      seen = response.ok ? ((await response.json()).sha ?? null) : null;
    } catch {
      seen = null;
    }
    if (seen === sha) return seen;
    if (Date.now() >= deadline) return seen;
    log(`live: serving ${seen ?? "(no sha)"}, waiting for ${sha.slice(0, 9)}…`);
    await sleep(intervalMs);
  }
}

const BACKEND =
  "https://firebaseapphosting.googleapis.com/v1beta/projects/buffalo-projects-4ca32/locations/us-central1/backends/web";

/**
 * Waits for App Hosting's git rollout of `sha` (deploy.yml starts it).
 * Returns "SUCCEEDED", a failure state, or "TIMEOUT".
 */
export async function waitForRollout({
  sha,
  minutes,
  token,
  fetcher = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log = console.log,
  intervalMs = 30_000,
}) {
  const api = async (path) => {
    const response = await fetcher(`${BACKEND}/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`App Hosting ${path} answered ${response.status}`);
    }
    return response.json();
  };
  const deadline = Date.now() + minutes * 60_000;
  for (;;) {
    // Lists come back in no particular order: ask for the newest builds,
    // and for the rollout of this build by name.
    const builds =
      (await api("builds?pageSize=20&orderBy=create_time%20desc")).builds ?? [];
    const build = builds.find((b) => b.source?.codebase?.hash === sha);
    if (build) {
      const filter = encodeURIComponent(`build="${build.name}"`);
      const rollouts = (await api(`rollouts?filter=${filter}`)).rollouts ?? [];
      const rollout = rollouts.find((r) => r.build === build.name);
      const state =
        rollout?.state ?? (build.state === "FAILED" ? "FAILED" : null);
      if (state && ["SUCCEEDED", "FAILED", "CANCELLED", "PAUSED"].includes(state)) {
        return state;
      }
      log(`live: build ${build.name.split("/").at(-1)} is ${build.state}, rollout ${state ?? "not started"}...`);
    } else {
      log(`live: App Hosting has not started a build of ${sha.slice(0, 9)} yet...`);
    }
    if (Date.now() >= deadline) return "TIMEOUT";
    await sleep(intervalMs);
  }
}

async function serves({ base, sha, fetcher }) {
  try {
    const response = await get(fetcher, `${base}/api/health?at=${Date.now()}`);
    return response.ok && (await response.json()).sha === sha;
  } catch {
    // An unreachable site still gets its rollout.
    return false;
  }
}

async function recentBuilds({ token, fetcher }) {
  const response = await fetcher(
    `${BACKEND}/builds?pageSize=50&orderBy=create_time%20desc`,
    {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) {
    throw new Error(`App Hosting builds answered ${response.status}`);
  }
  return (await response.json()).builds ?? [];
}

/** At most one rollout an hour: merges inside the hour go out together. */
export const ROLLOUT_SPACING_MINUTES = 60;

/**
 * How many seconds deploy.yml waits before rolling out `sha`, the head of
 * main, so production gets at most one build an hour. 0 when there is
 * nothing to roll out (already live, or a build of it exists) or the newest
 * build of any commit, the daily refresh's included, is an hour old.
 */
export async function holdSeconds({
  base,
  sha,
  token,
  fetcher = fetch,
  now = new Date(),
  spacingMinutes = ROLLOUT_SPACING_MINUTES,
}) {
  if (await serves({ base, sha, fetcher })) return 0;
  const builds = await recentBuilds({ token, fetcher });
  if (builds.some((b) => b.source?.codebase?.hash === sha)) return 0;
  const newest = Math.max(
    0,
    ...builds.map((b) => Date.parse(b.createTime ?? "") || 0),
  );
  const ready = newest + spacingMinutes * 60_000;
  return Math.max(0, Math.ceil((ready - now.getTime()) / 1000));
}

/**
 * Decides what deploy.yml does with `sha`, the head of main, once any hold
 * is over. App Hosting doesn't roll out pushes on its own: each rollout is a
 * seven-minute build, a cold server and an emptied CDN. Returns:
 *   "live"   /api/health already serves it (the daily refresh may have)
 *   "failed" a build of it already failed: don't rebuild it every run
 *   "wait"   a build or rollout of it is already under way
 *   "create" start a rollout of it
 */
export async function planRollout({
  base,
  sha,
  token,
  fetcher = fetch,
}) {
  if (await serves({ base, sha, fetcher })) return "live";
  const builds = (await recentBuilds({ token, fetcher })).filter(
    (b) => b.source?.codebase?.hash === sha,
  );
  if (builds.some((b) => b.state === "BUILDING")) return "wait";
  if (builds.some((b) => b.state === "FAILED")) return "failed";
  return builds.length ? "wait" : "create";
}

/**
 * Starts a rollout of commit `sha` through the App Hosting API: a build of
 * that commit from the backend's GitHub link, and a rollout of the build,
 * which App Hosting starts once the build is ready. App Hosting's own agent
 * reads the repository, so the caller needs App Hosting rights only (the
 * Firebase CLI also reads the Developer Connect link first, which would need
 * a grant near GitHub tokens). Returns the build's name.
 */
export async function createRollout({
  sha,
  token,
  fetcher = fetch,
  now = new Date(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  rolloutRetryDelaysMs = [1000, 2000, 4000, 8000, 15000],
}) {
  // App Hosting ids: lowercase, start with a letter, 3 to 30 characters.
  const id = `gh-${sha.slice(0, 9)}-${now.getTime().toString(36)}`;
  const post = async (path, body) => {
    const response = await fetcher(`${BACKEND}/${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(
        `App Hosting ${path.split("?")[0]} answered ${response.status}: ${(await response.text()).slice(0, 300)}`,
      );
    }
  };
  const build = `${BACKEND.replace("https://firebaseapphosting.googleapis.com/v1beta/", "")}/builds/${id}`;
  await post(`builds?buildId=${id}`, { source: { codebase: { commit: sha } } });
  // A new build can take a moment to become visible to rollout validation,
  // which answers 400 or 404 meanwhile (the Firebase CLI retries the same
  // way). Without the rollout the build would sit there and every later run
  // would wait on it.
  for (let attempt = 0; ; attempt += 1) {
    try {
      await post(`rollouts?rolloutId=${id}`, { build });
      return build;
    } catch (error) {
      const wait = rolloutRetryDelaysMs[attempt];
      if (wait === undefined || !/answered (400|404):/u.test(error.message)) {
        throw error;
      }
      await sleep(wait);
    }
  }
}

/** While every page shows "Something fun is coming" (12/16), pages answer 503 on purpose. */
function comingSoon(response) {
  return response.status === 503 && response.headers.get("x-coming-soon") === "1";
}

/** The surfaces a release must not break. Each returns null or a failure. */
export function smokeChecks(base) {
  return [
    {
      name: "GET /api/jobs?limit=1 has jobs and coverage",
      async run(fetcher) {
        const response = await get(fetcher, `${base}/api/jobs?limit=1`);
        if (!response.ok) return `answered ${response.status}`;
        const body = await response.json();
        if (!Array.isArray(body.jobs) || body.jobs.length === 0)
          return "no jobs";
        if (!body.coverage) return "no coverage";
        return null;
      },
    },
    {
      name: "GET /jobs",
      async run(fetcher) {
        const response = await get(fetcher, `${base}/jobs`);
        if (comingSoon(response)) return null;
        return response.ok ? null : `answered ${response.status}`;
      },
    },
    {
      name: "a /jobs/* page from the sitemap",
      async run(fetcher) {
        const sitemap = await get(fetcher, `${base}/sitemap.xml`);
        if (!sitemap.ok) return `sitemap answered ${sitemap.status}`;
        const match = (await sitemap.text()).match(
          /<loc>(https?:\/\/[^<]+\/jobs\/[^<]+)<\/loc>/u,
        );
        if (!match) return "sitemap lists no /jobs/* page";
        const page = new URL(match[1]);
        const response = await get(fetcher, `${base}${page.pathname}`);
        if (comingSoon(response)) return null;
        return response.ok ? null : `${page.pathname} answered ${response.status}`;
      },
    },
    {
      // Every call to /mcp needs an account (12/15): without a key it must
      // answer 401 and point at its sign-in, or no app can connect.
      name: "POST /mcp asks to sign in",
      async run(fetcher) {
        const response = await get(fetcher, `${base}/mcp`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
        });
        if (response.status !== 401) return `answered ${response.status}, not 401`;
        const challenge = response.headers.get("www-authenticate") ?? "";
        const metadata = /resource_metadata="([^"]+)"/u.exec(challenge)?.[1];
        if (!metadata) return "401 names no sign-in (resource_metadata)";
        const resource = await get(fetcher, `${base}${new URL(metadata).pathname}`);
        if (!resource.ok) return `sign-in metadata answered ${resource.status}`;
        const json = await resource.json();
        return json.authorization_servers?.length > 0
          ? null
          : "sign-in metadata lists no authorization server";
      },
    },
  ];
}

/**
 * A new rollout's first requests can time out or answer 502-504 while an
 * instance starts. Those retry: three tries in about 90 seconds (each try up
 * to 20s, then 10s and 20s waits). Anything else fails on the first answer.
 */
export const COLD_START_RETRY_DELAYS_MS = [10_000, 20_000];

/** A failure that a cold instance explains, so it earns another try. */
export function isColdStart(error, failure) {
  if (error) {
    return error.name === "TimeoutError" || error.name === "AbortError";
  }
  return /\banswered 50[234]\b/u.test(failure ?? "");
}

export async function runSmoke({
  base,
  fetcher = fetch,
  log = console.log,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  retryDelaysMs = COLD_START_RETRY_DELAYS_MS,
}) {
  let failed = 0;
  for (const check of smokeChecks(base)) {
    let failure = null;
    for (let attempt = 0; ; attempt += 1) {
      let error = null;
      try {
        failure = await check.run(fetcher);
      } catch (caught) {
        error = caught instanceof Error ? caught : new Error(String(caught));
        failure = error.message;
      }
      const wait = retryDelaysMs[attempt];
      if (!failure || wait === undefined || !isColdStart(error, failure)) break;
      log(`  RETRY ${check.name}: ${failure}; trying again in ${wait / 1000}s`);
      await sleep(wait);
    }
    if (failure) failed += 1;
    log(`  ${failure ? "FAIL" : "PASS"}  ${check.name}${failure ? `: ${failure}` : ""}`);
  }
  return failed;
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const index = args.indexOf(name);
    return index === -1 ? undefined : args[index + 1];
  };
  const base = (process.env.BASE_URL ?? "https://buffaloprojects.com").replace(
    /\/$/u,
    "",
  );
  const planSha = flag("--plan");
  if (planSha) {
    const token = process.env.GCP_ACCESS_TOKEN;
    if (!token) {
      console.error("verify-live: --plan needs GCP_ACCESS_TOKEN.");
      process.exit(1);
    }
    console.log(await planRollout({ base, sha: planSha, token }));
    return;
  }
  const holdSha = flag("--hold");
  if (holdSha) {
    const token = process.env.GCP_ACCESS_TOKEN;
    if (!token) {
      console.error("verify-live: --hold needs GCP_ACCESS_TOKEN.");
      process.exit(1);
    }
    console.log(await holdSeconds({ base, sha: holdSha, token }));
    return;
  }
  const createSha = flag("--create");
  if (createSha) {
    const token = process.env.GCP_ACCESS_TOKEN;
    if (!token) {
      console.error("verify-live: --create needs GCP_ACCESS_TOKEN.");
      process.exit(1);
    }
    const build = await createRollout({ sha: createSha, token });
    console.log(`verify-live: started ${build.split("/").at(-1)} for ${createSha}.`);
    return;
  }
  const rolloutSha = flag("--rollout");
  if (rolloutSha) {
    const token = process.env.GCP_ACCESS_TOKEN;
    if (!token) {
      console.error("verify-live: --rollout needs GCP_ACCESS_TOKEN.");
      process.exit(1);
    }
    const state = await waitForRollout({
      sha: rolloutSha,
      minutes: Number(flag("--wait") ?? 0),
      token,
    });
    if (state !== "SUCCEEDED") {
      console.error(`verify-live: the App Hosting rollout of ${rolloutSha} ended ${state}.`);
      process.exit(1);
    }
    console.log(`verify-live: App Hosting rolled out ${rolloutSha}.`);
  }
  const sha = flag("--sha");
  if (sha) {
    const seen = await waitForSha({
      base,
      sha,
      minutes: Number(flag("--wait") ?? 0),
    });
    if (seen !== sha) {
      console.error(
        `verify-live: ${base} serves ${seen ?? "(no sha)"}, not ${sha}.`,
      );
      process.exit(1);
    }
    console.log(`verify-live: ${base} serves ${sha}.`);
  }
  const failed = await runSmoke({ base });
  if (failed > 0) {
    console.error(`verify-live: ${failed} check(s) failed on ${base}.`);
    process.exit(1);
  }
  console.log(`verify-live: ${base} passed.`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
