import { revalidateSnapshots } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(request: Request): Response {
  return revalidateSnapshots(request);
}
