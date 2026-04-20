import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { generateShareToken } from "@/lib/privacy";
import { getBuilder, updateBuilder } from "@/services/acceleratorService";
import type { ProjectPrivacy } from "@/types/accelerator";

const VALID_PRIVACY = ["private", "link", "public"] as const;
type Privacy = (typeof VALID_PRIVACY)[number];

function isValidPrivacy(value: unknown): value is Privacy {
  return (
    typeof value === "string" &&
    VALID_PRIVACY.includes(value as Privacy)
  );
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  const body = (await request.json()) as { privacy?: unknown };
  if (!isValidPrivacy(body.privacy)) {
    return NextResponse.json(
      { error: "privacy must be one of: private, link, public" },
      { status: 400 },
    );
  }

  const updates: Record<string, unknown> = {
    privacy: body.privacy as ProjectPrivacy,
    profilePublic: body.privacy === "public",
  };

  let shareToken: string | undefined;
  if (body.privacy === "link" && !builder["shareToken"]) {
    shareToken = generateShareToken();
    updates["shareToken"] = shareToken;
  } else if (body.privacy === "link") {
    shareToken = builder["shareToken"];
  }

  await updateBuilder(decoded.uid, updates);

  return NextResponse.json({
    privacy: body.privacy,
    ...(shareToken ? { shareToken } : {}),
  });
}
