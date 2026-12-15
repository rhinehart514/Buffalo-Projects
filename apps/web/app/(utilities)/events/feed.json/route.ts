import { serveEventsFeed } from "../_components/feed-route";

export const dynamic = "force-dynamic";

export function GET(request: Request): Promise<Response> {
  return serveEventsFeed(request, "json");
}
