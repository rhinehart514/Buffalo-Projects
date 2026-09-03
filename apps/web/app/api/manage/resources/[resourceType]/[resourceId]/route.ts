import { NextResponse } from "next/server";

import { normalizeManagedResourceType } from "@/lib/managedResourceRoutes";
import { verifyNetworkSubject } from "@/lib/networkAuth";
import { getManagedResource } from "@/services/networkManagementService";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ resourceType: string; resourceId: string }>;
}

function privateJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * Read one authorized resource for management previews. Missing and
 * unauthorized resources intentionally share a 404 response.
 */
export async function GET(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  const { resourceType, resourceId } = await params;
  const type = normalizeManagedResourceType(decodeURIComponent(resourceType));
  const id = decodeURIComponent(resourceId).trim();
  if (!type || !id) {
    return privateJson({ error: "Resource not found" }, 404);
  }

  try {
    const resource = await getManagedResource(subject.uid, type, id);
    return resource
      ? privateJson({ schemaVersion: 1, ...resource })
      : privateJson({ error: "Resource not found" }, 404);
  } catch {
    return privateJson({ error: "Resource not found" }, 404);
  }
}
