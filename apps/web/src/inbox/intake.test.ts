import { describe, expect, it } from "vitest";

import { FORWARDED_NEWSLETTER_HTML } from "./__fixtures__/emails";
import {
  inboxMessageId,
  createInboxWebhookHandler,
  type InboxLogDetail,
} from "./intake";
import type { ReceivedEmail } from "./resend";
import { signPayload } from "./signature";
import { createInboxStore } from "./store";

import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";
import type { JevRunner } from "@/services/jev";
import { agreeableJev } from "@/test/fakeJev";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const SECRET = `whsec_${Buffer.from("inbox-intake-secret").toString("base64")}`;
const NOW = new Date("2026-10-16T12:00:00Z");

const lakeside: OrganizationRecordV1 = {
  schemaVersion: 1,
  id: "organization:lakeside",
  slug: "lakeside-makers",
  displayName: "Lakeside Makers",
  aliases: [],
  identityState: "reviewed",
  lifecycle: "active",
  stewardship: "stewarded",
  canonicalWebsite: null,
  authoredDescription: null,
  authoredLinks: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  revision: 1,
};

const email: ReceivedEmail = {
  id: "email-1",
  from: "Pat Example <pat@example.com>",
  subject: "Fwd: October at the shop",
  html: FORWARDED_NEWSLETTER_HTML,
  text: null,
  message_id: "<abc@mail.example>",
  authentication: { spf: "pass", dkim: "pass", dmarc: "pass" },
  attachments: [],
};

function webhook(
  to: string,
  options: {
    emailId?: string;
    messageId?: string | null;
    secret?: string;
    signature?: string | null;
  } = {},
): Request {
  const body = JSON.stringify({
    type: "email.received",
    created_at: NOW.toISOString(),
    data: {
      email_id: options.emailId ?? "email-1",
      from: "pat@example.com",
      to: [to],
      received_for: [to],
      message_id:
        options.messageId === undefined
          ? "<abc@mail.example>"
          : options.messageId,
      subject: "Fwd: October at the shop",
      attachments: [],
    },
  });
  const timestamp = String(Math.floor(NOW.getTime() / 1000));
  const signature =
    options.signature === undefined
      ? `v1,${signPayload(options.secret ?? SECRET, "msg_1", timestamp, body)}`
      : options.signature;
  const headers = new Headers({
    "content-type": "application/json",
    "svix-id": "msg_1",
    "svix-timestamp": timestamp,
  });
  if (signature !== null) {
    headers.set("svix-signature", signature);
  }
  return new Request("https://buffaloprojects.com/api/inbox/email", {
    method: "POST",
    headers,
    body,
  });
}

function harness(
  overrides: {
    jev?: JevRunner | null;
    secret?: string | null;
    enabled?: boolean;
  } = {},
) {
  const fixture = createFirestoreFixture();
  const store = createInboxStore(fixture.db);
  const fetched: string[] = [];
  const logs: InboxLogDetail[] = [];
  const handle = createInboxWebhookHandler({
    enabled: () => overrides.enabled ?? true,
    secret: () => (overrides.secret === undefined ? SECRET : overrides.secret),
    fetchEmail: async (id) => {
      fetched.push(id);
      return { ...email, id };
    },
    store,
    findOrganizationBySlug: async (slug) =>
      slug === lakeside.slug ? lakeside : null,
    jev: overrides.jev === undefined ? agreeableJev().run : overrides.jev,
    published: () => [],
    limit: async () => null,
    log: (_message, detail) => logs.push(detail),
    now: () => NOW,
  });
  return { handle, store, fetched, logs, fixture };
}

