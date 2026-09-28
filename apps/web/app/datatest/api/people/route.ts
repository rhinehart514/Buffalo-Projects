import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authorized } from "@/community-commons/session";
import { findPeople } from "@/community-commons/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function GET(request: NextRequest) {
  try {
    if (!(await authorized())) {
      return NextResponse.json(
        { error: "Enter the password to continue." },
        { status: 401, headers },
      );
    }
    const p = request.nextUrl.searchParams;
    const query = p.get("q") ?? "";
    const collector = p.get("collector") ?? "";
    const page = Number(p.get("page") ?? "1");
    if (
      query.length > 200 ||
      collector.length > 50 ||
      !Number.isSafeInteger(page) ||
      page < 1
    ) {
      return NextResponse.json(
        { error: "Check your search and page number." },
        { status: 400, headers },
      );
    }
    return NextResponse.json(await findPeople(query, collector, page), {
      headers,
    });
  } catch {
    return NextResponse.json(
      { error: "The hosted dataset could not be loaded. Please try again." },
      { status: 503, headers },
    );
  }
}
