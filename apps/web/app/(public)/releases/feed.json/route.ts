import { serveReleasesFeed } from "../serveFeed";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  return serveReleasesFeed(request, "json");
}
