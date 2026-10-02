import type { NextRequest } from "next/server";

import { commonsHttp } from "@/community-commons/http";
export const runtime = "nodejs";
export const maxDuration = 60;
export function POST(request: NextRequest) {
  return commonsHttp.searchRelevant(request);
}
