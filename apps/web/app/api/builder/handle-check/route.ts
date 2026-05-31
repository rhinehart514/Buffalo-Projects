import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "dashboard",
  "settings",
  "join",
  "apply",
  "signin",
  "signup",
  "program",
  "opportunities",
  "cohorts",
  "about",
  "help",
  "support",
  "buffalo",
]);

export async function GET(request: Request) {
  const limited = await enforce(
    "api.handle-check-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  const url = new URL(request.url);
  const handle = url.searchParams.get("handle")?.trim().toLowerCase() ?? "";

  if (!handle) {
    return NextResponse.json(
      { available: false, error: "Handle is required" },
      { status: 400 },
    );
  }

  if (!HANDLE_REGEX.test(handle)) {
    return NextResponse.json({
      available: false,
      error:
        "Must be 3-30 characters, lowercase letters, numbers, and hyphens only",
    });
  }

  if (RESERVED_HANDLES.has(handle)) {
    return NextResponse.json({
      available: false,
      error: "This handle is reserved",
    });
  }

  try {
    const snap = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(1)
      .get();

    return NextResponse.json({ available: snap.empty });
  } catch (err) {
    logger.error("Error checking handle:", err);
    return NextResponse.json(
      { available: false, error: "Failed to check handle availability" },
      { status: 500 },
    );
  }
}
