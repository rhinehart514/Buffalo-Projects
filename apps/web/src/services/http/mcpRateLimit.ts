import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export interface McpRateLimitResult {
  readonly allowed: boolean;
  readonly response?: Response;
}

/**
 * Per-IP budget for every MCP endpoint, checked before any API-key lookup or
 * body parsing. Sized for ChatGPT and Claude connectors, which reach us from
 * a small set of shared egress addresses (MCP_IP_RATE_LIMIT_PER_MINUTE).
 */
export async function enforceMcpIpLimit(
  request: Request,
): Promise<McpRateLimitResult> {
  const limited = await enforce("api.mcp-ip", ipIdentifier(request));
  return limited ? { allowed: false, response: limited } : { allowed: true };
}
