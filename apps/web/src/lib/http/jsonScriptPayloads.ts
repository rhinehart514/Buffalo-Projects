/** Every parseable application/ld+json block on a page. */
export function parseJsonScriptPayloads(html: string): unknown[] {
  const payloads: unknown[] = [];
  const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html)) !== null) {
    const attributes = match[1] ?? "";
    if (
      !/\btype\s*=\s*["']application\/ld(?:\+|&#x2b;|&#43;)json["']/i.test(
        attributes,
      )
    ) {
      continue;
    }
    const body = (match[2] ?? "")
      .trim()
      .replace(/^<!--\s*/, "")
      .replace(/\s*-->$/, "");
    if (!body) {
      continue;
    }
    try {
      const payload: unknown = JSON.parse(body);
      payloads.push(payload);
    } catch {
      // One malformed JSON-LD block must not hide valid blocks on the page.
    }
  }
  return payloads;
}
