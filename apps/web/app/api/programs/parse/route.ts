import { NextResponse } from "next/server";

export function POST() {
  return NextResponse.json(
    {
      error: "Programs are paused.",
      message:
        "Program parsing is deferred while Buffalo Projects focuses this launch on builder pages, vouches, and discovery.",
    },
    { status: 410 },
  );
}
