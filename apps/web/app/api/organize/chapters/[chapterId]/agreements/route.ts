import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { adminDb } from "@/services/firebaseAdmin";

interface Params {
  params: Promise<{ chapterId: string }>;
}

const VALID_TYPES = [
  "university-partnership",
  "employer-recruiting",
  "sponsor",
];

export async function GET(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const agreementsSnap = await adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("agreements")
    .orderBy("createdAt", "desc")
    .get();

  const agreements = await Promise.all(
    agreementsSnap.docs.map(async (doc) => {
      const data = doc.data() as Record<string, unknown>;
      const partnerId = data["partnerId"] as string;

      let partnerName: string | null = null;
      if (partnerId) {
        const partnerSnap = await adminDb
          .collection("organizations")
          .doc(partnerId)
          .get();
        if (partnerSnap.exists) {
          const partnerData = partnerSnap.data() as Record<string, unknown>;
          partnerName = (partnerData["name"] as string) ?? null;
        }
      }

      return {
        id: doc.id,
        ...data,
        partnerName,
      };
    }),
  );

  return NextResponse.json({ agreements });
}

export async function POST(request: Request, { params }: Params) {
  const { chapterId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const chapterSnap = await adminDb.collection("chapters").doc(chapterId).get();
  if (!chapterSnap.exists) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    partnerId?: string;
    type?: string;
    termStart?: string;
    termEnd?: string;
    terms?: string;
  };

  if (!body.partnerId) {
    return NextResponse.json(
      { error: "partnerId is required" },
      { status: 400 },
    );
  }

  if (!body.type || !VALID_TYPES.includes(body.type)) {
    return NextResponse.json(
      { error: "type must be one of: " + VALID_TYPES.join(", ") },
      { status: 400 },
    );
  }

  const partnerSnap = await adminDb
    .collection("organizations")
    .doc(body.partnerId)
    .get();
  if (!partnerSnap.exists) {
    return NextResponse.json({ error: "Partner not found" }, { status: 404 });
  }

  const termStart = body.termStart ? new Date(body.termStart) : null;
  const termEnd = body.termEnd ? new Date(body.termEnd) : null;

  if (termStart && isNaN(termStart.getTime())) {
    return NextResponse.json(
      { error: "Invalid termStart date" },
      { status: 400 },
    );
  }

  if (termEnd && isNaN(termEnd.getTime())) {
    return NextResponse.json(
      { error: "Invalid termEnd date" },
      { status: 400 },
    );
  }

  const agreementRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("agreements")
    .doc();

  const agreement = {
    chapterId,
    partnerId: body.partnerId,
    type: body.type,
    stage: "draft",
    termStart,
    termEnd,
    terms: body.terms?.trim() ?? null,
    signedByChapter: false,
    signedByChapterAt: null,
    signedByChapterBy: null,
    signedByPartner: false,
    signedByPartnerAt: null,
    signedByPartnerBy: null,
    createdAt: FieldValue.serverTimestamp(),
    createdBy: decoded.uid,
  };

  await agreementRef.set(agreement);

  return NextResponse.json(
    { agreement: { id: agreementRef.id, ...agreement } },
    { status: 201 },
  );
}
