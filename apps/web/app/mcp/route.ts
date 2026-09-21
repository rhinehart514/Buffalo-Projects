import {
  deletePublicMcpResponse,
  getPublicMcpResponse,
  handlePublicMcpRequest,
  optionsPublicMcpResponse,
} from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  return handlePublicMcpRequest(request);
}
export function GET(request: Request): Response {
  return getPublicMcpResponse(request);
}
export function DELETE(request: Request): Response {
  return deletePublicMcpResponse(request);
}
export function OPTIONS(request: Request): Response {
  return optionsPublicMcpResponse(request);
}
