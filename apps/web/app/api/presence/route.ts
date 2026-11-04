import { NextResponse } from "next/server";
import { z } from "zod";

import { presenceRequest } from "./auth";

import { past, presenceInputSchema, upcoming } from "@/presence/model";
import {
  bringableProjects,
  marksFor,
  removePresence,
  savePresence,
} from "@/presence/store";
import { todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/presence: the nights you're going to and have been to, and what you can bring. */
export function GET(request: Request) {
  return presenceRequest(request, async (uid) => {
    const [marks, projects] = await Promise.all([
      marksFor(uid),
      bringableProjects(uid),
    ]);
    const today = todayIso();
    return NextResponse.json({
      upcoming: upcoming(marks, today),
      past: past(marks, today),
      projects,
    });
  });
}

/** POST /api/presence {eventId, date, projectRepo?, visible?}: you're going. */
export function POST(request: Request) {
  return presenceRequest(
    request,
    async (uid) => {
      const input = presenceInputSchema.parse(await request.json());
      const mark = await savePresence(uid, input);
      return NextResponse.json({ mark });
    },
    true,
  );
}

const removeSchema = z.object({
  eventId: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** DELETE /api/presence?eventId=&date=: you're no longer going. */
export function DELETE(request: Request) {
  return presenceRequest(
    request,
    async (uid) => {
      const params = new URL(request.url).searchParams;
      const { eventId, date } = removeSchema.parse({
        eventId: params.get("eventId"),
        date: params.get("date"),
      });
      await removePresence(uid, eventId, date);
      return NextResponse.json({ ok: true });
    },
    true,
  );
}
