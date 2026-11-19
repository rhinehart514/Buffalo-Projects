import type { z } from "zod";

/** The balanced JSON object that starts at `start`, honoring strings. */
export function jsonObjectAt(text: string, start: number): string | null {
  if (text[start] !== "{") {
    return null;
  }
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (char === "\\") {
        index += 1;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }
  return null;
}

/** JSON text read by `schema`; null when it is not JSON or does not fit. */
export function parsedJson<T>(text: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * The object literal a page assigns right after `marker`
 * (`phApp.ddo = {...}`), read by `schema`; null when absent or malformed.
 */
export function embeddedObject<T>(
  html: string,
  marker: RegExp,
  schema: z.ZodType<T>,
): T | null {
  const match = marker.exec(html);
  const json = match ? jsonObjectAt(html, match.index + match[0].length) : null;
  return json ? parsedJson(json, schema) : null;
}
