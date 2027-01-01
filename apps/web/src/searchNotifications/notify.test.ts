import { z } from "zod";

import { describe, expect, it } from "vitest";

import {
  buildIndexNowPayload,
  INDEXNOW_ENDPOINT,
  indexNowKeyFileResponse,
  type Fetch,
  type KeyFileFetch,
} from "./indexNow";
import { notifySearchEngines, type NotifyDependencies } from "./notify";

const SITE = "https://buffaloprojects.com";
const KEY = "0123456789abcdef0123456789abcdef";

const PLAN = {
  indexNow: [`${SITE}/jobs/a`, `${SITE}/jobs/b`, `${SITE}/jobs/c`],
};

interface Call {
  url: string;
  headers: Record<string, string>;
  body: string;
}

/** Records every request. */
function recorder() {
  const calls: Call[] = [];
  const keyFileCalls: string[] = [];
  const fetch: Fetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: init.body });
    return { ok: true, status: 200, text: async () => "{}" };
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
    lines,
  };
}

describe("notifySearchEngines", () => {
  it("says so and sends nothing without a key", async () => {
    const network = recorder();
    const context = deps({}, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome).toBe("skipped");
    expect(network.calls).toEqual([]);
    expect(network.keyFileCalls).toEqual([]);
    expect(context.lines).toEqual([
      "indexnow: INDEXNOW_KEY is not set or invalid; skipping",
    ]);
  });

  it("prints the plan and sends nothing on a dry run, even with a key", async () => {
    const network = recorder();
    const context = deps({ INDEXNOW_KEY: KEY }, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: true }, context);

    expect(outcome).toBe("dry-run");
    expect(network.calls).toEqual([]);
    expect(context.lines).toContain("indexnow: would submit 3 URLs");
  });

  it("submits one IndexNow batch after confirming the live key file", async () => {
    const network = recorder();
    const context = deps({ INDEXNOW_KEY: KEY }, network);

    const outcome = await notifySearchEngines(PLAN, { dryRun: false }, context);

    expect(outcome).toBe("sent");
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
      { indexNow: urls },
      { dryRun: false },
      deps({ INDEXNOW_KEY: KEY }, network),
    );
    expect(outcome).toBe("sent");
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

    expect(outcome).toBe("failed");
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
});
