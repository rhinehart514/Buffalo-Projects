import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const snap = await adminDb
    .collection("chapters")
    .where("status", "==", "active")
    .get();

  const chapters = snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      name: data["name"],
      city: data["city"],
      region: data["region"] ?? null,
      website: data["website"] ?? null,
      logoUrl: data["logoUrl"] ?? null,
      isFlagship: data["isFlagship"] ?? false,
      certification: data["certification"] ?? "chapter-unverified",
      stats: data["stats"] ?? { totalBuilders: 0, totalAlumni: 0 },
    };
  });

  return NextResponse.json({ chapters });
}
