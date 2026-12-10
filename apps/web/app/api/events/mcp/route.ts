import { movedToPublicMcp, publicMcpPreflight } from "@/lib/http/mcp";

// Folded into /mcp (12/10/2026). Every method follows the 308 there.
export const dynamic = "force-dynamic";

export const GET = movedToPublicMcp;
export const POST = movedToPublicMcp;
export const DELETE = movedToPublicMcp;
export const OPTIONS = publicMcpPreflight;
