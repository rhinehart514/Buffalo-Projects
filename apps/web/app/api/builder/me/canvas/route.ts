import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { adminDb } from "@/services/firebaseAdmin";

const MAX_BLOCK_LENGTH = 2000;
const MAX_VERSIONS = 10;

const BLOCK_KEYS = [
  "whoIServe",
  "whatIShip",
  "howIMeasure",
  "whoVerifies",
  "whatsNext",
] as const;

type BlockKey = (typeof BLOCK_KEYS)[number];
type Blocks = Record<BlockKey, string>;

function canvasRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("canvas")
    .doc("default");
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const docSnap = await canvasRef(decoded.uid).get();
  if (!docSnap.exists) {
    return NextResponse.json({ canvas: null });
  }

  const data = docSnap.data() as Record<string, unknown>;
  const updatedAtField = data["updatedAt"] as
    | { toDate?: () => Date }
    | undefined;

  return NextResponse.json({
    canvas: {
      blocks: data["blocks"] ?? {},
      updatedAt: updatedAtField?.toDate?.()?.toISOString() ?? null,
    },
  });
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { blocks?: Record<string, string> };
  if (!body.blocks || typeof body.blocks !== "object") {
    return NextResponse.json(
      { error: "blocks object is required" },
      { status: 400 },
    );
  }

  const blocks: Partial<Blocks> = {};
  for (const key of BLOCK_KEYS) {
    const value = body.blocks[key];
    if (typeof value === "string") {
      blocks[key] = value.slice(0, MAX_BLOCK_LENGTH);
    }
  }

  const ref = canvasRef(decoded.uid);
  const existingSnap = await ref.get();
  const existingData = existingSnap.exists
    ? (existingSnap.data() as Record<string, unknown>)
    : null;

  const existingVersions = (existingData?.["versions"] ?? []) as Array<{
    timestamp: Date;
    blocks: Blocks;
  }>;
  const existingBlocks = (existingData?.["blocks"] ?? {}) as Partial<Blocks>;

  const newVersions = existingBlocks
    ? [
        ...existingVersions,
        { timestamp: new Date(), blocks: existingBlocks as Blocks },
      ].slice(-MAX_VERSIONS)
    : existingVersions;

  await ref.set({
    builderId: decoded.uid,
    blocks,
    versions: newVersions,
    updatedAt: FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}
