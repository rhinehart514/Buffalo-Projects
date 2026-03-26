import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * GET /api/builder/workspaces
 * Fetch legacy workspaces owned by the current user.
 * Returns simplified workspace objects for dashboard display.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await adminDb
      .collection("workspaces")
      .where("ownerId", "==", decoded.uid)
      .orderBy("lastModified", "desc")
      .limit(20)
      .get();

    const workspaces = snapshot.docs.map((doc) => {
      const data = doc.data();
      const bmcData = data["bmcData"] as
        | Record<string, string>
        | undefined;
      const lastMod = data["lastModified"] as
        | { toDate?: () => Date }
        | undefined;
      const created = data["createdAt"] as
        | { toDate?: () => Date }
        | undefined;

      return {
        id: doc.id,
        code: data["code"] as string | undefined,
        projectName: data["projectName"] as string | undefined,
        description: data["description"] as string | undefined,
        oneLiner: data["oneLiner"] as string | undefined,
        stage: data["stage"] as string | undefined,
        category: data["category"] as string | undefined,
        isPublic: data["isPublic"] as boolean | undefined,
        projectUrl: data["publicLink"] as string | undefined,
        valueProposition: bmcData?.["valuePropositions"],
        lastModified: lastMod?.toDate?.()?.toISOString?.() ?? null,
        createdAt: created?.toDate?.()?.toISOString?.() ?? null,
      };
    });

    return NextResponse.json({ workspaces });
  } catch (err) {
    console.error("Error fetching workspaces:", err);
    return NextResponse.json(
      { error: "Failed to fetch workspaces" },
      { status: 500 },
    );
  }
}
