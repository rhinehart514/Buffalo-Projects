import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  getOrganization,
  updateOrganization,
  addOrgMember,
  removeOrgMember,
} from "@/services/acceleratorService";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const org = await getOrganization(id);
    if (!org) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 },
      );
    }
    return NextResponse.json({ organization: org });
  } catch (err) {
    console.error("Error fetching organization:", err);
    return NextResponse.json(
      { error: "Failed to fetch organization" },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = (await request.json()) as {
      name?: string;
      logoUrl?: string;
      linkedinUrl?: string;
      description?: string;
      status?: string;
      type?: string;
      websiteUrl?: string;
      contactEmail?: string;
      contactName?: string;
      howToWork?: string;
      addMemberUid?: string;
      removeMemberUid?: string;
    };

    // Handle member add/remove as atomic operations
    if (body.addMemberUid) {
      await addOrgMember(id, body.addMemberUid);
      return NextResponse.json({ success: true });
    }

    if (body.removeMemberUid) {
      await removeOrgMember(id, body.removeMemberUid);
      return NextResponse.json({ success: true });
    }

    // General update
    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) {
      updates["name"] = body.name.trim();
    }
    if (body.logoUrl !== undefined) {
      updates["logoUrl"] = body.logoUrl.trim() || null;
    }
    if (body.linkedinUrl !== undefined) {
      updates["linkedinUrl"] = body.linkedinUrl.trim() || null;
    }
    if (body.description !== undefined) {
      updates["description"] = body.description.trim() || null;
    }
    if (body.status !== undefined) {
      updates["status"] = body.status;
    }
    if (body.type !== undefined) {
      updates["type"] = body.type;
    }
    if (body.websiteUrl !== undefined) {
      updates["websiteUrl"] = body.websiteUrl.trim() || null;
    }
    if (body.contactEmail !== undefined) {
      updates["contactEmail"] = body.contactEmail.trim() || null;
    }
    if (body.contactName !== undefined) {
      updates["contactName"] = body.contactName.trim() || null;
    }
    if (body.howToWork !== undefined) {
      updates["howToWork"] = body.howToWork.trim() || null;
    }

    if (Object.keys(updates).length > 0) {
      await updateOrganization(id, updates);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error updating organization:", err);
    return NextResponse.json(
      { error: "Failed to update organization" },
      { status: 500 },
    );
  }
}
