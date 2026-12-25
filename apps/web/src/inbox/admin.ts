import { z } from "zod";

import { canUseAdminEventId } from "@/events/adminPublication";
import { readEventContext } from "@/events/readContext";
import { AdminEventRecordSchema, recordFormErrors } from "@/events/recordForm";
import type { EventSourceRecord } from "@/events/schema";
import {
  createEventSourceStore,
  type EventSourceStore,
} from "@/events/sourceStore";
import {
  INBOX_DOMAIN,
  InboxCandidateReviewCommandSchema,
  InboxMessageCommandSchema,
  routeKey,
  type InboxCandidateReviewCommand,
  type InboxMessage,
} from "@/inbox/contracts";
import { applyExtraction, extractMessage, TIP_HOST } from "@/inbox/extract";
import { inboxExtractionRunner } from "@/inbox/extractionRuntime";
import {
  createInboxStore,
  decideCandidate,
  InboxStoreError,
  type InboxStore,
} from "@/inbox/store";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { privateNoStoreJson as json } from "@/lib/http/noStoreJson";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyAdmin } from "@/services/http/adminAuth";
import { type JevRunner } from "@/services/jev";

export interface AdminInboxDependencies {
  readonly authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readonly store: InboxStore;
  readonly events: EventSourceStore;
  /** Ids already published by the CSV or a feed, which an approval may not take. */
  readonly publishedIds: () =>
    | ReadonlySet<string>
    | Promise<ReadonlySet<string>>;
  readonly published: () =>
    | readonly EventSourceRecord[]
    | Promise<readonly EventSourceRecord[]>;
  readonly jev: JevRunner | null;
  readonly now: () => Date;
}

function productionDependencies(): AdminInboxDependencies {
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid } : null;
    },
    store: createInboxStore(adminDb),
    events: createEventSourceStore(adminDb),
    publishedIds: async () =>
      new Set((await readEventContext()).records.map((record) => record.id)),
    published: async () => (await readEventContext()).records,
    jev: inboxExtractionRunner(),
    now: () => new Date(),
  };
}

const unauthorized = (request: Request) =>
  json(
    { error: "Unauthorized" },
    adminRejectionStatus(request, "credential-present"),
  );

const CommandSchema = z.union([
  InboxCandidateReviewCommandSchema,
  InboxMessageCommandSchema,
]);

function storeError(error: Error): Response {
  if (error instanceof InboxStoreError) {
    return json(
      { error: error.message },
      error.code === "not_found" ? 404 : 409,
    );
  }
  return json({ error: "Inbox operation failed" }, 500);
}

/**
 * The approved record is the admin's edit of the draft, held to the admin
 * event rules. An organization's event is always credited to it; a tip or a
 * shared page must name its real host; every approval cites a public page.
 */
function approvedRecord(
  message: InboxMessage,
  record: EventSourceRecord,
  candidateId: string,
):
  | { readonly ok: true; readonly record: EventSourceRecord }
  | {
      readonly ok: false;
      readonly fieldErrors: ReturnType<typeof recordFormErrors>;
    } {
  const credited =
    message.route.kind === "organization"
      ? { ...record, host: message.route.organizationName }
      : record;
  const parsed = AdminEventRecordSchema.safeParse(credited);
  if (!parsed.success) {
    return { ok: false, fieldErrors: recordFormErrors(parsed.error) };
  }
  if (new URL(parsed.data.sourceUrl).hostname === INBOX_DOMAIN) {
    return {
      ok: false,
      fieldErrors: { sourceUrl: "Link to the organizer's public page" },
    };
  }
  if (
    (message.route.kind === "tip" || message.route.kind === "find") &&
    parsed.data.host === TIP_HOST
  ) {
    return { ok: false, fieldErrors: { host: "Name who hosts the event" } };
  }
  if (message.route.kind === "person") {
    // A person's event is theirs (ADR 0008): their name hosts it, and their
    // own words describe it, which the admin form doesn't carry.
    const draft = message.candidates.find(({ id }) => id === candidateId);
    return {
      ok: true,
      record: {
        ...parsed.data,
        id: draft?.record.id ?? parsed.data.id,
        host: message.route.name,
        description: draft?.record.description ?? null,
      },
    };
  }
  return { ok: true, record: parsed.data };
}

