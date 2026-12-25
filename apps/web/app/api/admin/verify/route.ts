import { jsonResponse } from "@/lib/http/response";
import { verifyAdmin } from "@/services/http/adminAuth";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  return jsonResponse({ isAdmin: !!admin });
}
