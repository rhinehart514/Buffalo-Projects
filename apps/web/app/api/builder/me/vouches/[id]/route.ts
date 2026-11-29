import { changeVouchVisibility } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** PATCH /api/builder/me/vouches/[id]: hide or show a vouch the owner received. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return changeVouchVisibility(request, (await params).id);
}
