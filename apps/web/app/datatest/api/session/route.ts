import type { NextRequest } from "next/server";

import { commonsHttp } from "@/community-commons/http";
export const runtime = "nodejs";
export function POST(request: NextRequest) {
  return commonsHttp.signIn(request);
}
export function DELETE(request: NextRequest) {
  return commonsHttp.signOut(request);
}
