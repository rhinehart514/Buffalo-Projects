import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";

export async function GET(request: Request) {
  if (!(await verifyAuth(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(
    { error: "Pod endpoint has moved" },
    { status: 404 },
  );
}
