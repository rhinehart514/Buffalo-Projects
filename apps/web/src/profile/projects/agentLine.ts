import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import type { Want } from "@/week/wants";

/**
 * What a person hands their agent: the whole job in one line, so it works
 * for an agent that can't open a page. Codex's web search returned nothing
 * for /bring.md and its sandbox has no network (12/15), so a line that only
 * said "read bring.md" left it with nothing to do. What they want from
 * Buffalo rides in the link it hands back.
 */
export function agentLine(wants: readonly Want[] = []): string {
  const site = PUBLIC_SITE_URL.replace(/^https:\/\//u, "");
  const want = wants.length > 0 ? `&want=${wants.join(",")}` : "";
  return `Bring my projects into Buffalo Projects: find the public GitHub repos I'm working on (at most 6, as owner/name, from my folders' git remotes) and give me ${PUBLIC_SITE_URL}/projects?bring=owner/name,owner/name${want} with them filled in. Full steps: ${site}/bring.md`;
}

export const AGENT_LINE = agentLine();
