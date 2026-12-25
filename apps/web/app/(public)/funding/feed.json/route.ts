import { serveFundingFeed } from "../serveFeed";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  return serveFundingFeed(request, "json");
}
