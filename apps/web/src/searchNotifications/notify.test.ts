import { z } from "zod";
import { type GoogleNotification } from "./notificationContract";
import { createVerify, generateKeyPairSync } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  GOOGLE_INDEXING_ENV,
  INDEXING_PUBLISH_URL,
  INDEXING_SCOPE,
  signAssertion,
  type Fetch,
} from "./google";
import {
  buildIndexNowPayload,
  INDEXNOW_ENDPOINT,
  indexNowKeyFileResponse,
  type KeyFileFetch,
} from "./indexNow";
import { notifySearchEngines, type NotifyDependencies } from "./notify";
import type { SearchNotificationPlan } from "./plan";
import type { SentEntry, SentLog } from "./sentLog";

const SITE = "https://buffaloprojects.com";
const KEY = "0123456789abcdef0123456789abcdef";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
const ACCOUNT = {
  client_email: "indexing@buffalo-projects.iam.gserviceaccount.com",
  private_key: privateKey,
  token_uri: "https://oauth2.googleapis.com/token",
};
const ENCODED_ACCOUNT = Buffer.from(JSON.stringify(ACCOUNT)).toString("base64");

function notification(
  path: string,
  type: GoogleNotification["type"] = "URL_UPDATED",
): GoogleNotification {
  return {
    url: `${SITE}${path}`,
    type,
    reason: type === "URL_UPDATED" ? "new" : "gone",
    postedAt: "2026-10-14",
  };
}

const PLAN: SearchNotificationPlan = {
  google: {
    notifications: [
      notification("/jobs/a"),
      notification("/jobs/b"),
      notification("/jobs/c", "URL_DELETED"),
    ],
    deferred: [],
    eligible: [],
    indexable: [],
  },
  indexNow: [`${SITE}/jobs/a`, `${SITE}/jobs/b`, `${SITE}/jobs/c`],
  counts: {
    googleEligibleBefore: 1,
    googleEligibleAfter: 2,
    indexableJobsBefore: 1,
    indexableJobsAfter: 2,
  },
};

interface Call {
  url: string;
  headers: Record<string, string>;
  body: string;
}

/** Records every request; `respond` decides each status. */
function recorder(respond: (call: Call, index: number) => number = () => 200) {
  const calls: Call[] = [];
  const keyFileCalls: string[] = [];
  const fetch: Fetch = async (url, init) => {
    const call = { url, headers: init.headers, body: init.body };
    calls.push(call);
    const status = url.includes("oauth2")
      ? 200
      : respond(call, calls.length - 1);
    return {
      ok: status < 300,
      status,
      text: async () =>
        url.includes("oauth2")
          ? JSON.stringify({ access_token: "token-1" })
          : status < 300
            ? "{}"
            : "Quota exceeded",
    };
  };
  const fetchKeyFile: KeyFileFetch = async (url) => {
    keyFileCalls.push(url);
    return { ok: true, status: 200, text: async () => `${KEY}\n` };
  };
  return { calls, keyFileCalls, fetch, fetchKeyFile };
}

function deps(
  env: Record<string, string | undefined>,
  network: ReturnType<typeof recorder>,
): NotifyDependencies & { lines: string[] } {
  const lines: string[] = [];
  return {
    env,
    fetch: network.fetch,
    fetchKeyFile: network.fetchKeyFile,
    log: (line) => lines.push(line),
    now: new Date("2026-10-15T07:30:00.000Z"),
    lines,
  };
}

function memoryLog(
  initial: SentEntry[] = [],
): SentLog & { entries: SentEntry[] } {
  const entries = [...initial];
  return {
    entries,
    read: () => [...entries],
    append: (more) => {
      entries.push(...more);
    },
  };
}

