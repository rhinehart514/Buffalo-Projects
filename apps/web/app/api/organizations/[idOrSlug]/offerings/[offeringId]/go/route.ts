import { NextResponse } from "next/server";

import { createOrganizationOfferings } from "@/organizations/offerings";
import { OrganizationTeamError } from "@/organizations/team";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ idOrSlug: string; offeringId: string }> },
) {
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
