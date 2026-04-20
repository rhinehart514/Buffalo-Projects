import { NextResponse } from "next/server";

import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ cohortId: string }>;
}

export async function GET(_request: Request, { params }: Params) {
  const { cohortId } = await params;

  const cohortSnap = await adminDb.collection("cohorts").doc(cohortId).get();
  if (!cohortSnap.exists) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;

  const demoDayRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("demoDay")
    .doc("config");

  const demoDaySnap = await demoDayRef.get();
  if (!demoDaySnap.exists) {
    return NextResponse.json(
      { error: "Demo day not configured" },
      { status: 404 },
    );
  }

  const demoDayData = demoDaySnap.data() as Record<string, unknown>;

  if (!demoDayData["publicEventPageSlug"]) {
    return NextResponse.json({ error: "Demo day not public" }, { status: 404 });
  }

  const scheduledAtField = demoDayData["scheduledAt"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const scheduledAt =
    scheduledAtField instanceof Date
      ? scheduledAtField
      : (scheduledAtField?.toDate?.() ?? null);

  const agenda = (demoDayData["agenda"] ?? []) as Array<{
    slot: number;
    builderId?: string;
    durationMinutes: number;
    title?: string;
  }>;

  const builderIds = (cohortData["builderIds"] ?? []) as string[];
  const presentingBuilderIds = agenda
    .filter((a) => a.builderId)
    .map((a) => a.builderId as string);

  const buildersToFetch = presentingBuilderIds.slice(0, 30);
  let presenters: Array<{
    uid: string;
    handle: string | null;
    name: string | null;
    avatarUrl: string | null;
  }> = [];

  if (buildersToFetch.length > 0) {
    const buildersSnap = await adminDb
      .collection("builders")
      .where("__name__", "in", buildersToFetch)
      .get();

    presenters = buildersSnap.docs
      .filter((doc) => {
        const data = doc.data() as Record<string, unknown>;
        return data["privacy"] !== "private";
      })
      .map((doc) => {
        const data = doc.data() as Record<string, unknown>;
        return {
          uid: doc.id,
          handle: (data["handle"] as string) ?? null,
          name: (data["name"] as string) ?? null,
          avatarUrl: (data["avatarUrl"] as string) ?? null,
        };
      });
  }

  return NextResponse.json({
    cohort: {
      id: cohortId,
      name: cohortData["name"],
    },
    demoDay: {
      scheduledAt: scheduledAt?.toISOString() ?? null,
      venue: demoDayData["venue"] ?? null,
      livestreamUrl: demoDayData["livestreamUrl"] ?? null,
      capacity: demoDayData["capacity"] ?? null,
      agenda: agenda.map((a) => ({
        slot: a.slot,
        durationMinutes: a.durationMinutes,
        title: a.title ?? null,
        hasPresenter: !!a.builderId,
      })),
    },
    presenters,
    totalBuilders: builderIds.length,
  });
}