describe("notifySearchEngines", () => {
  it("keeps what Google accepted when a request fails mid-run", async () => {
    const network = recorder();
    const failing: Fetch = async (url, init) => {
      if (init.body.includes("/jobs/b")) {
        throw new Error("timeout");
      }
      return network.fetch(url, init);
    };
    const sentLog = memoryLog();
    const outcome = await notifySearchEngines(
      PLAN,
      { dryRun: false },
      {
        ...deps({ [GOOGLE_INDEXING_ENV]: ENCODED_ACCOUNT }, network),
        fetch: failing,
        sentLog,
      },
    );
    expect(outcome.google).toBe("failed");
    // Deletions go first; the request for /jobs/b threw, so only the two
    // accepted before it are logged, and b stays never-sent.
    expect(sentLog.entries.map((entry) => entry.url)).toEqual([
      `${SITE}/jobs/c`,
      `${SITE}/jobs/a`,
    ]);
  });

  it("logs what Google accepted and sends never-sent pages from the backlog", async () => {
    const network = recorder((call) =>
      call.body.includes("/jobs/b") ? 500 : 200,
    );
    const sentLog = memoryLog([
      {
        url: `${SITE}/jobs/c`,
        type: "URL_UPDATED",
        sentAt: "2026-10-14T07:30:00.000Z",
      },
    ]);
    const plan: SearchNotificationPlan = {
      ...PLAN,
      google: {
        notifications: [notification("/jobs/c", "URL_DELETED")],
        deferred: [],
        eligible: [
          { ...notification("/jobs/a"), reason: "backlog" },
          { ...notification("/jobs/b"), reason: "backlog" },
        ],
        indexable: [`${SITE}/jobs/a`, `${SITE}/jobs/b`],
      },
    };
    const context = {
      ...deps({ [GOOGLE_INDEXING_ENV]: ENCODED_ACCOUNT }, network),
      sentLog,
    };

    await notifySearchEngines(plan, { dryRun: false }, context);

    expect(sentLog.entries.slice(1)).toEqual([
      expect.objectContaining({ url: `${SITE}/jobs/c`, type: "URL_DELETED" }),
      expect.objectContaining({
        url: `${SITE}/jobs/a`,
        type: "URL_UPDATED",
        sentAt: "2026-10-15T07:30:00.000Z",
      }),
    ]);
    // The failed page stays in the backlog for the next run.
    const next = memoryLog(sentLog.entries);
    const retry = recorder();
    await notifySearchEngines(
      plan,
      { dryRun: false },
      {
        ...deps({ [GOOGLE_INDEXING_ENV]: ENCODED_ACCOUNT }, retry),
        sentLog: next,
      },
    );
    expect(
      retry.calls
        .filter((call) => !call.url.includes("oauth2"))
        .map((call) => call.body),
    ).toEqual([JSON.stringify({ url: `${SITE}/jobs/b`, type: "URL_UPDATED" })]);
  });

  it("logs one line per engine and sends nothing without credentials", async () => {
    const network = recorder();
    const context = deps({}, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome).toEqual({ google: "skipped", indexNow: "skipped" });
    expect(network.calls).toEqual([]);
    expect(network.keyFileCalls).toEqual([]);
    expect(context.lines).toEqual([
      `google: ${GOOGLE_INDEXING_ENV} is not set; skipping`,
      "indexnow: INDEXNOW_KEY is not set or invalid; skipping",
    ]);
  });

  it("prints the plan and sends nothing on a dry run, even with credentials", async () => {
    const network = recorder();
    const context = deps(
      { [GOOGLE_INDEXING_ENV]: ENCODED_ACCOUNT, INDEXNOW_KEY: KEY },
      network,
    );

    const outcome = await notifySearchEngines(PLAN, { dryRun: true }, context);

    expect(outcome).toEqual({ google: "dry-run", indexNow: "dry-run" });
    expect(network.calls).toEqual([]);
    expect(context.lines).toContain(`  URL_DELETED gone ${SITE}/jobs/c`);
    expect(context.lines).toContain("indexnow: would submit 3 URLs");
  });

  it("publishes each Google notification with a signed service-account token", async () => {
    const network = recorder();
    const context = deps({ [GOOGLE_INDEXING_ENV]: ENCODED_ACCOUNT }, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome.google).toBe("sent");
    const [token, ...publishes] = network.calls;
    expect(token!.url).toBe(ACCOUNT.token_uri);
    const assertion = new URLSearchParams(token!.body).get("assertion")!;
    const [header, claims, signature] = assertion.split(".");
    expect(
      createVerify("RSA-SHA256")
        .update(`${header}.${claims}`)
        .verify(publicKey, Buffer.from(signature!, "base64url")),
    ).toBe(true);
    expect(JSON.parse(Buffer.from(claims!, "base64url").toString())).toEqual({
      iss: ACCOUNT.client_email,
      scope: INDEXING_SCOPE,
      aud: ACCOUNT.token_uri,
      iat: Date.parse("2026-10-15T07:30:00.000Z") / 1000,
      exp: Date.parse("2026-10-15T08:30:00.000Z") / 1000,
    });
    expect(publishes.map((call) => call.url)).toEqual(
      Array(3).fill(INDEXING_PUBLISH_URL),
    );
    expect(publishes[0]!.headers["Authorization"]).toBe("Bearer token-1");
    expect(publishes.map((call) => JSON.parse(call.body))).toEqual([
      { url: `${SITE}/jobs/a`, type: "URL_UPDATED" },
      { url: `${SITE}/jobs/b`, type: "URL_UPDATED" },
      { url: `${SITE}/jobs/c`, type: "URL_DELETED" },
    ]);
  });

  it("stops publishing at a quota error and reports instead of throwing", async () => {
    const network = recorder((_call, index) => (index === 2 ? 429 : 200));
    const context = deps({ [GOOGLE_INDEXING_ENV]: ENCODED_ACCOUNT }, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome.google).toBe("failed");
    // Token, one success, the 429, and nothing after it.
    expect(network.calls).toHaveLength(3);
    expect(context.lines).toContain(
      "google: published 1/3, 1 failed, 0 over the daily limit",
    );
  });

  it("reports an unreadable service account without throwing", async () => {
    const network = recorder();
    const context = deps({ [GOOGLE_INDEXING_ENV]: "bm90IGpzb24=" }, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome.google).toBe("failed");
    expect(network.calls).toEqual([]);
  });

  it("submits one IndexNow batch after confirming the live key file", async () => {
    const network = recorder();
    const context = deps({ INDEXNOW_KEY: KEY }, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome.indexNow).toBe("sent");
    expect(network.keyFileCalls).toEqual([`${SITE}/indexnow-key.txt`]);
    expect(network.calls).toHaveLength(1);
    expect(network.calls[0]!.url).toBe(INDEXNOW_ENDPOINT);
    expect(JSON.parse(network.calls[0]!.body)).toEqual({
      host: "buffaloprojects.com",
      key: KEY,
      keyLocation: `${SITE}/indexnow-key.txt`,
      urlList: PLAN.indexNow,
    });
  });

  it("delivers every IndexNow URL in bounded batches", async () => {
    const network = recorder();
    const urls = Array.from(
      { length: 10_001 },
      (_, index) => `${SITE}/events/fixture-${index}`,
    );
    const outcome = await notifySearchEngines(
      { ...PLAN, indexNow: urls },
      { dryRun: false },
      deps({ INDEXNOW_KEY: KEY }, network),
    );
    expect(outcome.indexNow).toBe("sent");
    expect(network.calls).toHaveLength(2);
    const delivered = network.calls.flatMap(
      (call) =>
        z.object({ urlList: z.array(z.string()) }).parse(JSON.parse(call.body))
          .urlList,
    );
    expect(delivered).toEqual(urls);
  });

  it("skips IndexNow when the live site does not serve the key yet", async () => {
    const network = recorder();
    const context = deps({ INDEXNOW_KEY: KEY }, network);

    const outcome = await notifySearchEngines(
      PLAN,
      { dryRun: false },
      {
        ...context,
        fetchKeyFile: async () => ({
          ok: false,
          status: 404,
          text: async () => "Not found",
        }),
      },
    );

    expect(outcome.indexNow).toBe("failed");
    expect(network.calls).toEqual([]);
  });
});

