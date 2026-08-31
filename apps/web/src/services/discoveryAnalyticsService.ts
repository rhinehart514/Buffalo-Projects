import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/** Compatibility-only receipt for authenticated Organization Discovery calls. */
export async function recordDiscoveryMcpToolCall(
  orgId: string,
  tool: string,
): Promise<void> {
  try {
    await adminDb.collection("discoveryEvents").add({
      event: "discovery_mcp_tool_called",
      orgId,
      tool,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    logger.warn("Failed to record Organization Discovery MCP call", {
      orgId,
      tool,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
