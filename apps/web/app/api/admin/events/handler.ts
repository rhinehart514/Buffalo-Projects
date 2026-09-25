import { NextResponse } from "next/server";
import { z } from "zod";

import { EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";
import { AdminEventRecordSchema, recordFormErrors } from "@/events/recordForm";
import {
  createEventSourceStore,
  type EventSourceStore,
} from "@/events/sourceStore";
import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";

export interface AdminEventDependencies {
  readonly authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readonly store: EventSourceStore;
  /** Ids already published by the CSV or a feed, which an admin event may not take. */
  readonly publishedIds: () => ReadonlySet<string>;
  readonly now: () => Date;
}

function json<T>(body: T, status = 200): NextResponse<T> {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function productionDependencies(): AdminEventDependencies {
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid } : null;
    },
    store: createEventSourceStore(adminDb),
    publishedIds: () =>
      new Set(EVENT_SOURCE_RECORDS.map((record) => record.id)),
    now: () => new Date(),
  };
}

const unauthorized = () => json({ ok: false, error: "Unauthorized" }, 403);
const failed = () => json({ ok: false, error: "Event operation failed" }, 500);

/**
 * One-off events written through the admin form. They are validated with the
 * same schema the form uses and published by the next daily refresh.
 */
export function createAdminEventHandlers(
  overrides: Partial<AdminEventDependencies> = {},
) {
  const dependencies = { ...productionDependencies(), ...overrides };
  return {
    async list(request: Request): Promise<Response> {
      if (!(await dependencies.authenticate(request))) {
        return unauthorized();
      }
      try {
        return json({
          ok: true,
          events: await dependencies.store.listEventRecords(),
        });
      } catch {
        return failed();
      }
    },
    async save(request: Request): Promise<Response> {
      const admin = await dependencies.authenticate(request);
      if (!admin) {
        return unauthorized();
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "Request body must be JSON" }, 400);
      }
      const parsed = AdminEventRecordSchema.safeParse(body);
      if (!parsed.success) {
        return json(
          {
            ok: false,
            error: "Event is invalid",
            fieldErrors: recordFormErrors(parsed.error),
          },
          400,
        );
      }
      try {
        const existing = await dependencies.store.listEventRecords();
        const ownIds = new Set(existing.map((record) => record.id));
        if (
          !ownIds.has(parsed.data.id) &&
          dependencies.publishedIds().has(parsed.data.id)
        ) {
          return json(
            {
              ok: false,
              error: "Event is invalid",
              fieldErrors: {
                id: "Another published event already uses this id",
              },
            },
            409,
          );
        }
        const event = await dependencies.store.saveEventRecord(
          parsed.data,
          admin.uid,
          dependencies.now(),
        );
        return json({ ok: true, event });
      } catch {
        return failed();
      }
    },
    async remove(request: Request, eventId: string): Promise<Response> {
      if (!(await dependencies.authenticate(request))) {
        return unauthorized();
      }
      const id = z
        .string()
        .regex(/^[a-z0-9][a-z0-9-]*$/)
        .safeParse(decodeURIComponent(eventId));
      if (!id.success) {
        return json({ ok: false, error: "Event id is invalid" }, 400);
      }
      try {
        await dependencies.store.deleteEventRecord(id.data);
        return json({ ok: true });
      } catch {
        return failed();
      }
    },
  };
}
