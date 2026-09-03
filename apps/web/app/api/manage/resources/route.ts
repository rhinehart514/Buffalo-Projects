import { NextResponse } from "next/server";

import { verifyNetworkSubject } from "@/lib/networkAuth";
import { listManagedResources } from "@/services/networkManagementService";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Response serialization is the final JSON boundary for validated route data.
function privateJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * List the resources this authenticated subject can access. The response is
 * grant-derived and contains no Builder requirement, account type, or raw
 * Firebase subject identifier.
 */
export async function GET(request: Request): Promise<Response> {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  try {
    const resources = await listManagedResources(subject.uid);
    return privateJson({
      schemaVersion: 1,
      subject: {
        email: subject.email,
        emailVerified: subject.emailVerified,
      },
      resources,
    });
  } catch {
    // Do not let malformed private records turn this endpoint into an
    // enumeration oracle or reveal Firestore implementation details.
    return privateJson({ error: "Could not load managed resources" }, 500);
  }
}
