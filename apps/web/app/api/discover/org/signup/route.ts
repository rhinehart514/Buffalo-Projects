import { NextResponse } from "next/server";

// Org discovery is deferred for the public-now launch (see WORK-SPEC.md).
// New org accounts are paused until discovery is reactivated.
export function POST() {
  return NextResponse.json(
    {
      error: "Org access is paused.",
      message:
        "Org accounts are deferred while Buffalo Projects focuses this launch on builders showing their work.",
    },
    { status: 200 },
  );
}
