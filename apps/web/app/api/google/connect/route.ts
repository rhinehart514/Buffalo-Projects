import { verifyBuilderSubject } from "@/builders/requestAuth";
import { jsonResponse } from "@/lib/http/response";
import {
  clearCalendarCredentials,
  getCalendarCredentials,
} from "@/services/calendarService";

/**
 * GET /api/google/connect
 * Reports legacy Calendar connection status. New connections are paused
 * because no production poller consumes the credential.
 */
export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  // Status read for the settings card: report whether Calendar is connected.
  if (new URL(request.url).searchParams.get("action") === "status") {
    const creds = await getCalendarCredentials(decoded.uid);
    return jsonResponse({
      connected: Boolean(creds),
      email: creds?.googleCalendarEmail ?? null,
      importsPaused: true,
    });
  }

  return jsonResponse(
    { error: "Google Calendar imports are paused" },
    { status: 410 },
  );
}

/**
 * DELETE /api/google/connect
 * Disconnect Google Calendar: clears the stored refresh token + metadata.
 */
export async function DELETE(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  await clearCalendarCredentials(decoded.uid);
  return jsonResponse({ ok: true });
}
