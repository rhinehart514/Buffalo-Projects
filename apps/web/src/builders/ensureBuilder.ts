import { getIdToken } from "@/services/http/getIdToken";

/**
 * Make the minimal Builder for the signed-in account if it has none (POST
 * /api/builder/me). True once one exists; false when it couldn't be made.
 */
export async function ensureOwnBuilder(): Promise<boolean> {
  const token = await getIdToken();
  if (!token) {
    return false;
  }
  const response = await fetch("/api/builder/me", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return response.ok;
}
