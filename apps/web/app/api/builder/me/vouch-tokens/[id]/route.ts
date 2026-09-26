import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { revokeVouchToken } from "@/services/vouchService";

interface Params {
  params: Promise<{ id: string }>;
}

type RevokeResponse = { error: string };

function privateJson(body: RevokeResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const { id } = await params;
  try {
    const result = await revokeVouchToken(decoded.uid, id);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return privateJson({ error: "Token not found" }, 404);
      }
      return privateJson({ error: "Not authorized" }, 403);
    }
  } catch {
    return privateJson({ error: "Failed to revoke vouch token" }, 500);
  }

  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store" },
  });
}
