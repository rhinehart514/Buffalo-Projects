import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as notices from "../../../cron/record-notices/route";
import * as publicLink from "../../../exchanges/[token]/route";
import * as noticeSetting from "../../notices/route";
import * as link from "../[id]/link/route";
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
      noticeSetting.GET(call("/api/builder/notices", { signedIn: false })),
    ]) {
      expect((await response).status).toBe(401);
    }
  });

  it("save and read back the notice setting", async () => {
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

  it("carry an agreement from opened to signed, with the other side acting only through the link", async () => {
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

    // Paying comes only after delivery, which the owner hasn't marked.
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
    const listed = await json<{ exchanges: Stored["exchange"][] }>(
      exchanges.GET(call("/api/builder/exchanges")),
    );
    expect(listed.exchanges[0]?.moves.at(-1)).toMatchObject({
      did: "signed",
      by: "them",
      via: "link",
    });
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

describe("a project shared the old way", () => {
  it("is no longer opened by its link, takes no move, and stays out of the list", async () => {
    fixture.seed("builders/owner/exchanges/old", {
      id: "old",
      kind: "share",
      subject: "puckapi",
      with: { kind: "person", name: "Tasha Okafor" },
      about: { projectId: "puckapi" },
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
      await json(
        publicLink.GET(call(`/api/exchanges/${key}`), token(key)),
        410,
      ),
    ).toEqual({ error: "This link is no longer active." });
    await json(
      publicLink.POST(
        call(`/api/exchanges/${key}`, {
          method: "POST",
          body: { did: "answered", note: "Hi" },
        }),
        token(key),
      ),
      410,
    );
    expect(await json(exchanges.GET(call("/api/builder/exchanges")))).toEqual({
      exchanges: [],
    });
  });

  it("can't be opened anew", async () => {
    await json(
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
      400,
    );
  });
});

describe("which project an exchange is about", () => {
  const open = (projectId: string) =>
    exchanges.POST(
      call("/api/builder/exchanges", {
        method: "POST",
        body: {
          kind: "question",
          subject: "Would you try puckapi?",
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
});

describe("the notices run", () => {
  /** No agent asked to be called. */
  const NONE = { events: 0, outcomes: {} };

  it("needs the cron secret, stays off without the flag, and says so without a mail provider", async () => {
    await json(
      notices.GET(call("/api/cron/record-notices", { signedIn: false })),
      401,
    );
    const run = () =>
      notices.GET(call("/api/cron/record-notices", { secret: "cron-secret" }));
    expect(await json(run())).toEqual({
      calls: NONE,
      sent: 0,
      skipped: "RECORD_NOTICES is not 1",
    });
    vi.stubEnv("RECORD_NOTICES", "1");
    vi.spyOn(mail, "configuredMailer").mockResolvedValue(null);
    expect(await json(run())).toEqual({
      calls: NONE,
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
    ).toEqual({ calls: NONE, sent: 1, outcomes: { sent: 1 } });
    expect(sent).toEqual([
      expect.objectContaining({
        to: "owner@example.org",
        subject: "Dana answered: Yes.",
      }),
    ]);

    // News that follows soon after is held, so a busy afternoon is one
    // message and not twenty.
    const again = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", {
          method: "POST",
          body: {
            kind: "question",
            subject: "And next month?",
            with: { kind: "person", name: "Dana" },
            sent: true,
          },
        }),
      ),
      201,
    );
    const second = await json<{ url: string }>(
      link.POST(
        call(`/api/builder/exchanges/${again.exchange.id}/link`, {
          method: "POST",
        }),
        id(again.exchange.id),
      ),
      201,
    );
    await json(
      publicLink.POST(
        call(`/api/exchanges/${tokenOf(second.url)}`, {
          method: "POST",
          body: { did: "declined" },
        }),
        token(tokenOf(second.url)),
      ),
    );
    expect(
      await json(
        notices.GET(
          call("/api/cron/record-notices", { secret: "cron-secret" }),
        ),
      ),
    ).toEqual({ calls: NONE, sent: 0, outcomes: { held: 1 } });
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
