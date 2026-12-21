/**
 * Addresses of the Markdown twins of job and event pages (see
 * agentMarkdown.ts). Kept apart so proxy.ts can import it without pulling in
 * the job and event data.
 */

/** The `.md` twin of a public page path. */
export function markdownTwinPath(path: string): string {
  return `${path}.md`;
}

/** `/jobs/<slug>.md` or `/events/<id>.md`: the internal route that answers it. */
export function markdownTwinRoute(pathname: string): string | null {
  const match = /^\/(jobs|events)\/([^/]+)\.md$/u.exec(pathname);
  return match ? `/md/${match[1]}/${match[2]}` : null;
}
