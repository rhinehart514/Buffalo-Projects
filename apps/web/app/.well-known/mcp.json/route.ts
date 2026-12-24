import { serverCardResponse } from "@/adapters/mcp/serverCard";

export const dynamic = "force-static";

export function GET(): Response {
  return serverCardResponse();
}
