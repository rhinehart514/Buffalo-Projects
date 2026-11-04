import { NextResponse } from "next/server";

import { presenceRequest } from "../auth";

import { calendarToken } from "@/presence/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SITE_URL = "https://buffaloprojects.com";

function links(token: string) {
  const ics = `${SITE_URL}/api/presence/calendar/${token}`;
  return {
    url: ics,
    webcal: ics.replace(/^https:/, "webcal:"),
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(ics.replace(/^https:/, "webcal:"))}`,
  };
}

/** GET /api/presence/calendar: your private calendar link, made on first ask. */
export function GET(request: Request) {
  return presenceRequest(request, async (uid) =>
    NextResponse.json(links(await calendarToken(uid))),
  );
}

/** POST /api/presence/calendar: replace the link, so the old one stops working. */
export function POST(request: Request) {
  return presenceRequest(
    request,
    async (uid) => NextResponse.json(links(await calendarToken(uid, true))),
    true,
  );
}
