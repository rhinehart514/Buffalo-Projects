import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { NextResponse } from "next/server";

import { db } from "@/services/firebase";

interface MentorBody {
  name: string;
  email: string;
  linkedin?: string;
  expertise?: string;
  sessionTypes?: string[];
  preferredDays?: string[];
  notes?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<MentorBody>;
    const {
      name,
      email,
      linkedin,
      expertise,
      sessionTypes,
      preferredDays,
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

    if (!db) {
      return NextResponse.json(
        { error: "Database unavailable" },
        { status: 503 },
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
      preferredDays: Array.isArray(preferredDays)
        ? preferredDays.filter((d): d is string => typeof d === "string")
        : [],
      notes: typeof notes === "string" ? notes.trim() : "",
      status: "pending" as const,
      createdAt: serverTimestamp(),
    };

    const ref = await addDoc(collection(db, "mentors"), doc);

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (err) {
    console.error("Mentor signup error:", err);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
