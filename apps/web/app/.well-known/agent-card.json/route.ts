import { agentCardResponse } from "../../mcp/agentCard";

export const dynamic = "force-static";

export function GET(): Response {
  return agentCardResponse();
}
