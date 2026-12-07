import { agentMcpMethodNotAllowed, createAgentMcpPostHandler } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
// buffalo.wait holds a call open for up to 25 seconds, plus the tool's own reads.
export const maxDuration = 60;

export const POST = createAgentMcpPostHandler();
export function GET(request: Request): Response {
  return agentMcpMethodNotAllowed(request);
}
export function DELETE(request: Request): Response {
  return agentMcpMethodNotAllowed(request);
}
