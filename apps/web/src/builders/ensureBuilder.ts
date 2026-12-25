import { ClientRequestError } from "@/services/http/clientRequest";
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

/**
 * A signed-in request a new account can make: refused as unknown (401), its
 * Builder is made and it is asked once more. Any other failure is thrown.
 */
export async function withOwnBuilder<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (
      error instanceof ClientRequestError &&
      error.status === 401 &&
      (await ensureOwnBuilder().catch(() => false))
    ) {
      return run();
    }
    throw error;
  }
}