describe("POST /api/inbox/email", () => {
  it("rejects without a configured secret, a signature, or a valid signature", async () => {
    const unconfigured = harness({ secret: null });
    expect(
      (
        await unconfigured.handle(
          webhook("lakeside-makers@in.buffaloprojects.com"),
        )
      ).status,
    ).toBe(503);

    const { handle, fetched, fixture } = harness();
    expect(
      (
        await handle(
          webhook("lakeside-makers@in.buffaloprojects.com", {
            signature: null,
          }),
        )
      ).status,
    ).toBe(401);
    const forged = `whsec_${Buffer.from("forged").toString("base64")}`;
    expect(
      (
        await handle(
          webhook("lakeside-makers@in.buffaloprojects.com", { secret: forged }),
        )
      ).status,
    ).toBe(401);
    expect(fetched).toEqual([]);
    expect(fixture.values.size).toBe(0);
  });

  it("stores an organization's newsletter as pending candidates, never as events", async () => {
    const { handle, store, fixture } = harness();
    const response = await handle(
      webhook("lakeside-makers@in.buffaloprojects.com"),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      ok: true,
      status: "in_review",
      candidates: 2,
    });

    const [message] = await store.listOpen();
    expect(message?.route).toEqual({
      kind: "organization",
      organizationId: "organization:lakeside",
      organizationSlug: "lakeside-makers",
      organizationName: "Lakeside Makers",
    });
    expect(message?.senderDomain).toBe("example.com");
    expect(message?.content).not.toMatch(/pat@example\.com|Pat Example/);
    expect(message?.contentExpiresAt).toBe("2026-11-15T12:00:00.000Z");
    expect(
      message?.candidates.every((candidate) => candidate.status === "pending"),
    ).toBe(true);
    expect(
      [...fixture.values.keys()].some((path) =>
        path.startsWith("eventRecords/"),
      ),
    ).toBe(false);
  });

  it("routes tips@ to a community tip", async () => {
    const { handle, store } = harness();
    expect((await handle(webhook("tips@in.buffaloprojects.com"))).status).toBe(
      201,
    );
    const [message] = await store.listOpen();
    expect(message?.route).toEqual({ kind: "tip" });
    expect(message?.candidates[0]?.record.host).toBe("Community tip");
  });

  it("acknowledges and discards unknown recipients without fetching", async () => {
    const { handle, fetched, logs, store } = harness();
    const response = await handle(webhook("nobody@in.buffaloprojects.com"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      ignored: "unknown-organization",
    });
    expect(fetched).toEqual([]);
    expect(logs).toEqual([
      { reason: "unknown-organization", route: undefined },
    ]);
    expect(await store.listOpen()).toEqual([]);
  });

  it("dedupes on the message id across retries and addresses", async () => {
    const { handle, fetched, store } = harness();
    expect(
      (await handle(webhook("lakeside-makers@in.buffaloprojects.com"))).status,
    ).toBe(201);
    const retry = await handle(
      webhook("lakeside-makers@in.buffaloprojects.com"),
    );
    expect(await retry.json()).toEqual({ ok: true, duplicate: true });
    const again = await handle(
      webhook("tips@in.buffaloprojects.com", { emailId: "email-2" }),
    );
    expect(await again.json()).toEqual({ ok: true, duplicate: true });
    expect(fetched).toEqual(["email-1"]);
    expect(await store.listOpen()).toHaveLength(1);
    expect(inboxMessageId(null, "email-9")).not.toBe(
      inboxMessageId("<abc@mail.example>", "email-9"),
    );
  });

  it("stores the message as pending extraction without a Jev key", async () => {
    const { handle, store } = harness({ jev: null });
    const response = await handle(
      webhook("lakeside-makers@in.buffaloprojects.com"),
    );
    expect(await response.json()).toEqual({
      ok: true,
      status: "pending_extraction",
      candidates: 0,
    });
    const [message] = await store.listOpen();
    expect(message?.status).toBe("pending_extraction");
    expect(message?.content).toContain("Laser Cutting Basics");
  });

  it("discards everything behind the kill switch and after an opt-out", async () => {
    const off = harness({ enabled: false });
    expect(
      await (
        await off.handle(webhook("lakeside-makers@in.buffaloprojects.com"))
      ).json(),
    ).toEqual({
      ok: true,
      ignored: "disabled",
    });
    expect(off.fetched).toEqual([]);

    const { handle, store, fetched } = harness();
    await store.optOut({
      routeKey: "organization:organization:lakeside",
      reason: "Asked to stop",
      createdBy: "admin-1",
      now: NOW,
    });
    expect(
      await (
        await handle(webhook("lakeside-makers@in.buffaloprojects.com"))
      ).json(),
    ).toEqual({
      ok: true,
      ignored: "opted-out",
    });
    expect(fetched).toEqual([]);
  });

  it("purges content after its expiry and keeps the candidates", async () => {
    const { handle, store } = harness();
    await handle(webhook("lakeside-makers@in.buffaloprojects.com"));
    expect(
      await store.purgeExpiredContent(new Date("2026-11-01T00:00:00Z")),
    ).toBe(0);
    expect(
      await store.purgeExpiredContent(new Date("2026-11-16T00:00:00Z")),
    ).toBe(1);
    const [message] = await store.listOpen();
    expect(message?.content).toBeNull();
    expect(message?.candidates).toHaveLength(2);
  });
});
