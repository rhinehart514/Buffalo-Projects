import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder?.githubUsername) {
      return NextResponse.json({ deliveries: [] });
    }

    const snap = await adminDb
      .collection("webhookDeliveries")
      .where("provider", "==", "github")
      .orderBy("receivedAt", "desc")
      .limit(50)
      .get();

    const username = builder.githubUsername.toLowerCase();
    const deliveries = snap.docs
      .map((doc) => {
        const data = doc.data() as Record<string, unknown>;
        const body = data["bodyInline"] as
          | {
              repository?: {
                full_name?: string;
                owner?: { login?: string };
              };
              sender?: { login?: string };
            }
          | undefined;
        const owner = body?.repository?.owner?.login?.toLowerCase();
        const sender = body?.sender?.login?.toLowerCase();
        if (owner !== username && sender !== username) {
          return null;
        }
        const receivedAt = data["receivedAt"] as
          | { toDate?: () => Date }
          | undefined;
        const processedAt = data["processedAt"] as
          | { toDate?: () => Date }
          | undefined;
        return {
          id: doc.id,
          providerEventId: data["providerEventId"],
          repository: body?.repository?.full_name ?? null,
          receivedAt: receivedAt?.toDate?.()?.toISOString() ?? null,
          processedAt: processedAt?.toDate?.()?.toISOString() ?? null,
          processedStatus: data["processedStatus"] ?? null,
          processError: data["processError"] ?? null,
          createdWorkEntryCount: Array.isArray(data["createdWorkEntryIds"])
            ? data["createdWorkEntryIds"].length
            : 0,
        };
      })
      .filter(Boolean)
      .slice(0, 10);

    return NextResponse.json({ deliveries });
  } catch (err) {
    logger.error("Error fetching GitHub webhook deliveries:", err);
    return NextResponse.json(
      { error: "Failed to fetch webhook deliveries" },
      { status: 500 },
    );
  }
}
