import { handleOpportunities } from "./handler";

export function GET(request: Request): Promise<Response> {
  return handleOpportunities(request);
}
