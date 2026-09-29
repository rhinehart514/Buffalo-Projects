import { timingSafeEqual } from "node:crypto";

import { cohortInterestSubmissionSchema } from "@buffalo/schema";
import { NextResponse } from "next/server";

import { registerCohortInterest } from "../handler";

import {
  COHORT_INTEREST_UNAVAILABLE_MESSAGE,
  isCohortInterestEnabled,
} from "@/incubator/interestAvailability";

export const runtime = "nodejs";

/** True when the request carries 469 Franklin's shared secret. */
function isFrom469Franklin(request: Request): boolean {
  const secret = process.env["COHORT_INTEREST_469_FRANKLIN_SECRET"];
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  const supplied = Buffer.from(request.headers.get("Authorization") ?? "");
  return (
    !!secret &&
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied)
  );
}

/**
 * Cohort sign-ups from 469franklin.com, sent server to server by its members
 * service after the person ticks the same consent box as this site's form.
 * The person still confirms by email before they count as signed up.
 */
export async function POST(request: Request) {
  if (!isFrom469Franklin(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isCohortInterestEnabled()) {
    return NextResponse.json(
      { error: COHORT_INTEREST_UNAVAILABLE_MESSAGE },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  const { email, name, communicationConsent } = body as Record<string, unknown>;
  const parsed = cohortInterestSubmissionSchema.safeParse({
    email,
    communicationConsent,
    // 469 Franklin allows longer names than cohort interest stores.
    ...(typeof name === "string" && name.trim()
      ? { name: name.trim().slice(0, 100) }
      : {}),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  return registerCohortInterest(parsed.data, "469_franklin");
}
