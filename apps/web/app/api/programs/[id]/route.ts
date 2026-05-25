import { NextResponse } from "next/server";

const pausedResponse = {
  error: "Programs are paused.",
  message:
    "Program detail APIs are deferred while Buffalo Projects focuses this launch on proof pages, vouches, and builder discovery.",
};

export function GET() {
  return NextResponse.json(pausedResponse, { status: 410 });
}

export function DELETE() {
  return NextResponse.json(pausedResponse, { status: 410 });
}
