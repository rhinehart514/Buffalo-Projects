import { checkBuilderHandleAvailability } from "@/builders/identity";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import { jsonResponse } from "@/lib/http/response";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";
import { logger } from "@/utils/logger";

/**
 * Whether a handle is free, for someone signed in choosing theirs. Builder
 * pages are never public, so a stranger can't use this to learn who has one.
 */
export async function GET(request: Request) {
  const limited = await enforce(
    "api.handle-check-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const subject = await verifyBuilderSubject(request);
  if (!subject) {
    return jsonResponse(
      { available: false, error: "Sign in to choose a handle." },
      { status: 401 },
    );
  }
  const perPerson = await enforce(
    "api.handle-check-public",
    `uid:${subject.uid}`,
  );
  if (perPerson) {
    return perPerson;
  }

  const url = new URL(request.url);
  const handle = url.searchParams.get("handle") ?? "";

  if (!handle) {
    return jsonResponse(
      { available: false, error: "Handle is required" },
      { status: 400 },
    );
  }

  try {
    const result = await checkBuilderHandleAvailability(handle);
    return jsonResponse({
      available: result.available,
      ...("error" in result && result.error ? { error: result.error } : {}),
    });
  } catch (err) {
    logger.error("Error checking handle:", err);
    return jsonResponse(
      { available: false, error: "Failed to check handle availability" },
      { status: 500 },
    );
  }
}
