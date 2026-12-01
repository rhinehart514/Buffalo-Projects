import { listPublicBuilders } from "./handler";

export function GET(request: Request) {
  return listPublicBuilders(request);
}
