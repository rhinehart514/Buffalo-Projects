import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { createVouch } from "@/services/acceleratorService";

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const vouch = await createVouch(decoded.uid);
    return NextResponse.json({
      token: vouch.token,
      url: `/vouch/${vouch.token}`,
    });
  } catch (err) {
    console.error("Error creating vouch:", err);
    return NextResponse.json(
      { error: "Failed to create vouch link" },
      { status: 500 },
    );
  }
}
