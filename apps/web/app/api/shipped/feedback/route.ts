import { dependencies } from "../dependencies";
import { handleFeedbackPost } from "../handler";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleFeedbackPost(request, dependencies(request));
}
