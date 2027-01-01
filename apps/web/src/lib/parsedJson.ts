import type { z } from "zod";

/** JSON text read by `schema`; null when it is not JSON or does not fit. */
export function parsedJson<T>(text: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
