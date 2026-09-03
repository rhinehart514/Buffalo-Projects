import { handleNetworkMcpRequest } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  return handleNetworkMcpRequest(request);
}

export async function GET(request: Request): Promise<Response> {
  return handleNetworkMcpRequest(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return handleNetworkMcpRequest(request);
}

export async function OPTIONS(request?: Request): Promise<Response> {
  return handleNetworkMcpRequest(
    request ??
      new Request("https://buffaloprojects.com/network-mcp", {
        method: "OPTIONS",
      }),
  );
}
