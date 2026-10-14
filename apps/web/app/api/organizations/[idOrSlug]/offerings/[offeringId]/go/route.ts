import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { OrganizationTeamError } from "@/organizations/team";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ idOrSlug: string; offeringId: string }> },
) {
  // Each follow is a Firestore transaction that bumps a public click count.
  const limited = await enforce("api.offering-click", ipIdentifier(request));
  if (limited) {
    return new Response("Too many clicks. Try again in a few minutes.", {
      status: limited.status,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": limited.headers.get("Retry-After") ?? "60",
      },
    });
  }
  try {
    const { idOrSlug, offeringId } = await params;
    return NextResponse.redirect(
      await createOrganizationOfferings().follow(idOrSlug, offeringId),
      {
        status: 303,
        headers: {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
          "X-Robots-Tag": "noindex",
        },
      },
    );
  } catch (error) {
    return new Response(
      error instanceof OrganizationTeamError
        ? error.message
        : "This offering could not be opened. Try again.",
      {
        status: error instanceof OrganizationTeamError ? error.status : 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
