import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { batchGetByIds } from "@/lib/firestoreBatch";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  if (!builder.cohortId) {
    return NextResponse.json({ cohort: null, pod: null });
  }

  const cohortSnap = await adminDb
    .collection("cohorts")
    .doc(builder.cohortId)
    .get();

  if (!cohortSnap.exists) {
    return NextResponse.json({ cohort: null, pod: null });
  }

  const cohortData = cohortSnap.data() as Record<string, unknown>;

  const startDateField = cohortData["startDate"] as
    | { toDate?: () => Date }
    | Date
    | undefined;
  const endDateField = cohortData["endDate"] as
    | { toDate?: () => Date }
    | Date
    | undefined;

  const startDate =
    startDateField instanceof Date
      ? startDateField
      : (startDateField?.toDate?.() ?? null);
  const endDate =
    endDateField instanceof Date
      ? endDateField
      : (endDateField?.toDate?.() ?? null);

  const cohort = {
    id: cohortSnap.id,
    name: cohortData["name"],
    slug: cohortData["slug"],
    status: cohortData["status"],
    startDate: startDate?.toISOString() ?? null,
    endDate: endDate?.toISOString() ?? null,
    weeks: cohortData["weeks"],
    currentWeek: builder.currentWeek ?? 1,
  };

  let pod: {
    id: string;
    name: string;
    leadUid: string | null;
    members: Array<{
      uid: string;
      handle: string | null;
      name: string | null;
      avatarUrl: string | null;
    }>;
    accountabilityPartner: {
      uid: string;
      handle: string | null;
      name: string | null;
    } | null;
  } | null = null;

  if (builder.podId) {
    const podSnap = await adminDb
      .collection("cohorts")
      .doc(builder.cohortId)
      .collection("pods")
      .doc(builder.podId)
      .get();

    if (podSnap.exists) {
      const podData = podSnap.data() as Record<string, unknown>;
      const memberUids = (podData["memberUids"] ?? []) as string[];
      const accountabilityPairs = (podData["accountabilityPairs"] ?? []) as [
        string,
        string,
      ][];

      let accountabilityPartnerUid: string | null = null;
      for (const pair of accountabilityPairs) {
        if (pair[0] === decoded.uid) {
          accountabilityPartnerUid = pair[1];
          break;
        }
        if (pair[1] === decoded.uid) {
          accountabilityPartnerUid = pair[0];
          break;
        }
      }

      const memberDocs = await batchGetByIds(
        adminDb.collection("builders"),
        memberUids,
      );

      const members = memberDocs.map((doc) => {
        const data = doc.data() as Record<string, unknown>;
        return {
          uid: doc.id,
          handle: (data["handle"] as string) ?? null,
          name: (data["name"] as string) ?? null,
          avatarUrl: (data["avatarUrl"] as string) ?? null,
        };
      });

      let accountabilityPartner: {
        uid: string;
        handle: string | null;
        name: string | null;
      } | null = null;

      if (accountabilityPartnerUid) {
        const partner = members.find((m) => m.uid === accountabilityPartnerUid);
        if (partner) {
          accountabilityPartner = {
            uid: partner.uid,
            handle: partner.handle,
            name: partner.name,
          };
        }
      }

      pod = {
        id: podSnap.id,
        name: (podData["name"] as string) ?? "Pod",
        leadUid: (podData["leadUid"] as string) ?? null,
        members,
        accountabilityPartner,
      };
    }
  }

  return NextResponse.json({ cohort, pod });
}
