import { NextResponse } from "next/server";

// Org discovery is deferred for the public-now launch (see WORK-SPEC.md).
// This endpoint returns a paused response until discovery is reactivated.
export function POST() {
  return NextResponse.json(
    {
      error: "Discovery is paused.",
      message:
        "Org discovery is deferred while Buffalo Projects focuses this launch on builders showing their work.",
      builders: [],
      total: 0,
    },
    { status: 200 },
  );
}
