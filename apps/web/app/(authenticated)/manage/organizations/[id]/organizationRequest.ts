import { clientRequest } from "@/lib/http/clientRequest";
export async function organizationRequest<T>(
  id: string,
  path: string,
  body?: object,
): Promise<T> {
  return clientRequest<T>(
    `/api/manage/organizations/${encodeURIComponent(id)}/${path}`,
    {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    },
    "Couldn’t complete this change. Try again.",
  );
}
