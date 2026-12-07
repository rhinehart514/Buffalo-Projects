// @vitest-environment node
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { GridSyncHttpError, readGrid, recordApi } from "./gridSyncClient";

const token = "bpk_gridkey1.abcdefghijklmnopqrstuvwxyz";

function scripted(responses: Response[]) {
  const calls: { url: string; body: string | null }[] = [];
  const waits: number[] = [];
  const api = recordApi({
    baseUrl: "http://record.test/",
    token,
    fetch: async (url, init) => {
      calls.push({
        url,
        body: init?.body?.toString() ?? null,
      });
      const next = responses.shift();
      if (!next) {
        throw new Error("network down");
      }
      return next;
    },
    sleep: async (ms) => {
      waits.push(ms);
    },
  });
  return { api, calls, waits };
}

/** A response with a JSON body written out as text. */
const json = (
  status: number,
  body: string,
  headers: Record<string, string> = {},
) => new Response(body, { status, headers });

describe("recordApi", () => {
  it("needs an agent key, because its id is what makes reruns no-ops", () => {
    expect(() =>
      recordApi({ baseUrl: "http://x", token: "bp_legacy" }),
    ).toThrow(/agent key/u);
    expect(recordApi({ baseUrl: "http://x", token }).keyId).toBe("gridkey1");
  });

  it("retries a busy server with the identical body", async () => {
    const { api, calls } = scripted([
      json(503, '{"error":"down"}'),
      json(409, '{"error":"Busy; retry with the same clientId"}'),
      json(200, '{"ok":true}'),
    ]);
    await expect(
      api.call("POST", "/api/x", z.object({ ok: z.boolean() }), {
        events: [{ clientId: "grid-finding-1", kind: "finding", title: "A" }],
      }),
    ).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(3);
    expect(new Set(calls.map((c) => c.body))).toEqual(
      new Set([
        '{"events":[{"clientId":"grid-finding-1","kind":"finding","title":"A"}]}',
      ]),
    );
    expect(calls[0]?.url).toBe("http://record.test/api/x");
  });

  it("waits out a rate limit for as long as the server says", async () => {
    const { api, waits } = scripted([
      json(429, '{"error":"slow"}', { "Retry-After": "7" }),
      json(429, '{"error":"slow"}', { "Retry-After": "900" }),
      json(200, "{}"),
    ]);
    await api.call("GET", "/api/x", z.object({}));
    expect(waits).toEqual([7000, 60_000]);
  });

  it("does not retry a refusal, and carries its code", async () => {
    const { api, calls } = scripted([
      json(409, '{"error":"taken","code":"taken"}'),
    ]);
    const error = await api
      .call("POST", "/api/x", z.object({}), {
        kind: "site",
        ref: "https://a.example.test",
        label: "a",
      })
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(GridSyncHttpError);
    expect(error).toMatchObject({ status: 409, code: "taken" });
    expect(calls).toHaveLength(1);
  });

  it("gives up on a dead network after its retries", async () => {
    const { api, calls } = scripted([]);
    await expect(api.call("GET", "/api/x", z.object({}))).rejects.toThrow(
      "network down",
    );
    expect(calls).toHaveLength(4);
  });

  it("rejects a response that is not the shape it expects", async () => {
    const { api } = scripted([json(200, '{"project":"nope"}')]);
    await expect(
      api.call(
        "GET",
        "/api/x",
        z.object({ project: z.object({ id: z.string() }) }),
      ),
    ).rejects.toThrow();
  });
});

describe("readGrid", () => {
  it("treats the Grid as untrusted and refuses a malformed payload", async () => {
    const send = async (url: string) =>
      url.endsWith("/data")
        ? json(200, '{"projects":[{"slug":"<script>"}]}')
        : new Response("<html></html>");
    await expect(readGrid("http://grid.test", send)).rejects.toThrow();
    await expect(
      readGrid(
        "http://grid.test",
        async () => new Response("", { status: 500 }),
      ),
    ).rejects.toThrow(/answered 500/u);
  });
});
