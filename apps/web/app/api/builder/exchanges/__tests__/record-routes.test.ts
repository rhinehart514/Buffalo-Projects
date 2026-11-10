import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as adminAsks from "../../../admin/employer-asks/route";
import * as notices from "../../../cron/record-notices/route";
import * as employerAsks from "../../../employer-asks/[token]/route";
import * as asked from "../../../exchanges/[token]/ask/route";
import * as opened from "../../../exchanges/[token]/open/route";
import * as passOnRoute from "../../../exchanges/[token]/pass-on/route";
import * as sharedPicture from "../../../exchanges/[token]/picture/route";
import * as publicLink from "../../../exchanges/[token]/route";
import * as wouldUse from "../../../exchanges/[token]/would-use/route";
import * as links from "../../../project-import/links/route";
import * as ownPicture from "../../../project-import/picture/route";
import * as importState from "../../../project-import/route";
import * as questions from "../../../questions/[token]/route";
import * as askLink from "../../ask-link/route";
import * as noticeSetting from "../../notices/route";
import * as papers from "../../papers/route";
import * as wants from "../../wants/route";
import * as link from "../[id]/link/route";
import * as moves from "../[id]/moves/route";
import * as seen from "../[id]/seen/route";
import * as exchanges from "../route";

import { senderName } from "@/exchanges/http";
import * as adminAuth from "@/lib/http/adminAuth";
import * as mail from "@/services/mailer";
import type { OutgoingEmail } from "@/services/mailer";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { routeOperator } from "@/test/buildRouteAccess";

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

