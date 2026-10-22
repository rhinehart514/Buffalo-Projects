import { NextResponse } from "next/server";
import { z } from "zod";

import {
  studentProfileOptions,
  studentProfileSchema,
} from "@/jobs/studentMatch";
import {
  matchStudentOpportunities,
  STUDENT_GUIDANCE,
} from "@/services/internshipMatchService";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** A profile is a handful of options; anything larger is not one. */
const MAX_BODY_BYTES = 8_192;

// Any site can call this from a browser: it reads no cookies or identity.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

// Nothing about the student may be cached by a browser, proxy, or CDN.
const NO_STORE = { ...CORS, "Cache-Control": "no-store" };

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/** The options a client can offer a student, so a picker never guesses. */
export function GET() {
  return NextResponse.json(
    {
      method: "POST",
      profile: studentProfileOptions(),
      guidance: STUDENT_GUIDANCE,
    },
    {
      headers: {
        ...CORS,
        "Cache-Control": "public, max-age=300, s-maxage=3600",
      },
    },
  );
}

/**
 * Rank internships and early-career openings for one student. The profile
 * travels in the body, not the URL, so it stays out of access logs, and the
 * handler neither stores nor logs it.
 */
export async function POST(request: Request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return errorResponse("Profile is too large", 413);
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return errorResponse("Body must be JSON");
  }
  const parsed = studentProfileSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      z
        .prettifyError(parsed.error)
        .split("\n")
        .filter((line) => line.trim())
        .slice(0, 6)
        .join("; "),
    );
  }

  try {
    return NextResponse.json(matchStudentOpportunities(parsed.data), {
      headers: NO_STORE,
    });
  } catch {
    return errorResponse("Internships are temporarily unavailable", 503);
  }
}
