import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getOrganizationBySlug,
  getOrgOpportunities,
  getOrgMatchedBuilders,
} from "@/services/acceleratorService";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;

  try {
    const org = await getOrganizationBySlug(slug);
    if (!org) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 },
      );
    }

    // Only org members can see the org dashboard
    if (!org.memberUids.includes(decoded.uid)) {
      return NextResponse.json(
        { error: "You are not a member of this organization" },
        { status: 403 },
      );
    }

    const [opportunities, matches] = await Promise.all([
      getOrgOpportunities(org.id),
      getOrgMatchedBuilders(org.id),
    ]);

    const totalMatches = matches.reduce((sum, m) => sum + m.builders.length, 0);

    return NextResponse.json({
      organization: org,
      opportunities,
      matches,
      stats: {
        totalOpportunities: opportunities.length,
        activeOpportunities: opportunities.filter((o) => o.active).length,
        totalMatches,
      },
    });
  } catch (err) {
    console.error("Error fetching org dashboard:", err);
    return NextResponse.json(
      { error: "Failed to load organization dashboard" },
      { status: 500 },
    );
  }
}
