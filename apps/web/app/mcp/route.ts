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

export function GET(): Response {
  return getPublicMcpResponse();
}

export function DELETE(): Response {
  return deletePublicMcpResponse();
}

export function OPTIONS(): Response {
  return optionsPublicMcpResponse();
}
