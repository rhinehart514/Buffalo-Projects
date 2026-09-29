import type { NextRequest } from "next/server";

import { commonsHttp } from "@/community-commons/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: NextRequest) {
  return commonsHttp.listPeople(request);
}
