import { getIdToken } from "@/lib/getIdToken";
export async function organizationRequest<T>(
  id: string,
  path: string,
  body?: object,
): Promise<T> {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in again to continue.");
  }
  const response = await fetch(
    `/api/manage/organizations/${encodeURIComponent(id)}/${path}`,
    {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    },
  );
  const payload: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof payload === "object" &&
        payload !== null &&
        "error" in payload &&
        typeof payload.error === "string"
        ? payload.error
        : "Couldn’t complete this change. Try again.",
    );
  }
  return payload as T;
}