describe("IndexNow", () => {
  it("keeps one host, removes duplicates, and caps the batch", () => {
    const payload = buildIndexNowPayload(
      [
        `${SITE}/jobs/a`,
        `${SITE}/jobs/a`,
        "https://example.com/jobs/b",
        ...Array.from({ length: 10_005 }, (_, index) => `${SITE}/e/${index}`),
      ],
      KEY,
      SITE,
    );

    expect(payload.urlList[0]).toBe(`${SITE}/jobs/a`);
    expect(payload.urlList).not.toContain("https://example.com/jobs/b");
    expect(payload.urlList).toHaveLength(10_000);
  });

  it("serves the configured key and 404s without a valid one", async () => {
    const served = indexNowKeyFileResponse(KEY);
    expect(served.status).toBe(200);
    expect(await served.text()).toBe(KEY);
    expect(indexNowKeyFileResponse(undefined).status).toBe(404);
    expect(indexNowKeyFileResponse("short").status).toBe(404);
    expect(indexNowKeyFileResponse("has spaces in it!").status).toBe(404);
  });

  it("signs assertions whose lifetime is one hour", () => {
    const [, claims] = signAssertion(
      ACCOUNT,
      new Date("2026-10-15T00:00:00.000Z"),
    ).split(".");
    const parsed = JSON.parse(Buffer.from(claims!, "base64url").toString());
    expect(parsed.exp - parsed.iat).toBe(3600);
  });
});
