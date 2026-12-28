import type { AppDataName } from "./appData";

import { ClientRequestError } from "@/services/http/clientRequest";

/** One of the app's own files, kept on the server until a screen needs it. */
export async function readAppData<T>(name: AppDataName): Promise<T> {
  const response = await fetch(`/api/whole/data/${name}`);
  if (!response.ok) {
    throw new ClientRequestError("Buffalo didn’t load", response.status);
  }
  // SAFETY: a file from this same build; openings.test.ts and appData.test.ts
  // read every entry against its shape.
  return (await response.json()) as T;
}
