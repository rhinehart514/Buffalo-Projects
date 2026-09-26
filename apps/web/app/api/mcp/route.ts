import { createDiscoveryMcpPostHandler, GET, OPTIONS } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export { GET, OPTIONS };
export const POST = createDiscoveryMcpPostHandler();
