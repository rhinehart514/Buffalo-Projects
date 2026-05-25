import { NextResponse } from "next/server";

const pausedResponse = {
  error: "Programs are paused.",
  message:
    "Buffalo Projects is focused on proof pages, vouches, and builder discovery for this public launch.",
  programs: [],
};

export function GET() {
  return NextResponse.json(pausedResponse, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=60, s-maxage=300",
    },
  });
}

export function POST() {
  return NextResponse.json(pausedResponse, { status: 410 });
}
