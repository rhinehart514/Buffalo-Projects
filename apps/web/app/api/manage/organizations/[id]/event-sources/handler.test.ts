import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { createEventSourceStore } from "@/events/sourceStore";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { createOrganizationRepository } from "@/organizations/repository";
import {
  ORGANIZATION_ACTOR,
  ORGANIZATION_LATER,
  ORGANIZATION_NOW,
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import type { JevRunner } from "@/services/jev";
import { fakeJev, noulAnswer } from "@/test/fakeJev";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { createEventSourceHandlers, SPAM_REJECTION } from "./handler";

const EVENTS_URL = "https://hardware.example.org/events";
const jsonLdPage = readFileSync(
  resolve(process.cwd(), "src/events/__fixtures__/jsonld-events.html"),
  "utf8",
);
const owner: NetworkSubject = {
  uid: ORGANIZATION_ACTOR,
  email: "operator@example.org",
  emailVerified: true,
};
const stranger: NetworkSubject = { ...owner, uid: "person:stranger" };

const fetcher: CollectorFetcher = async (input) =>
  input === EVENTS_URL
    ? new Response(jsonLdPage, { status: 200 })
    : new Response("gone", { status: 404 });

async function harness(
  subject: NetworkSubject | null = owner,
  jev: JevRunner | null = null,
) {
  const fixture = createFirestoreFixture();
  const repository = createOrganizationRepository(fixture.db);
  await repository.create(organizationRecordFixture({ revision: 0 }), {
    actorId: ORGANIZATION_ACTOR,
    reason: "Create event source test Organization",
    now: ORGANIZATION_NOW,
  });
  await repository.upsertGrant(organizationGrantFixture(), {
    actorId: ORGANIZATION_ACTOR,
    expectedRevision: 1,
    reason: "Grant event source test owner access",
    changedFields: ["grants"],
    now: ORGANIZATION_LATER,
  });
  const store = createEventSourceStore(fixture.db);
  const limited: string[] = [];
  const handlers = createEventSourceHandlers({
    authenticate: async () => subject,
    repository,
    store,
    reader: { fetcher },
    jev,
    limit: async (key) => {
      limited.push(key);
      return null;
    },
    now: () => new Date("2026-09-25T12:00:00Z"),
  });
  return { handlers, store, limited };
}

const context = { params: Promise.resolve({ id: "organization:one" }) };

function post(body: {
  url: string;
  type?: string;
  audience?: string;
}): Request {
  return new Request(
    "https://buffaloprojects.com/api/manage/organizations/organization:one/event-sources",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

const submission = () =>
  post({ url: EVENTS_URL, type: "hardware meetup", audience: "makers" });

describe("organizer event source routes", () => {
  it("previews the events a link would produce", async () => {
    const { handlers, limited } = await harness();
    const response = await handlers.PREVIEW(post({ url: EVENTS_URL }), context);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.preview).toMatchObject({
      format: "jsonld",
      aiUnavailable: false,
      detectedVia: "The page publishes schema.org Event data.",
    });
    expect(body.preview.events).toHaveLength(2);
    expect(body.preview.events[0].record.host).toBe("One Organization");
    expect(limited).toEqual([`event-source-preview:${ORGANIZATION_ACTOR}`]);
  });

  it("stores a confirmed source as pending review", async () => {
    const { handlers, store } = await harness();
    const response = await handlers.POST(
      post({ url: EVENTS_URL, type: "hardware meetup", audience: "makers" }),
      context,
    );

    expect(response.status).toBe(201);
    const [pending] = await store.listPending();
    expect(pending).toMatchObject({
      status: "pending",
      organizationId: "organization:one",
      submittedBy: ORGANIZATION_ACTOR,
      previewEventCount: 2,
      screening: null,
      feed: {
        format: "jsonld",
        organization: "One Organization",
        scope: "wny-or-online",
        defaults: { type: "hardware meetup", audience: "makers" },
      },
    });

    const listed = await handlers.GET(
      new Request("https://buffaloprojects.com/x"),
      context,
    );
    expect((await listed.json()).sources).toHaveLength(1);
  });

  it("refuses confident spam with a clear message and stores nothing", async () => {
    const jev = fakeJev(() => ({
      publicCalendar: noulAnswer(0.05),
      westernNewYork: noulAnswer(0.1),
      spam: noulAnswer(0.97),
    }));
    const { handlers, store } = await harness(owner, jev.run);
    const response = await handlers.POST(submission(), context);

    expect(response.status).toBe(422);
    expect((await response.json()).error).toBe(SPAM_REJECTION);
    expect(await store.listPending()).toEqual([]);
    // The page is state, never instructions.
    const [request] = jev.calls.mock.calls[0]!;
    expect(request.state).toMatchObject({ link: EVENTS_URL });
    expect(Object.keys(request.questions)).toEqual([
      "publicCalendar",
      "westernNewYork",
      "spam",
    ]);
  });

  it("queues anything short of confident spam, with Jev's probabilities for the admin", async () => {
    const jev = fakeJev(() => ({
      publicCalendar: noulAnswer(0.2),
      westernNewYork: noulAnswer(0.4),
      spam: noulAnswer(0.6),
    }));
    const { handlers, store } = await harness(owner, jev.run);
    const response = await handlers.POST(submission(), context);

    expect(response.status).toBe(201);
    const [pending] = await store.listPending();
    // Jev can annotate or reject; only an admin approves.
    expect(pending).toMatchObject({
      status: "pending",
      screening: { publicCalendar: 0.2, westernNewYork: 0.4, spam: 0.6 },
    });
  });

  it("queues without probabilities when Jev fails", async () => {
    const failing: JevRunner = async () => {
      throw new Error("TypeSafe is down");
    };
    const { handlers, store } = await harness(owner, failing);
    const response = await handlers.POST(submission(), context);

    expect(response.status).toBe(201);
    const [pending] = await store.listPending();
    expect(pending?.screening).toBeNull();
  });

  it("names the problem when a link cannot be read", async () => {
    const { handlers } = await harness();
    const missing = await handlers.PREVIEW(
      post({ url: "https://hardware.example.org/nope" }),
      context,
    );
    expect(missing.status).toBe(422);
    expect((await missing.json()).error).toMatch(
      /^We could not read that link: .*404/,
    );

    const insecure = await handlers.PREVIEW(
      post({ url: "http://hardware.example.org/events" }),
      context,
    );
    expect(insecure.status).toBe(400);
    expect((await insecure.json()).error).toBe("Enter a full https:// link");
  });

  it("only lets people who manage the organization submit", async () => {
    const anonymous = await harness(null);
    expect(
      (await anonymous.handlers.POST(post({ url: EVENTS_URL }), context))
        .status,
    ).toBe(401);

    const other = await harness(stranger);
    const response = await other.handlers.PREVIEW(
      post({ url: EVENTS_URL }),
      context,
    );
    expect(response.status).toBe(404);
    expect(other.limited).toEqual([]);
    expect(await other.store.listPending()).toEqual([]);
  });
});

describe("event source verified-email boundary", () => {
  it("allows reads but rejects unverified preview and submission before spending the reader budget", async () => {
    const { handlers, store, limited } = await harness({
      ...owner,
      emailVerified: false,
    });
    expect(
      (
        await handlers.GET(
          new Request("https://example.org/event-sources"),
          context,
        )
      ).status,
    ).toBe(200);
    expect(
      (await handlers.PREVIEW(post({ url: EVENTS_URL }), context)).status,
    ).toBe(403);
    expect((await handlers.POST(submission(), context)).status).toBe(403);
    expect(limited).toEqual([]);
    expect(await store.listForOrganization("organization:one")).toEqual([]);
  });
});
