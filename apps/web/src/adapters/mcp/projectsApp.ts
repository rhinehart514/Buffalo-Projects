import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { projectsCardHtml } from "./generated/projects-card-html";

/** Hosts cache UI by URI. Bump this version when publishing changed visual bytes. */
export const projectsAppResourceUri = "ui://buffalo-projects/projects/v2.html";

/**
 * Your projects and teams, drawn inside the chat when an agent reads
 * buffalo.project or buffalo.team: every project with its Stage and two weeks
 * of activity, one project's health, what's next and its sources, and a
 * team's table with its columns, saved views and waiting handoffs, a value
 * column written in place. It shows only tool results and asks the host for
 * any other read or write, so it reaches no network itself.
 */
export function registerProjectsAppResource(server: McpServer): void {
  server.registerResource(
    "buffalo-projects",
    projectsAppResourceUri,
    {
      title: "Your projects and teams",
      description:
        "Your Buffalo Projects projects and teams with their Stage, health and activity, drawn from buffalo.project and buffalo.team. No external network requests.",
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
