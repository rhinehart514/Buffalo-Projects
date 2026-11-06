import { verifyAdmin } from "@/lib/http/adminAuth";
import { jsonResponse } from "@/lib/http/response";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  return jsonResponse({ isAdmin: !!admin });
}
