import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import {
  saveCohortCheckIn,
  type SaveCohortCheckInInput,
} from "@/services/cohortCheckInService";
import { logger } from "@/utils/logger";

/** POST the signed-in member's replaceable state for an upcoming session. */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 },
    );
  }
  const limited = await enforce("api.write", decoded.uid);
  if (limited) {
    return limited;
  }
  try {
    const body = (await request.json()) as Partial<SaveCohortCheckInInput>;
    if (
      !body.cohortId ||
      !body.sessionId ||
      !body.currentBuild ||
      !body.blocker ||
      !body.helpRequested ||
      !body.commitment
    ) {
      return NextResponse.json(
        { ok: false, error: "Complete the four weekly prompts." },
        { status: 400 },
      );
    }
    await saveCohortCheckIn(decoded.uid, body as SaveCohortCheckInInput);
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Save cohort check-in failed:", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Couldn't save your check-in.",
      },
      { status: 409 },
    );
  }
}
