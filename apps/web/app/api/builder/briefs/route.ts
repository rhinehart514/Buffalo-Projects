import { handleBriefs } from "./handler";

export function GET(request: Request): Promise<Response> {
  return handleBriefs(request);
}
