import { timingSafeEqual } from "node:crypto";

import {
  cohortInterestSubmissionSchema,
  type CohortInterestSource,
  type CohortInterestSubmission,
} from "@buffalo/schema";
import { NextResponse } from "next/server";
import { z } from "zod";

import {
  COHORT_INTEREST_UNAVAILABLE_MESSAGE,
  isCohortInterestEnabled,
} from "@/incubator/interestAvailability";

/** Stores consented interest and sends the confirmation email. */
export type RegisterCohortInterest = (
  submission: CohortInterestSubmission,
  source: CohortInterestSource,
) => Promise<Response>;

/** What 469 Franklin's members service sends: name, email and the consent box. */
const partnerSignup = cohortInterestSubmissionSchema
  .pick({ email: true, communicationConsent: true })
  .extend({
    // 469 Franklin allows longer names than cohort interest stores.
    name: z
      .string()
      .trim()
      .transform((name) => name.slice(0, 100) || undefined)
      .optional(),
  });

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
export function partnerSignupHandler(register: RegisterCohortInterest) {
  return async function POST(request: Request) {
    if (!isFrom469Franklin(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isCohortInterestEnabled()) {
      return NextResponse.json(
        { error: COHORT_INTEREST_UNAVAILABLE_MESSAGE },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    const parsed = partnerSignup.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid submission" },
        { status: 400 },
      );
    }

    return register(parsed.data, "469_franklin");
  };
}
