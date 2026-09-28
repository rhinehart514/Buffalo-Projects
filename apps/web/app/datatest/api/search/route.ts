import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { SearchError } from "@/community-commons/relevance";
import { authorized, COOKIE } from "@/community-commons/session";
import { findRelevantPeople } from "@/community-commons/store";
export const runtime = "nodejs";
export const maxDuration = 60;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
const schema = z.object({
  query: z.string().trim().min(2).max(200),
  collector: z.enum([
    "",
    "researchers",
    "developers",
    "university",
    "regional_institutions",
    "ecosystem",
  ]),
  page: z.number().int().min(1).max(1000),
});
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Request origin is not allowed." },
      { status: 403, headers },
    );
  }
  try {
    if (!(await authorized())) {
      return NextResponse.json(
        { error: "Enter the password to continue." },
        { status: 401, headers },
      );
    }
    const raw = await request.text();
    if (raw.length > 2048) {
      return NextResponse.json(
        { error: "Search is too long." },
        { status: 400, headers },
      );
    }
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { error: "Enter a valid search." },
        { status: 400, headers },
      );
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Enter a search of 2–200 characters and select a collection source.",
        },
        { status: 400, headers },
      );
    }
    const { query, collector, page } = parsed.data;
    const session = (await cookies()).get(COOKIE)!.value;
    return NextResponse.json(
      await findRelevantPeople(query, collector, page, session),
      { headers },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof SearchError
            ? error.message
            : "Search is temporarily unavailable. Please try again.",
      },
      { status: error instanceof SearchError ? error.status : 503, headers },
    );
  }
}
