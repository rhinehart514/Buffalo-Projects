import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as notices from "../../../cron/record-notices/route";
import * as asked from "../../../exchanges/[token]/ask/route";
import * as opened from "../../../exchanges/[token]/open/route";
import * as passOnRoute from "../../../exchanges/[token]/pass-on/route";
import * as sharedPicture from "../../../exchanges/[token]/picture/route";
import * as publicLink from "../../../exchanges/[token]/route";
import * as wouldUse from "../../../exchanges/[token]/would-use/route";
import * as noticeSetting from "../../notices/route";
import * as papers from "../../papers/route";
import * as wants from "../../wants/route";
import * as link from "../[id]/link/route";
import * as moves from "../[id]/moves/route";
import * as seen from "../[id]/seen/route";
import * as exchanges from "../route";

import { senderName } from "@/exchanges/http";
import * as mail from "@/services/mailer";
import type { OutgoingEmail } from "@/services/mailer";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

const SITE = "https://bp.test";

function call(
  path: string,
  options: {
    method?: string;
    body?: object;
    signedIn?: boolean;
    secret?: string;
  } = {},
) {
  const { method = "GET", body, signedIn = true, secret } = options;
  return new Request(`${SITE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(secret
        ? { Authorization: `Bearer ${secret}` }
        : signedIn
          ? { Authorization: "Bearer token" }
          : null),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json<T>(response: Promise<Response> | Response, status = 200) {
  const res = await response;
  expect(res.status).toBe(status);
  // SAFETY: each caller names the shape its own route returns.
  return (await res.json()) as T;
}

const id = (value: string) => ({ params: Promise.resolve({ id: value }) });
const token = (value: string) => ({
  params: Promise.resolve({ token: value }),
});
const tokenOf = (url: string) => url.split("/").at(-1) ?? "";

interface Stored {
  exchange: { id: string; moves: { did: string; by: string; via: string }[] };
}

let fixture: ReturnType<typeof installAdminNetworkFixture>;

beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  fixture.seed("builders/owner", {
    uid: "owner",
    name: "Owner Person",
    handle: "owner",
    email: "owner@example.org",
    status: "active",
    privacy: "private",
    createdAt: "2026-11-01T00:00:00.000Z",
    lastActiveAt: "2026-11-01T00:00:00.000Z",
  });
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  vi.stubEnv("CRON_SECRET", "cron-secret");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const agreement = {
  kind: "agreement",
  subject: "Booking page",
  with: { kind: "person", name: "Dana Reyes" },
  terms: { work: "A booking page.", amountCents: 150_000, payWithinDays: 30 },
  sent: true,
};

describe("the owner's record routes", () => {
  it("refuse anyone who isn't signed in", async () => {
    for (const response of [
      exchanges.GET(call("/api/builder/exchanges", { signedIn: false })),
      wants.GET(call("/api/builder/wants", { signedIn: false })),
      papers.GET(call("/api/builder/papers", { signedIn: false })),
      noticeSetting.GET(call("/api/builder/notices", { signedIn: false })),
    ]) {
      expect((await response).status).toBe(401);
    }
  });

  it("save and read back what a person is after, their papers and their notice setting", async () => {
    expect(await json(wants.GET(call("/api/builder/wants")))).toMatchObject({
      wants: [],
      saidAt: null,
    });
    const saved = await json<{ saidAt: string }>(
      wants.PUT(
        call("/api/builder/wants", {
          method: "PUT",
          body: { wants: ["clients"], terms: { rate: "$90/hour" } },
        }),
      ),
    );
    expect(saved.saidAt).toEqual(expect.any(String));
    await json(
      wants.PUT(
        call("/api/builder/wants", {
          method: "PUT",
          body: { wants: ["clients", "clients"], terms: {} },
        }),
      ),
      400,
    );

    await json(
      papers.PUT(
        call("/api/builder/papers", {
          method: "PUT",
          body: { held: [{ kind: "insurance", goodUntil: "2027-01-31" }] },
        }),
      ),
    );
    expect(await json(papers.GET(call("/api/builder/papers")))).toMatchObject({
      papers: [{ kind: "insurance", goodUntil: "2027-01-31" }],
    });

    expect(await json(noticeSetting.GET(call("/api/builder/notices")))).toEqual(
      {
        muted: false,
        sending: false,
      },
    );
    await json(
      noticeSetting.PUT(
        call("/api/builder/notices", { method: "PUT", body: { muted: true } }),
      ),
    );
    expect(await json(noticeSetting.GET(call("/api/builder/notices")))).toEqual(
      {
        muted: true,
        sending: false,
      },
    );
  });

  it("carry an agreement from opened to paid, with the other side acting only through the link", async () => {
    const { exchange } = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", { method: "POST", body: agreement }),
      ),
      201,
    );
    const { url } = await json<{ url: string }>(
      link.POST(
        call(`/api/builder/exchanges/${exchange.id}/link`, { method: "POST" }),
        id(exchange.id),
      ),
      201,
    );
    expect(url).toMatch(/^https:\/\/bp\.test\/x\/[\w-]{20,}$/);
    const key = tokenOf(url);

    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({
      from: "Owner Person",
      can: ["signed", "declined"],
    });
    // Out of order, malformed and unknown are each refused in their own way.
    await json(
      publicLink.POST(
        call(`/api/exchanges/${key}`, {
          method: "POST",
          body: { did: "paid" },
        }),
        token(key),
      ),
      409,
    );
    await json(
      publicLink.POST(
        call(`/api/exchanges/${key}`, {
          method: "POST",
          body: { did: "sent" },
        }),
        token(key),
      ),
      400,
    );
    await json(
      publicLink.GET(call("/api/exchanges/nope"), token("x".repeat(24))),
      404,
    );
    await json(
      publicLink.POST(
        call("/api/exchanges/nope", {
          method: "POST",
          body: { did: "signed" },
        }),
        token("x".repeat(24)),
      ),
      404,
    );
    await json(
      publicLink.POST(
        call(`/api/exchanges/${key}`, {
          method: "POST",
          body: { did: "signed", note: "Dana Reyes", address: "9 Oak Ave" },
        }),
        token(key),
      ),
    );

    // The owner can't sign for them, but does mark the work delivered.
    await json(
      moves.POST(
        call(`/api/builder/exchanges/${exchange.id}/moves`, {
          method: "POST",
          body: { did: "signed" },
        }),
        id(exchange.id),
      ),
      409,
    );
    const delivered = await json<Stored>(
      moves.POST(
        call(`/api/builder/exchanges/${exchange.id}/moves`, {
          method: "POST",
          body: { did: "delivered" },
        }),
        id(exchange.id),
      ),
    );
    expect(
      delivered.exchange.moves.map((move) => [move.did, move.via]),
    ).toEqual([
      ["sent", "owner"],
      ["signed", "link"],
      ["delivered", "owner"],
    ]);
    await json(
      publicLink.POST(
        call(`/api/exchanges/${key}`, {
          method: "POST",
          body: { did: "paid" },
        }),
        token(key),
      ),
    );
    await json(
      seen.POST(
        call(`/api/builder/exchanges/${exchange.id}/seen`, { method: "POST" }),
        id(exchange.id),
      ),
    );
    const listed = await json<{ exchanges: Stored["exchange"][] }>(
      exchanges.GET(call("/api/builder/exchanges")),
    );
    expect(listed.exchanges[0]?.moves.at(-1)).toMatchObject({
      did: "paid",
      by: "them",
      via: "link",
    });
    await json(
      seen.POST(
        call("/api/builder/exchanges/missing/seen", { method: "POST" }),
        id("missing"),
      ),
      400,
    );
  });
});

/** One project record the owner owns: its site, and the picture its site showed. */
function seedProject(
  into: ReturnType<typeof installAdminNetworkFixture>,
  id = "puckapi",
) {
  const at = "2026-11-10T12:00:00.000Z";
  const owner = { kind: "person", id: "owner" };
  into.seed(`projectRecords/${id}`, {
    id,
    name: "puckapi",
    line: "A hockey stats API",
    status: "active",
    visibility: "private",
    members: { owner: "owner" },
    memberIds: ["owner"],
    createdAt: at,
    createdBy: owner,
    updatedAt: at,
    revision: 1,
  });
  into.seed(`projectRecords/${id}/recordSources/site`, {
    id: "site",
    projectId: id,
    kind: "site",
    key: "site:puckapi.dev",
    label: "puckapi.dev",
    url: "https://puckapi.dev/",
    countsPublicly: true,
    attachedBy: owner,
    attachedAt: at,
  });
  into.seed(`projectRecords/${id}/recordFacts/site`, {
    sourceId: "site",
    kind: "site",
    readAt: at,
    lines: [],
    picture: {
      url: "https://puckapi.dev/og.png",
      source: "https://puckapi.dev/",
    },
  });
}

describe("a shared project", () => {
  it("counts an open, takes the reader's question, and refuses both on a dead link", async () => {
    seedProject(fixture);
    const { exchange } = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", {
          method: "POST",
          body: {
            kind: "share",
            subject: "puckapi",
            with: { kind: "person", name: "Tasha Okafor" },
            about: { projectId: "puckapi" },
            note: "The API behind it.",
            sent: true,
          },
        }),
      ),
      201,
    );
    const { url } = await json<{ url: string }>(
      link.POST(
        call(`/api/builder/exchanges/${exchange.id}/link`, { method: "POST" }),
        id(exchange.id),
      ),
      201,
    );
    const key = tokenOf(url);
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({
      kind: "share",
      canAsk: true,
      note: "The API behind it.",
      project: { name: "puckapi" },
    });
    expect(
      await json(
        opened.POST(
          call(`/api/exchanges/${key}/open`, { method: "POST" }),
          token(key),
        ),
      ),
    ).toEqual({ counted: true });
    expect(
      await json(
        opened.POST(
          call(`/api/exchanges/${key}/open`, { method: "POST" }),
          token(key),
        ),
      ),
    ).toEqual({ counted: false });
    await json(
      asked.POST(
        call(`/api/exchanges/${key}/ask`, { method: "POST", body: {} }),
        token(key),
      ),
      400,
    );
    const back = await json<{ url: string }>(
      asked.POST(
        call(`/api/exchanges/${key}/ask`, {
          method: "POST",
          body: { question: "Can we use it?" },
        }),
        token(key),
      ),
      201,
    );
    expect(back.url).toMatch(/\/x\/[\w-]{20,}$/);
    await json(
      asked.POST(
        call("/api/exchanges/nope/ask", {
          method: "POST",
          body: { question: "Hello?" },
        }),
        token("x".repeat(24)),
      ),
      404,
    );
    const listed = await json<{
      exchanges: { kind: string; opens: string[]; subject: string }[];
    }>(exchanges.GET(call("/api/builder/exchanges")));
    expect(
      listed.exchanges.find((item) => item.kind === "share")?.opens,
    ).toHaveLength(1);
    expect(
      listed.exchanges.find((item) => item.kind === "answer")?.subject,
    ).toBe("Can we use it?");
  });
});

describe("a shared project is its record", () => {
  it("shows the reader the project and its picture, until the project is gone", async () => {
    const fixture = installAdminNetworkFixture("owner", "owner@example.org");
    fixture.seed("builders/owner", {
      uid: "owner",
      name: "Owner Person",
      handle: "owner",
      email: "owner@example.org",
      status: "active",
      privacy: "private",
      createdAt: "2026-11-01T00:00:00.000Z",
      lastActiveAt: "2026-11-01T00:00:00.000Z",
    });
    seedProject(fixture);
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: RequestInfo | URL) => {
      asked.push(String(url));
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: { "Content-Type": "image/png" },
      });
    });
    const { exchange } = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", {
          method: "POST",
          body: {
            kind: "share",
            subject: "puckapi",
            with: { kind: "person", name: "Tasha Okafor", github: "tasha-o" },
            about: { projectId: "puckapi" },
            sent: true,
          },
        }),
      ),
      201,
    );
    const { url } = await json<{ url: string }>(
      link.POST(
        call(`/api/builder/exchanges/${exchange.id}/link`, { method: "POST" }),
        id(exchange.id),
      ),
      201,
    );
    const key = tokenOf(url);
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({
      project: { name: "puckapi", liveUrl: "puckapi.dev", picture: true },
    });
    // The route reads the picture only through the resolved-address check and a
    // pinned connection, never a bare fetch; serving the bytes is covered in
    // projectRecord/check/picture.test.ts with its own resolver.
    await sharedPicture.GET(call(`/api/exchanges/${key}/picture`), token(key));
    expect(asked).toEqual([]);
    expect(
      (
        await sharedPicture.GET(
          call("/api/exchanges/nope/picture"),
          token("x".repeat(24)),
        )
      ).status,
    ).toBe(404);

    // The reader says they would use it, and passes it on to someone else.
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({ canPassOn: true, saidWouldUse: false });
    await json(
      wouldUse.POST(
        call(`/api/exchanges/${key}/would-use`, { method: "POST" }),
        token(key),
      ),
    );
    await json(
      passOnRoute.POST(
        call(`/api/exchanges/${key}/pass-on`, { method: "POST", body: {} }),
        token(key),
      ),
      400,
    );
    const passed = await json<{ url: string }>(
      passOnRoute.POST(
        call(`/api/exchanges/${key}/pass-on`, {
          method: "POST",
          body: { to: "Sam Ortiz" },
        }),
        token(key),
      ),
      201,
    );
    const samKey = tokenOf(passed.url);
    expect(
      await json(
        publicLink.GET(call(`/api/exchanges/${samKey}`), token(samKey)),
      ),
    ).toMatchObject({ to: "Sam Ortiz", saidWouldUse: false });
    const after = await json<{
      exchanges: {
        with: { name: string };
        passedOnBy?: string;
        wouldUseAt?: string;
      }[];
    }>(exchanges.GET(call("/api/builder/exchanges")));
    expect(
      after.exchanges.find((item) => item.with.name === "Sam Ortiz")
        ?.passedOnBy,
    ).toBe("Tasha Okafor");
    expect(
      after.exchanges.find((item) => item.with.name === "Tasha Okafor")
        ?.wouldUseAt,
    ).toBeTruthy();

    // Gone from the record: the project and the picture both close.
    fixture.values.delete("projectRecords/puckapi");
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({ project: null, canPassOn: false });
    expect(
      (
        await sharedPicture.GET(
          call(`/api/exchanges/${key}/picture`),
          token(key),
        )
      ).status,
    ).toBe(404);
    vi.unstubAllGlobals();
  });
});

describe("which project an exchange is about", () => {
  const open = (projectId: string) =>
    exchanges.POST(
      call("/api/builder/exchanges", {
        method: "POST",
        body: {
          kind: "share",
          subject: "puckapi",
          with: { kind: "person", name: "Tasha Okafor" },
          about: { projectId },
          sent: true,
        },
      }),
    );

  it("is a project record the person owns, kept by its id", async () => {
    seedProject(fixture);
    const first = await json<{
      exchange: { about: { projectId: string } };
    }>(open("puckapi"), 201);
    expect(first.exchange.about.projectId).toBe("puckapi");
  });

  it("is refused when the person owns no such project", async () => {
    seedProject(fixture);
    await json(open("owner/puckapi"), 404);
    await json(open("not-a-project"), 404);
  });

  it("opens without a project for an exchange written about a Grid entry", async () => {
    seedProject(fixture);
    fixture.seed("builders/owner/exchanges/old", {
      id: "old",
      kind: "share",
      subject: "puckapi",
      with: { kind: "person", name: "Tasha Okafor" },
      about: { projectId: "owner/puckapi" },
      opens: [],
      moves: [
        {
          at: "2026-11-10T12:00:00.000Z",
          by: "you",
          did: "sent",
          via: "owner",
        },
      ],
      seenAt: "2026-11-10T12:00:00.000Z",
      createdAt: "2026-11-10T12:00:00.000Z",
      updatedAt: "2026-11-10T12:00:00.000Z",
    });
    const { url } = await json<{ url: string }>(
      link.POST(
        call("/api/builder/exchanges/old/link", { method: "POST" }),
        id("old"),
      ),
      201,
    );
    const key = tokenOf(url);
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({ project: null });
  });
});

describe("the notices run", () => {
  it("needs the cron secret, stays off without the flag, and says so without a mail provider", async () => {
    await json(
      notices.GET(call("/api/cron/record-notices", { signedIn: false })),
      401,
    );
    const run = () =>
      notices.GET(call("/api/cron/record-notices", { secret: "cron-secret" }));
    expect(await json(run())).toEqual({
      sent: 0,
      skipped: "RECORD_NOTICES is not 1",
    });
    vi.stubEnv("RECORD_NOTICES", "1");
    vi.spyOn(mail, "configuredMailer").mockResolvedValue(null);
    expect(await json(run())).toEqual({
      sent: 0,
      skipped: "no mail provider is set up",
    });
  });

  it("sends one message when the flag is on and someone answered", async () => {
    const sent: OutgoingEmail[] = [];
    vi.stubEnv("RECORD_NOTICES", "1");
    vi.spyOn(mail, "configuredMailer").mockResolvedValue({
      send: (email) => {
        sent.push(email);
        return Promise.resolve();
      },
    });
    const { exchange } = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", {
          method: "POST",
          body: {
            kind: "question",
            subject: "Would you try it?",
            with: { kind: "person", name: "Dana" },
            sent: true,
          },
        }),
      ),
      201,
    );
    const { url } = await json<{ url: string }>(
      link.POST(
        call(`/api/builder/exchanges/${exchange.id}/link`, { method: "POST" }),
        id(exchange.id),
      ),
      201,
    );
    const key = tokenOf(url);
    await json(
      publicLink.POST(
        call(`/api/exchanges/${key}`, {
          method: "POST",
          body: { did: "answered", note: "Yes." },
        }),
        token(key),
      ),
    );
    expect(
      await json(
        notices.GET(
          call("/api/cron/record-notices", { secret: "cron-secret" }),
        ),
      ),
    ).toEqual({ sent: 1, outcomes: { sent: 1 } });
    expect(sent).toEqual([
      expect.objectContaining({
        to: "owner@example.org",
        subject: "Dana answered: Yes.",
      }),
    ]);

    // News that follows soon after is held, so a link passed around a room
    // is one message and not twenty.
    const shared = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", {
          method: "POST",
          body: {
            kind: "share",
            subject: "puckapi",
            with: { kind: "person", name: "Tasha Okafor" },
            sent: true,
          },
        }),
      ),
      201,
    );
    const second = await json<{ url: string }>(
      link.POST(
        call(`/api/builder/exchanges/${shared.exchange.id}/link`, {
          method: "POST",
        }),
        id(shared.exchange.id),
      ),
      201,
    );
    await json(
      opened.POST(
        call(`/api/exchanges/${tokenOf(second.url)}/open`, { method: "POST" }),
        token(tokenOf(second.url)),
      ),
    );
    expect(
      await json(
        notices.GET(
          call("/api/cron/record-notices", { secret: "cron-secret" }),
        ),
      ),
    ).toEqual({ sent: 0, outcomes: { held: 1 } });
    expect(sent).toHaveLength(1);
  });

  it("names the sender plainly when their stored record can't be read", async () => {
    restoreAdminNetworkFixture();
    // A bare record, as an old or half-written account might have.
    installAdminNetworkFixture("owner", "owner@example.org");
    expect(await senderName("owner")).toBe("Someone in Buffalo");
    expect(await senderName("nobody")).toBe("Someone in Buffalo");
  });
});
