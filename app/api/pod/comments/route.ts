import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";

export async function POST(request: Request) {
  if (!(await verifyAuth(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(
    { error: "Pod comments endpoint has moved" },
    { status: 404 },
  );
}
