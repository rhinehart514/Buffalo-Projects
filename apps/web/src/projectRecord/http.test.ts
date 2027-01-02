import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { RecordRuleBroken, type ActorGrant } from "./core";
import {
  authenticateRecord,
  personRoute,
  projectRecordEnabledFor,
  recordRoute,
  type RecordCredentialPorts,
} from "./http";

afterEach(() => {
  vi.unstubAllEnvs();
});

const koda: ActorGrant = {
  actor: { kind: "agent", keyId: "koda01", holderId: "ana", label: "koda" },
  principalId: "ana",
  scopes: ["read"],
  projectIds: null,
};
const ports: RecordCredentialPorts = {
  agentKey: async (token) => (token === "bpk_koda01.secret" ? koda : null),
  legacyKey: async (request) =>
    request.headers.get("Authorization") === "Bearer bp_old"
      ? { uid: "ana" }
      : null,
  session: async (request) =>
    request.headers.get("Cookie") === "session=ok" ? { uid: "ben" } : null,
};
const request = (headers: Record<string, string>) =>
  new Request("https://buffaloprojects.com/api/projects", { headers });

describe("authenticateRecord", () => {
  it("resolves a scoped key, the old account key and a session to one grant shape", async () => {
    expect(
      await authenticateRecord(
        request({ Authorization: "Bearer bpk_koda01.secret" }),
        ports,
      ),
    ).toBe(koda);
    expect(
      await authenticateRecord(
        request({ Authorization: "Bearer bp_old" }),
        ports,
      ),
    ).toMatchObject({
      actor: { kind: "agent", holderId: "ana", label: "Account key" },
      scopes: ["read", "record", "sources"],
    });
    expect(
      await authenticateRecord(request({ Cookie: "session=ok" }), ports),
    ).toMatchObject({
      actor: { kind: "person", id: "ben" },
      scopes: "person",
    });
  });

  it("never falls back to a session when a bad key is presented", async () => {
    expect(
      await authenticateRecord(
        request({
          Authorization: "Bearer bpk_wrong.secret",
          Cookie: "session=ok",
        }),
        ports,
      ),
    ).toBeNull();
    expect(await authenticateRecord(request({}), ports)).toBeNull();
  });
});

describe("projectRecordEnabledFor", () => {
  it("is open to every signed-in builder and closed to an empty id", () => {
    expect(projectRecordEnabledFor("cleo")).toBe(true);
    expect(projectRecordEnabledFor("")).toBe(false);
  });
});

describe("recordRoute", () => {
  const signedIn = { ...ports, session: async () => ({ uid: "ana" }) };
  const run = (error: Error) => {
    return recordRoute(request({}), () => Promise.reject(error), {
      ports: signedIn,
    });
  };

  it("maps each broken rule to its status and hides unexpected failures", async () => {
    expect((await run(new RecordRuleBroken("forbidden", "no"))).status).toBe(
      403,
    );
    expect((await run(new RecordRuleBroken("not-found", "no"))).status).toBe(
      404,
    );
    expect((await run(new RecordRuleBroken("taken", "no"))).status).toBe(409);
    expect(
      (await run(Object.assign(new Error("aborted"), { code: 10 }))).status,
    ).toBe(409);
    expect((await run(z.string().safeParse(1).error!)).status).toBe(400);
    const hidden = await run(new Error("secret detail"));
    expect(hidden.status).toBe(503);
    expect(await hidden.text()).not.toContain("secret detail");
  });

  it("lets any signed-in builder in, and keeps keys out of person-only routes", async () => {
    expect(
      (
        await recordRoute(request({}), async () => new Response("ok"), {
          ports: signedIn,
        })
      ).status,
    ).toBe(200);
    const keyRequest = request({ Authorization: "Bearer bpk_koda01.secret" });
    expect(
      (
        await recordRoute(keyRequest, async () => new Response("ok"), {
          ports,
          personOnly: true,
        })
      ).status,
    ).toBe(403);
    expect(
      (await recordRoute(request({}), async () => new Response("ok"))).status,
    ).toBe(401);
  });

  it("ignores an old brief header: nothing is refused for an older brief", async () => {
    const seen: ActorGrant[] = [];
    const response = await recordRoute(
      request({
        Authorization: "Bearer bpk_koda01.secret",
        "x-buffalo-brief": "1",
      }),
      async (grant) => {
        seen.push(grant);
        return new Response("ok");
      },
      { ports },
    );
    expect(response.status).toBe(200);
    expect(seen).toEqual([koda]);
  });

  it("lets a person click through a screen faster than the site-wide limit", async () => {
    const page = () =>
      new Request("https://buffaloprojects.com/api/projects/burst-check", {
        headers: { Cookie: "session=ok", "X-Forwarded-For": "203.0.113.9" },
      });
    const statuses: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      statuses.push(
        (await recordRoute(page(), async () => new Response("ok"), { ports }))
          .status,
      );
    }
    expect(statuses.filter((status) => status === 429)).toEqual([]);
  });

  it("never gives a made-up key a budget of its own", async () => {
    const verified = vi.fn(ports.agentKey);
    const forged = (i: number) =>
      new Request("https://buffaloprojects.com/api/projects/forged-keys", {
        headers: {
          Authorization: `Bearer bpk_fake${String(i).padStart(4, "0")}.secret`,
          "X-Forwarded-For": "203.0.113.10",
        },
      });
    const statuses: number[] = [];
    for (let i = 0; i < 700; i += 1) {
      statuses.push(
        (
          await recordRoute(forged(i), async () => new Response("ok"), {
            ports: { ...ports, agentKey: verified },
          })
        ).status,
      );
    }
    expect(statuses.filter((status) => status === 429).length).toBeGreaterThan(
      0,
    );
    // Turned away before any key is looked up.
    expect(verified.mock.calls.length).toBeLessThan(700);
  });

  it("gives a real key its own budget once it checks out", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 70; i += 1) {
      const keyed = new Request(
        "https://buffaloprojects.com/api/projects/one-key",
        {
          headers: {
            Authorization: "Bearer bpk_koda01.secret",
            "X-Forwarded-For": `203.0.113.${(i % 50) + 20}`,
          },
        },
      );
      statuses.push(
        (await recordRoute(keyed, async () => new Response("ok"), { ports }))
          .status,
      );
    }
    expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
    expect(statuses.slice(60).every((status) => status === 429)).toBe(true);
  });
});

describe("personRoute", () => {
  const ask = (grant: Partial<ActorGrant>, scope?: "read" | "record") =>
    personRoute(
      request({ Authorization: "Bearer bpk_koda01.secret" }),
      async () => Response.json({ theirs: true }),
      {
        ...(scope && { scope }),
        ports: { ...ports, agentKey: async () => ({ ...koda, ...grant }) },
      },
    ).then((response) => response.status);

  it("answers a key that reaches everything its person has", async () => {
    expect(await ask({})).toBe(200);
    expect(await ask({ scopes: ["record"] }, "record")).toBe(200);
  });

  it("refuses a key limited to some projects, or without the scope", async () => {
    expect(await ask({ projectIds: ["p1"] })).toBe(403);
    expect(await ask({ scopes: ["record"] })).toBe(403);
    expect(await ask({}, "record")).toBe(403);
  });
});