beforeEach(() => {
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
      askLink.GET(call("/api/builder/ask-link", { signedIn: false })),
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

  it("let someone put a question through a person's link, and stop the old link when a new one is made", async () => {
    expect(await json(askLink.GET(call("/api/builder/ask-link")))).toEqual({
      url: null,
    });
    const first = await json<{ url: string }>(
      askLink.POST(call("/api/builder/ask-link", { method: "POST" })),
      201,
    );
    const key = tokenOf(first.url);
    expect(
      await json(questions.GET(call(`/api/questions/${key}`), token(key))),
    ).toEqual({ name: "Owner Person" });
    await json(
      questions.POST(
        call(`/api/questions/${key}`, { method: "POST", body: { from: "" } }),
        token(key),
      ),
      400,
    );
    const asked = await json<{ url: string }>(
      questions.POST(
        call(`/api/questions/${key}`, {
          method: "POST",
          body: { from: "Priya Shah", question: "Free in January?" },
        }),
        token(key),
      ),
      201,
    );
    const back = tokenOf(asked.url);
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${back}`), token(back))),
    ).toMatchObject({ kind: "answer", to: "Priya Shah", can: [] });

    await json(
      askLink.POST(call("/api/builder/ask-link", { method: "POST" })),
      201,
    );
    await json(questions.GET(call(`/api/questions/${key}`), token(key)), 404);
    await json(
      questions.POST(
        call(`/api/questions/${key}`, {
          method: "POST",
          body: { from: "Priya Shah", question: "Still there?" },
        }),
        token(key),
      ),
      404,
    );
  });
});

describe("a shared project", () => {
  it("counts an open, takes the reader's question, and refuses both on a dead link", async () => {
    const { exchange } = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", {
          method: "POST",
          body: {
            kind: "share",
            subject: "puckapi",
            with: { kind: "person", name: "Tasha Okafor" },
            about: { projectId: "owner/puckapi" },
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
      project: null,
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

describe("how far a shared project is let out", () => {
  const imported = (sharing: string, team: string[] = []) => ({
    login: "owner",
    importedAt: "2026-11-10T12:00:00.000Z",
    source: "oauth",
    projects: [
      {
        fullName: "owner/puckapi",
        name: "puckapi",
        owner: "owner",
        ownerIsOrg: false,
        private: false,
        description: "A hockey stats API",
        topics: [],
        languages: [],
        liveUrl: "https://puckapi.dev",
        liveUrlSource: "homepage",
        liveStatus: 200,
        lastDeploy: null,
        pictureUrl: "https://puckapi.dev/og.png",
        pushedAt: "2026-11-09T12:00:00.000Z",
        commits30d: 3,
        commitsCapped: false,
        agentCommits30d: 0,
        activeDays30d: 2,
        people: ["owner"],
        agents: [],
        stage: "live",
        findings: [],
      },
    ],
    choices: { "owner/puckapi": { show: true, sharing, team } },
  });

  it("shows the reader the project and its picture, until the owner takes it back", async () => {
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
    fixture.seed("builders/owner/projectImport/state", imported("link"));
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
            about: { projectId: "owner/puckapi" },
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
    const picture = await sharedPicture.GET(
      call(`/api/exchanges/${key}/picture`),
      token(key),
    );
    expect(picture.status).toBe(200);
    expect(picture.headers.get("Content-Type")).toBe("image/png");
    const own = await ownPicture.GET(
      call("/api/project-import/picture?repo=owner/puckapi"),
    );
    expect(own.status).toBe(200);
    expect(asked).toEqual([
      "https://puckapi.dev/og.png",
      "https://puckapi.dev/og.png",
    ]);
    expect(
      (
        await ownPicture.GET(
          call("/api/project-import/picture?repo=owner/other"),
        )
      ).status,
    ).toBe(404);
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

    // A team project opens only for the people on it, and can't be passed on.
    fixture.seed("builders/owner/projectImport/state", imported("team"));
    await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key)), 404);
    fixture.seed(
      "builders/owner/projectImport/state",
      imported("team", ["tasha-o"]),
    );
    expect(
      await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key))),
    ).toMatchObject({ canPassOn: false });
    await json(
      passOnRoute.POST(
        call(`/api/exchanges/${key}/pass-on`, {
          method: "POST",
          body: { to: "Someone Else" },
        }),
        token(key),
      ),
      404,
    );

    // Private: the link and the picture both close.
    fixture.seed("builders/owner/projectImport/state", imported("private"));
    await json(publicLink.GET(call(`/api/exchanges/${key}`), token(key)), 404);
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

describe("pooled questions to an employer", () => {
  const ask = {
    kind: "ask",
    subject: "Is Controls Engineer still open?",
    with: { kind: "organization", name: "Moog", organizationSlug: "moog" },
    about: { jobId: "job-1" },
    sent: true,
  };

  it("show an operator counts only, issue one link, and deliver the employer's answer", async () => {
    await json(
      adminAsks.GET(call("/api/admin/employer-asks", { signedIn: false })),
      401,
    );
    vi.spyOn(adminAuth, "verifyAdmin").mockResolvedValue(routeOperator);
    const { exchange } = await json<Stored>(
      exchanges.POST(
        call("/api/builder/exchanges", { method: "POST", body: ask }),
      ),
      201,
    );
    const report = await json<{
      employers: {
        organizationSlug: string;
        waiting: number;
        next: object[];
      }[];
    }>(adminAsks.GET(call("/api/admin/employer-asks")));
    expect(report.employers).toEqual([
      expect.objectContaining({ organizationSlug: "moog", waiting: 1 }),
    ]);
    expect(JSON.stringify(report)).not.toContain("owner");

    await json(
      adminAsks.POST(
        call("/api/admin/employer-asks", { method: "POST", body: {} }),
      ),
      400,
    );
    await json(
      adminAsks.POST(
        call("/api/admin/employer-asks", {
          method: "POST",
          body: { organizationSlug: "nobody" },
        }),
      ),
      409,
    );
    const issued = await json<{ url: string; questions: number }>(
      adminAsks.POST(
        call("/api/admin/employer-asks", {
          method: "POST",
          body: { organizationSlug: "moog" },
        }),
      ),
      201,
    );
    expect(issued.questions).toBe(1);
    const key = tokenOf(issued.url);

    const view = await json<{ questions: { askId: string; askers: null }[] }>(
      employerAsks.GET(call(`/api/employer-asks/${key}`), token(key)),
    );
    expect(view.questions[0]?.askers).toBeNull();
    await json(
      employerAsks.POST(
        call(`/api/employer-asks/${key}`, {
          method: "POST",
          body: { reply: "open" },
        }),
        token(key),
      ),
      400,
    );
    await json(
      employerAsks.GET(call("/api/employer-asks/nope"), token("x".repeat(24))),
      404,
    );
    await json(
      employerAsks.POST(
        call("/api/employer-asks/nope", {
          method: "POST",
          body: { askId: "a", reply: "open" },
        }),
        token("x".repeat(24)),
      ),
      404,
    );
    await json(
      employerAsks.POST(
        call(`/api/employer-asks/${key}`, {
          method: "POST",
          body: { askId: view.questions[0]?.askId, reply: "open" },
        }),
        token(key),
      ),
    );
    const listed = await json<{ exchanges: Stored["exchange"][] }>(
      exchanges.GET(call("/api/builder/exchanges")),
    );
    expect(
      listed.exchanges.find((item) => item.id === exchange.id)?.moves.at(-1),
    ).toMatchObject({ did: "answered", by: "them", via: "link" });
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
            kind: "ask",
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

  it("adds a project by its address, and takes it back off", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          '<meta property="og:site_name" content="Ziggy&#39;s"><meta property="og:image" content="/menu.png">',
          { headers: { "Content-Type": "text/html" } },
        ),
    );
    const added = await json<{ id: string; name: string }>(
      links.POST(
        call("/api/project-import/links", {
          method: "POST",
          body: { url: "ziggys.example.com" },
        }),
      ),
      201,
    );
    expect(added).toEqual({ id: "link/ziggys.example.com", name: "Ziggy's" });
    await json(
      links.POST(
        call("/api/project-import/links", {
          method: "POST",
          body: { url: "http://localhost:3000" },
        }),
      ),
      422,
    );
    const read = async () =>
      (
        await json<{
          state: { login: string; linked: { fullName: string }[] };
        }>(importState.GET(call("/api/project-import")))
      ).state;
    // Someone who never connected GitHub still gets a table to hold it.
    expect(await read()).toMatchObject({
      login: "",
      linked: [{ fullName: "link/ziggys.example.com" }],
    });
    await json(
      links.DELETE(
        call("/api/project-import/links", {
          method: "DELETE",
          body: { id: added.id },
        }),
      ),
    );
    expect((await read()).linked).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("names the sender plainly when their stored record can't be read", async () => {
    restoreAdminNetworkFixture();
    // A bare record, as an old or half-written account might have.
    installAdminNetworkFixture("owner", "owner@example.org");
    expect(await senderName("owner")).toBe("Someone in Buffalo");
    expect(await senderName("nobody")).toBe("Someone in Buffalo");
  });
});
