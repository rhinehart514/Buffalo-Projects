import { handleCohortRoom } from "./handler";

export function GET(request: Request): Promise<Response> {
  return handleCohortRoom(request);
}
