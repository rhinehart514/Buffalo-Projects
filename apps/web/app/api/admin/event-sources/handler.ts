import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { EventSourceReviewCommandSchema } from "@/events/sourceContracts";
import {
  createEventSourceStore,
  EventSourceStoreError,
  type EventSourceStore,
} from "@/events/sourceStore";
import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";

export interface AdminEventSourceDependencies {
  readonly authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readonly store: EventSourceStore;
  readonly now: () => Date;
}

function json<T>(body: T, status = 200): NextResponse<T> {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function productionDependencies(): AdminEventSourceDependencies {
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid } : null;
    },
    store: createEventSourceStore(adminDb),
    now: () => new Date(),
  };
}

/** Pending organizer sources, oldest first, and the approve/reject decision. */
export function createAdminEventSourceHandlers(
  overrides: Partial<AdminEventSourceDependencies> = {},
) {
  const dependencies = { ...productionDependencies(), ...overrides };
  return {
    async list(request: Request): Promise<Response> {
      if (!(await dependencies.authenticate(request))) {
        return json({  error: "Unauthorized" }, request.headers.has("Authorization") ? 403 : 401);
      }
      try {
        return json({
          ok: true,
          sources: await dependencies.store.listPending(),
        });
      } catch {
        return json({  error: "Could not load event sources" }, 500);
      }
    },
    async review(request: Request, sourceId: string): Promise<Response> {
      const admin = await dependencies.authenticate(request);
      if (!admin) {
        return json({  error: "Unauthorized" }, request.headers.has("Authorization") ? 403 : 401);
      }
      try {
        const command = EventSourceReviewCommandSchema.parse(
          await request.json(),
        );
        const source = await dependencies.store.review({
          id: decodeURIComponent(sourceId),
          decision: command.decision,
          reviewerId: admin.uid,
          reason: command.reason,
          now: dependencies.now(),
        });
        return json({ ok: true, source });
      } catch (error) {
        if (error instanceof ZodError || error instanceof SyntaxError) {
          return json({  error: "Review decision is invalid" }, 400);
        }
        if (error instanceof EventSourceStoreError) {
          return json(
            {  error: error.message },
            error.code === "not_found" ? 404 : 409,
          );
        }
        return json({  error: "Source review failed" }, 500);
      }
    },
  };
}
