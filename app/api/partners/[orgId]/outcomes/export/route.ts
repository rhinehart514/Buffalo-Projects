import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ orgId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { orgId } = await params;

  const decoded = await requireRole(request, "partner-university", {
    organizationId: orgId,
  });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgSnap = await adminDb.collection("organizations").doc(orgId).get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 },
    );
  }

  const orgData = orgSnap.data() as Record<string, unknown>;
  if (orgData["type"] !== "university") {
    return NextResponse.json(
      { error: "This endpoint is only for university partners" },
      { status: 400 },
    );
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";

  if (!["json", "csv"].includes(format)) {
    return NextResponse.json(
      { error: "Supported formats: json, csv" },
      { status: 400 },
    );
  }

  const school = (orgData["school"] as string) ?? null;
  if (!school) {
    return NextResponse.json(
      { error: "Organization has no school scope configured" },
      { status: 400 },
    );
  }

  const buildersSnap = await adminDb
    .collection("builders")
    .where("school", "==", school)
    .where("privacy", "in", ["public", "link"])
    .limit(500)
    .get();

  const students = await Promise.all(
    buildersSnap.docs.map(async (doc) => {
      const data = doc.data() as Record<string, unknown>;

      const milestonesSnap = await adminDb
        .collection("builders")
        .doc(doc.id)
        .collection("milestones")
        .where("publishedAt", "!=", null)
        .get();

      return {
        handle: (data["handle"] as string) ?? "",
        name: (data["name"] as string) ?? "",
        major: (data["major"] as string) ?? "",
        gradYear: (data["gradYear"] as string | number) ?? "",
        track: (data["track"] as string) ?? "builder",
        cohortId: (data["cohortId"] as string) ?? "",
        milestoneCount: milestonesSnap.size,
      };
    }),
  );

  if (format === "csv") {
    const headers = [
      "handle",
      "name",
      "major",
      "gradYear",
      "track",
      "cohortId",
      "milestoneCount",
    ];
    const rows = students.map((s) =>
      [
        s.handle,
        s.name,
        s.major,
        String(s.gradYear),
        s.track,
        s.cohortId,
        s.milestoneCount.toString(),
      ].join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${String(orgData["slug"]) || orgId}-outcomes.csv"`,
      },
    });
  }

  return NextResponse.json({
    org: {
      id: orgId,
      name: orgData["name"],
      school,
    },
    students,
    exportedAt: new Date().toISOString(),
  });
}
