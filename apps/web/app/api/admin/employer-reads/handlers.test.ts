import { describe, expect, it } from "vitest";

import {
  createAdminReadHandlers,
  type AdminReadDependencies,
} from "./handlers";

import type { EmployerReadLink } from "@/organizations/employerRead";
import type { StoredEmployerRead } from "@/organizations/employerReadStore";
import { routeOperator } from "@/test/buildRouteAccess";

const NOW = new Date("2026-11-10T15:00:00.000Z");

const link = (over: Partial<EmployerReadLink> = {}): EmployerReadLink => ({
  schemaVersion: 1,
  organizationId: "org:moog",
  organizationSlug: "moog",
  organizationName: "Moog",
  siteDomain: "moog.com",
  recipientEmail: "jane@moog.com",
  createdBy: "operator",
  createdAt: "2026-11-09T15:00:00.000Z",
  expiresAt: "2026-12-09T15:00:00.000Z",
  revokedAt: null,
  firstOpenedAt: null,
  questions: [{ key: "cook", askIds: [], askers: 0 }],
  published: {},
  lastPublishedAt: null,
  ...over,
});

function setup(over: Partial<AdminReadDependencies> = {}) {
  const revoked: string[] = [];
  const withdrawn: string[] = [];
  const made: unknown[] = [];
  const stored: StoredEmployerRead[] = [
    { id: "a".repeat(64), link: link() },
    {
      id: "b".repeat(64),
      link: link({
        recipientEmail: "pat@gmail.com",
        firstOpenedAt: "2026-11-09T16:00:00.000Z",
        published: {
          cook: { answer: "filled", at: "2026-11-09T16:05:00.000Z" },
        },
      }),
    },
  ];
  const dependencies: AdminReadDependencies = {
    verify: (request) =>
      Promise.resolve(
        request.headers.get("authorization") ? routeOperator : null,
      ),
    store: {
      recent: () => Promise.resolve(stored),
      revoke: (id) => {
        revoked.push(id);
        return Promise.resolve(id === "a".repeat(64) ? "org:moog" : null);
      },
    },
    pooled: () =>
      Promise.resolve([
        {
          id: "moog__j1",
          organizationSlug: "moog",
          organizationName: "Moog",
          jobId: "j1",
          subject: "Is it still open?",
          askers: [{ uid: "secret-uid", exchangeId: "e1" }],
          askerIds: ["secret-uid"],
          firstAskedAt: "2026-11-01T00:00:00.000Z",
          lastAskedAt: "2026-11-01T00:00:00.000Z",
          answer: null,
        },
      ]),
    create: (input) => {
      made.push(input);
      return Promise.resolve(
        input.organizationSlug === "nobody"
          ? { kind: "no-organization" as const }
          : input.organizationSlug === "quiet"
            ? { kind: "nothing-to-ask" as const }
            : {
                kind: "created" as const,
                token: "t".repeat(43),
                link: link(),
                asked: 8,
                optional: 12,
              },
      );
    },
    siteUrl: () => "https://bp.test",
    now: () => NOW,
    withdrawAnswers: (organizationId, linkId) => {
      withdrawn.push(`${organizationId}/${linkId}`);
      return Promise.resolve(1);
    },
    ...over,
  };
  return {
    revoked,
    withdrawn,
    made,
    handlers: createAdminReadHandlers(dependencies),
  };
}

const call = (body?: Record<string, string>, signedIn = true) => {
  const headers = new Headers({ "content-type": "application/json" });
  if (signedIn) {
    headers.set("authorization", "Bearer t");
  }
  return new Request("https://bp.test/api/admin/employer-reads", {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
};

describe("the operator's employer replies", () => {
  it("refuse anyone who is not an operator", async () => {
    const { handlers, made, revoked } = setup();
    expect((await handlers.list(call(undefined, false))).status).toBe(401);
    expect(
      (
        await handlers.create(
          call({ organizationSlug: "moog", recipientEmail: "a@b.co" }, false),
        )
      ).status,
    ).toBe(401);
    expect(
      (await handlers.revoke(call({}, false), "a".repeat(64))).status,
    ).toBe(401);
    expect(made).toEqual([]);
    expect(revoked).toEqual([]);
  });

  it("show who is waiting as counts, and how far each link got", async () => {
    const { handlers } = setup();
    const response = await handlers.list(call());
    // SAFETY: the handler returns this shape.
    const body = (await response.json()) as {
      employers: unknown[];
      reads: Array<Record<string, unknown>>;
    };
    expect(body.employers).toEqual([
      {
        organizationSlug: "moog",
        organizationName: "Moog",
        waiting: 1,
        answered: 0,
      },
    ]);
    expect(
      body.reads.map((read) => [
        read.recipientEmail,
        read.status,
        read.domain,
        read.published,
      ]),
    ).toEqual([
      ["jane@moog.com", "unopened", "same", 0],
      ["pat@gmail.com", "published", "different", 1],
    ]);
    expect(JSON.stringify(body)).not.toContain("secret-uid");
    expect(JSON.stringify(body)).not.toMatch(/token|"t{43}"/u);
  });

  it("make one link and return it once, sending nothing", async () => {
    const { handlers, made } = setup();
    const response = await handlers.create(
      call({ organizationSlug: "moog", recipientEmail: "jane@moog.com" }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      url: `https://bp.test/ask/${"t".repeat(43)}`,
      asked: 8,
      optional: 12,
    });
    expect(made).toEqual([
      {
        organizationSlug: "moog",
        recipientEmail: "jane@moog.com",
        createdBy: routeOperator.uid,
      },
    ]);
  });

  it("explain a link that cannot be made", async () => {
    const { handlers } = setup();
    expect(
      (await handlers.create(call({ organizationSlug: "moog" }))).status,
    ).toBe(400);
    expect(
      (
        await handlers.create(
          call({ organizationSlug: "moog", recipientEmail: "nope" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handlers.create(
          call({ organizationSlug: "nobody", recipientEmail: "a@b.co" }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await handlers.create(
          call({ organizationSlug: "quiet", recipientEmail: "a@b.co" }),
        )
      ).status,
    ).toBe(409);
  });

  it("revoke a link by its id, and with it the answers it gave", async () => {
    const { handlers, revoked, withdrawn } = setup();
    expect((await handlers.revoke(call({}), "a".repeat(64))).status).toBe(200);
    expect((await handlers.revoke(call({}), "c".repeat(64))).status).toBe(404);
    expect(revoked).toEqual(["a".repeat(64), "c".repeat(64)]);
    expect(withdrawn).toEqual([`org:moog/${"a".repeat(64)}`]);
  });
});
