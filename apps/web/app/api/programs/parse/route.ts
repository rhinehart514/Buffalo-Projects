import { NextResponse } from "next/server";

export function POST() {
  return NextResponse.json(
    {
      error: "Programs are paused.",
      message:
        "Program parsing is deferred while Buffalo Projects focuses this launch on proof pages, vouches, and builder discovery.",
    },
    { status: 410 },
  );
}
