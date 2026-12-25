import { releasesForAgents } from "./releases";

/** The release log as an MCP resource on the public server. */
export const RELEASES_RESOURCE = {
  uri: "buffalo://releases",
  metadata: {
    title: "Buffalo Projects releases",
    description:
      "What changed on Buffalo Projects, newest first: what each change does and its links, listed only once it is live. The same list as buffaloprojects.com/changelog.",
    mimeType: "application/json",
  },
} as const;

export function readReleasesResource(uri: URL, today?: string) {
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(releasesForAgents(today)),
      },
    ],
  };
}
