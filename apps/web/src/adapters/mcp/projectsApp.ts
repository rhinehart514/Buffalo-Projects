import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { projectsCardHtml } from "./generated/projects-card-html";

/** Hosts cache UI by URI. Bump this version when publishing changed visual bytes. */
export const projectsAppResourceUri = "ui://buffalo-projects/projects/v6.html";

/**
 * Your projects and teams, drawn inside the chat when an agent reads
 * buffalo.project or buffalo.team: every project with its Stage and two weeks
 * of activity, one project's health, what's next and its sources, and a
 * team's table with its columns, saved views and waiting handoffs, a value
 * column written in place, and bringing projects in from buffalo.onboard: the
 * person picks which to start and which team they go in. It shows only tool results and asks the host for
 * any other read or write, so it reaches no network itself.
 */
export function registerProjectsAppResource(server: McpServer): void {
  server.registerResource(
    "buffalo-projects",
    projectsAppResourceUri,
    {
      title: "Your projects, teams and handoffs",
      description:
        "Your Buffalo Projects projects, teams and handoffs: Stage, health and activity from buffalo.project and buffalo.team, and what needs you, what is your agent's move and what you wait on from buffalo.handoffs, buffalo.handoff and buffalo.handoff_state; and bringing projects in and into a team from buffalo.onboard. No external network requests.",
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
