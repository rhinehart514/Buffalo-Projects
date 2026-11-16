import { serverCardResponse } from "../../../mcp/serverCard";

export const dynamic = "force-static";

export function GET(): Response {
  return serverCardResponse();
}
