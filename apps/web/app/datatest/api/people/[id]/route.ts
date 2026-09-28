import { NextResponse } from "next/server";

import { authorized } from "@/community-commons/session";
import { readPerson } from "@/community-commons/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!(await authorized())) {
      return NextResponse.json(
        { error: "Enter the password to continue." },
        { status: 401, headers },
      );
    }
    const person = await readPerson((await context.params).id);
    return person
      ? NextResponse.json(person, { headers })
      : NextResponse.json(
          { error: "Record not found." },
          { status: 404, headers },
        );
  } catch {
    return NextResponse.json(
      { error: "This record could not be loaded. Please try again." },
      { status: 503, headers },
    );
  }
}
