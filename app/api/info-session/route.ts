import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

const VALID_INTERESTS = ["participant", "mentor"] as const;

type Interest = (typeof VALID_INTERESTS)[number];

interface InfoSessionBody {
  name: string;
  email: string;
  interest: Interest;
}

function isValidInterest(value: unknown): value is Interest {
  return (
    typeof value === "string" &&
    (VALID_INTERESTS as readonly string[]).includes(value)
  );
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<InfoSessionBody>;
    const { name, email, interest } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 },
      );
    }

    if (!isValidInterest(interest)) {
      return NextResponse.json(
        { error: "Interest must be mentor or participant" },
        { status: 400 },
      );
    }

    const doc = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      interest,
      status: "new" as const,
      createdAt: FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection("infoSessionSignups").add(doc);

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (error) {
    console.error("Info session signup error:", error);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
