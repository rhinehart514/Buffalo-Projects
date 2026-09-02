/**
 * Serialize structured data for an inline JSON-LD script.
 *
 * JSON alone does not protect a script element: an owner-controlled
 * `</script>` can end the element before the browser parses the JSON. Escaping
 * HTML-significant characters keeps the payload valid JSON while preventing
 * it from changing the surrounding document.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}
