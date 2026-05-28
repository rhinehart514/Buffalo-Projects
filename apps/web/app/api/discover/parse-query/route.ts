import { NextResponse } from "next/server";

// Org discovery is deferred for the public-now launch (see WORK-SPEC.md).
export function POST() {
  return NextResponse.json(
    {
      error: "Discovery is paused.",
      message:
        "Org discovery is deferred while Buffalo Projects focuses this launch on builders showing their work.",
      filters: {},
    },
    { status: 200 },
  );
}
