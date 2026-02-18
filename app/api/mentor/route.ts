import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";

interface AvailabilityEntry {
  date: string;
  slots: string[];
}

interface MentorBody {
  name: string;
  email: string;
  linkedin?: string;
  expertise?: string;
  sessionTypes?: string[];
  availability?: AvailabilityEntry[];
  notes?: string;
}

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as Partial<MentorBody>;
    const {
      name,
      email,
      linkedin,
      expertise,
      sessionTypes,
      availability,
      notes,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 },
      );
    }

    const doc = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      linkedin: typeof linkedin === "string" ? linkedin.trim() : "",
      expertise: typeof expertise === "string" ? expertise.trim() : "",
      sessionTypes: Array.isArray(sessionTypes)
        ? sessionTypes.filter((s): s is string => typeof s === "string")
        : [],
      availability: Array.isArray(availability)
        ? availability.filter(
            (e): e is AvailabilityEntry =>
              typeof e === "object" &&
              e !== null &&
              typeof e.date === "string" &&
              Array.isArray(e.slots),
          )
        : [],
      notes: typeof notes === "string" ? notes.trim() : "",
      status: "pending" as const,
      createdAt: FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection("mentors").add(doc);

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (err) {
    console.error("Mentor signup error:", err);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
