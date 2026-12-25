import {
  agentMcpMethodNotAllowed,
  createAgentMcpPostHandler,
} from "@/adapters/mcp/endpoint";

export const dynamic = "force-dynamic";
// A tool call makes a few reads of its own (buffalo.project makes four).
export const maxDuration = 60;

export const POST = createAgentMcpPostHandler();
export function GET(request: Request): Response {
  return agentMcpMethodNotAllowed(request);
}
export function DELETE(request: Request): Response {
  return agentMcpMethodNotAllowed(request);
}
