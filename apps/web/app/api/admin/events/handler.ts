import type { NextResponse } from "next/server";
import { z } from "zod";

import { canUseAdminEventId } from "@/events/adminPublication";
import { readEventContext } from "@/events/readContext";
import { AdminEventRecordSchema, recordFormErrors } from "@/events/recordForm";
import {
  createEventSourceStore,
  type EventSourceStore,
} from "@/events/sourceStore";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyAdmin } from "@/services/http/adminAuth";

export interface AdminEventDependencies {
  readonly authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readonly store: EventSourceStore;
  /** Ids already published by the CSV or a feed, which an admin event may not take. */
  readonly publishedIds: () =>
    | ReadonlySet<string>
    | Promise<ReadonlySet<string>>;
  readonly now: () => Date;
}

function json<T>(body: T, status = 200): NextResponse<T> {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

function productionDependencies(): AdminEventDependencies {
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid } : null;
    },
    store: createEventSourceStore(adminDb),
    publishedIds: async () =>
      new Set((await readEventContext()).records.map((record) => record.id)),
    now: () => new Date(),
  };
}

const unauthorized = (request: Request) =>
  json(
    { error: "Unauthorized" },
    adminRejectionStatus(request, "credential-present"),
  );
const failed = () => json({ error: "Event operation failed" }, 500);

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
        return unauthorized(request);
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
        return unauthorized(request);
      }
      let body: unknown;
      try {
        body = await readJsonBody(request);
      } catch {
        return json({ error: "Request body must be JSON" }, 400);
      }
      const parsed = AdminEventRecordSchema.safeParse(body);
      if (!parsed.success) {
        return json(
          {
            error: "Event is invalid",
            fieldErrors: recordFormErrors(parsed.error),
          },
          400,
        );
      }
      try {
        const [existing, publishedIds] = await Promise.all([
          dependencies.store.listEventRecords(),
          dependencies.publishedIds(),
        ]);
        if (!canUseAdminEventId(parsed.data.id, existing, publishedIds)) {
          return json(
            {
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
        return unauthorized(request);
      }
      const id = z
        .string()
        .regex(/^[a-z0-9][a-z0-9-]*$/)
        .safeParse(decodeURIComponent(eventId));
      if (!id.success) {
        return json({ error: "Event id is invalid" }, 400);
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
