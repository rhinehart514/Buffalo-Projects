import { createInterestHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Signed-in only. Reads ride the shared per-person read budget; PUT and
// DELETE ride the write budget (30 a minute), applied by recordRequest.

/** GET /api/interest: this person's interest, for some targets or all. */
export function GET(request: Request) {
  return createInterestHandlers().read(request);
}

/** PUT /api/interest: follow, ask to be told, or say "I'm interested". */
export function PUT(request: Request) {
  return createInterestHandlers().express(request);
}

/** DELETE /api/interest: take it back. Nothing is left behind. */
export function DELETE(request: Request) {
  return createInterestHandlers().withdraw(request);
}
