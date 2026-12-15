import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { projectsCardHtml } from "./generated/projects-card-html";

/** Hosts cache UI by URI. Bump this version when publishing changed visual bytes. */
export const projectsAppResourceUri = "ui://buffalo-projects/projects/v1.html";

/**
 * Your projects, drawn inside the chat when an agent reads buffalo.project:
 * every project with its Stage and two weeks of activity, and one project's
 * health, what's next and its sources. It shows only the tool's own result
 * and asks the host for any other read, so it reaches no network itself.
 */
export function registerProjectsAppResource(server: McpServer): void {
  server.registerResource(
    "buffalo-projects",
    projectsAppResourceUri,
    {
      title: "Your projects",
      description:
        "Your Buffalo Projects projects with their Stage and activity, drawn from buffalo.project. No external network requests.",
      mimeType: "text/html;profile=mcp-app",
    },
    () => ({
      contents: [
        {
          uri: projectsAppResourceUri,
          mimeType: "text/html;profile=mcp-app",
          text: projectsCardHtml,
          _meta: {
            ui: {
              prefersBorder: true,
              csp: {
                connectDomains: [],
                resourceDomains: [],
                frameDomains: [],
              },
            },
          },
        },
      ],
    }),
  );
}
