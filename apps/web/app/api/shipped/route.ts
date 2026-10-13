import { dependencies } from "./dependencies";
import { handleShippedGet, handleShippedPost } from "./handler";

export const runtime = "nodejs";

export function GET() {
  return handleShippedGet(dependencies());
}

export function POST(request: Request) {
  return handleShippedPost(request, dependencies(request));
}