/** Accepting says a find is worth adding; it never publishes or decides events. */
function assertAcceptable(message: InboxMessage): void {
  if (message.route.kind !== "find") {
    throw new InboxStoreError("conflict", "Only a shared page is accepted.");
  }
  if (message.status === "closed") {
    throw new InboxStoreError("conflict", "This page was already decided.");
  }
  if (message.candidates.some((item) => item.status === "pending")) {
    throw new InboxStoreError("conflict", "Decide each event first.");
  }
}

export function createAdminInboxHandlers(
  overrides: Partial<AdminInboxDependencies> = {},
) {
  const dependencies = { ...productionDependencies(), ...overrides };

  async function reviewCandidate(
    adminId: string,
    messageId: string,
    command: InboxCandidateReviewCommand,
  ): Promise<Response> {
    const message = await dependencies.store.get(messageId);
    if (!message) {
      return json({ error: "Message not found." }, 404);
    }
    const now = dependencies.now();
    const decided = {
      reviewedAt: now.toISOString(),
      reviewedBy: adminId,
      reviewReason: command.reason,
    };
    if (command.decision === "reject") {
      const updated = await dependencies.store.update(messageId, (current) =>
        decideCandidate(current, command.candidateId, {
          ...decided,
          status: "rejected",
        }),
      );
      return json({ ok: true, message: updated });
    }
    const approved = approvedRecord(
      message,
      command.record,
      command.candidateId,
    );
    if (!approved.ok) {
      return json(
        { error: "Event is invalid", fieldErrors: approved.fieldErrors },
        400,
      );
    }
    const record = approved.record;
    const existing = await dependencies.events.listEventRecords();
    if (
      !canUseAdminEventId(
        record.id,
        existing,
        await dependencies.publishedIds(),
      )
    ) {
      return json(
        {
          error: "Event is invalid",
          fieldErrors: { id: "Another published event already uses this id" },
        },
        409,
      );
    }
    const updated = await dependencies.store.approve({
      messageId,
      candidateId: command.candidateId,
      record,
      reviewerId: adminId,
      reason: command.reason,
      now,
    });
    return json({ ok: true, message: updated, event: record });
  }

  return {
    async list(request: Request): Promise<Response> {
      if (!(await dependencies.authenticate(request))) {
        return unauthorized(request);
      }
      try {
        return json({
          ok: true,
          messages: await dependencies.store.listOpen(),
        });
      } catch {
        return json({ error: "Could not load the inbox" }, 500);
      }
    },
    async act(request: Request, messageId: string): Promise<Response> {
      const admin = await dependencies.authenticate(request);
      if (!admin) {
        return unauthorized(request);
      }
      const command = CommandSchema.safeParse(
        await readJsonBody(request).catch(() => null),
      );
      if (!command.success) {
        return json({ error: "Record a reason for this decision." }, 400);
      }
      try {
        const body = command.data;
        if ("decision" in body) {
          return await reviewCandidate(admin.uid, messageId, body);
        }
        const now = dependencies.now();
        if (body.action === "extract") {
          const message = await dependencies.store.get(messageId);
          if (!message) {
            return json({ error: "Message not found." }, 404);
          }
          if (message.status !== "pending_extraction") {
            return json({ error: "This message was already read." }, 409);
          }
          const extracted = await extractMessage(message, dependencies, now);
          return json({
            ok: true,
            message: await dependencies.store.update(messageId, (current) =>
              applyExtraction(current, message, extracted),
            ),
          });
        }
        const at = now.toISOString();
        const outcome = body.action === "accept" ? "accepted" : "rejected";
        const closed = await dependencies.store.update(messageId, (current) => {
          if (outcome === "accepted") {
            assertAcceptable(current);
          }
          const decided: InboxMessage = {
            ...current,
            status: "closed",
            updatedAt: at,
            candidates: current.candidates.map((item) =>
              item.status === "pending"
                ? {
                    ...item,
                    status: "rejected",
                    reviewedAt: at,
                    reviewedBy: admin.uid,
                    reviewReason: body.reason,
                  }
                : item,
            ),
          };
          return current.route.kind === "find"
            ? {
                ...decided,
                // The first decision on a page is the one on record.
                review: current.review ?? {
                  outcome,
                  reason: body.reason,
                  by: admin.uid,
                  at,
                },
              }
            : decided;
        });
        if (body.action === "opt-out") {
          await dependencies.store.optOut({
            routeKey: routeKey(closed.route),
            reason: body.reason,
            createdBy: admin.uid,
            now,
          });
        }
        return json({ ok: true, message: closed });
      } catch (error) {
        return storeError(
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    },
  };
}
