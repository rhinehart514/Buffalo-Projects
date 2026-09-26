import { NextResponse } from "next/server";

import { verifyBuilderSubject } from "@/lib/networkAuth";
import {
  BuilderIdentityError,
  changeBuilderHandle,
} from "@/services/builderIdentityService";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    handle?: unknown;
  } | null;
  if (!body || !body.handle || typeof body.handle !== "string") {
    return NextResponse.json({ error: "handle is required" }, { status: 400 });
  }

  try {
    return NextResponse.json(
      await changeBuilderHandle(decoded.uid, body.handle),
    );
  } catch (err) {
    if (err instanceof BuilderIdentityError) {
      const status =
        err.code === "BUILDER_NOT_FOUND"
          ? 404
          : err.code === "HANDLE_TAKEN"
            ? 409
            : err.code === "HANDLE_RATE_LIMITED"
              ? 429
              : 400;
      return NextResponse.json({ error: err.message }, { status });
    }
    logger.error("Handle change transaction failed:", err);
    return NextResponse.json(
      { error: "Failed to change handle" },
      { status: 500 },
    );
  }
}
