import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { sendDiscoveryContactRequestEmail } from "@/services/discoveryNotificationService";
import { verifyDiscoveryOrgRequest } from "@/services/discoveryOrgService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snap = await adminDb
      .collection("contactRequests")
      .where("orgId", "==", identity.orgId)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    const rawRequests = snap.docs.map(
      (doc) =>
        ({ id: doc.id, ...doc.data() }) as {
          id: string;
          builderId?: string;
          createdAt?: { toDate?: () => Date } | null;
          [key: string]: unknown;
        },
    );

    // Resolve builder identity (name, handle, oneLiner) for each request
    const builderIds = Array.from(
      new Set(
        rawRequests
          .map((r) => (typeof r.builderId === "string" ? r.builderId : null))
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const builderMap = new Map<
      string,
      { name?: string; handle?: string; oneLiner?: string | null }
    >();
    if (builderIds.length > 0) {
      const refs = builderIds.map((id) =>
        adminDb.collection("builderSearchIndex").doc(id),
      );
      const docs = await adminDb.getAll(...refs);
      for (const doc of docs) {
        const data = doc.data() as
          | { name?: string; handle?: string; oneLiner?: string | null }
          | undefined;
        if (data) {
          builderMap.set(doc.id, {
            name: data.name,
            handle: data.handle,
            oneLiner: data.oneLiner ?? null,
          });
        }
      }
    }

    return NextResponse.json({
      requests: rawRequests.map((r) => {
        const builder = r.builderId ? builderMap.get(r.builderId) : undefined;
        const createdAtIso = (() => {
          const v = r.createdAt;
          if (v && typeof v === "object" && typeof v.toDate === "function") {
            try {
              return v.toDate().toISOString();
            } catch {
              return null;
            }
          }
          return null;
        })();
        return {
          ...r,
          createdAt: createdAtIso,
          builderName: builder?.name,
          builderHandle: builder?.handle,
          builderOneLiner: builder?.oneLiner ?? undefined,
        };
      }),
    });
  } catch (err) {
    logger.error("Error fetching org discovery contact requests:", err);
    return NextResponse.json(
      { error: "Failed to fetch contact requests" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      builderId?: unknown;
      message?: unknown;
    };
    if (
      typeof body.builderId !== "string" ||
      !body.builderId.trim() ||
      typeof body.message !== "string" ||
      !body.message.trim()
    ) {
      return NextResponse.json(
        { error: "builderId and message are required" },
        { status: 400 },
      );
    }

    const builderSnap = await adminDb
      .collection("builderSearchIndex")
      .doc(body.builderId.trim())
      .get();
    const builderData = builderSnap.data() as
      | { discoveryEnabled?: boolean; allowedOrgTypes?: string[] }
      | undefined;
    if (
      !builderSnap.exists ||
      builderData?.discoveryEnabled !== true ||
      !builderData.allowedOrgTypes?.includes(identity.org.type)
    ) {
      return NextResponse.json(
        { error: "Builder is not available for this org type" },
        { status: 403 },
      );
    }

    const ref = adminDb.collection("contactRequests").doc();
    const payload = {
      orgId: identity.orgId,
      orgName: identity.org.name,
      orgType: identity.org.type,
      builderId: body.builderId.trim(),
      message: body.message.trim().slice(0, 2000),
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
    };

    await ref.set(payload);
    await recordDiscoveryEvent("discovery_contact_requested", {
      orgId: identity.orgId,
      orgName: identity.org.name,
      orgType: identity.org.type,
      builderId: body.builderId.trim(),
    });
    await sendDiscoveryContactRequestEmail({
      builderId: body.builderId.trim(),
      orgName: identity.org.name,
      orgType: identity.org.type,
      message: payload.message,
    }).catch((error: unknown) => {
      logger.warn("Failed to send discovery contact email", error);
    });

    return NextResponse.json(
      { request: { id: ref.id, ...payload } },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Error creating discovery contact request:", err);
    return NextResponse.json(
      { error: "Failed to send contact request" },
      { status: 500 },
    );
  }
}
