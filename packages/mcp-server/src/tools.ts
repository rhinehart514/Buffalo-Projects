import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BuffaloProjectsClient } from "./api.js";

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

export function registerTools(
  server: McpServer,
  client: BuffaloProjectsClient,
) {
  // ── get_profile ──────────────────────────────────────────────
  server.tool(
    "get_profile",
    "Get your Buffalo Projects builder profile — name, bio, tags, and project page URL.",
    {},
    async () => {
      try {
        const profile = await client.getProfile();
        if (!profile) {
          return textResult(
            "No builder profile found.\n\n" +
              "Create your profile at: https://buffaloprojects.com/signup",
          );
        }

        const lines = [
          `# ${profile.name}`,
          profile.oneLiner ? `> ${profile.oneLiner}` : null,
          profile.bio ? `\n${profile.bio}` : null,
          profile.tags?.length ? `\nTags: ${profile.tags.join(", ")}` : null,
          profile.githubUsername ? `GitHub: @${profile.githubUsername}` : null,
          `\n🔗 Project page: https://buffaloprojects.com/b/${profile.handle}`,
        ]
          .filter(Boolean)
          .join("\n");

        return textResult(lines);
      } catch (err) {
        return textResult(
          `Error: ${err instanceof Error ? err.message : "Failed to fetch profile"}`,
        );
      }
    },
  );

  // ── get_projects ─────────────────────────────────────────────
  server.tool(
    "get_projects",
    "List your Buffalo Projects — titles, descriptions, and URLs.",
    {},
    async () => {
      try {
        const projects = await client.getProjects();
        const profile = await client.getProfile();
        const handle = profile?.handle;

        if (projects.length === 0) {
          return textResult(
            "You don't have any projects yet.\n\n" +
              "Create your first project at: https://buffaloprojects.com/dashboard/projects",
          );
        }

        const lines = projects.map((p, i) => {
          const parts = [
            `${i + 1}. **${p.title}**`,
            p.description ? `   ${p.description}` : null,
            p.projectUrl ? `   URL: ${p.projectUrl}` : null,
            p.githubRepoUrl ? `   Repo: ${p.githubRepoUrl}` : null,
          ]
            .filter(Boolean)
            .join("\n");
          return parts;
        });

        const footer = handle
          ? `\n🔗 Project page: https://buffaloprojects.com/b/${handle}`
          : "";

        return textResult(
          `# Your Projects (${projects.length})\n\n${lines.join("\n\n")}${footer}`,
        );
      } catch (err) {
        return textResult(
          `Error: ${err instanceof Error ? err.message : "Failed to fetch projects"}`,
        );
      }
    },
  );

  // ── get_activity ─────────────────────────────────────────────
  server.tool(
    "get_activity",
    "View your recent Buffalo Projects activity — work entries, commits, and milestones.",
    {
      limit: z
        .number()
        .min(1)
        .max(100)
        .default(20)
        .describe("Number of entries to return (default 20, max 100)"),
    },
    async ({ limit }) => {
      try {
        const entries = await client.getActivity(limit);
        const profile = await client.getProfile();
        const handle = profile?.handle;

        if (entries.length === 0) {
          return textResult(
            "No work entries yet.\n\n" +
              "Connect GitHub to auto-log your coding activity: https://buffaloprojects.com/dashboard/integrations\n" +
              "Or log work manually using the log_work tool.",
          );
        }

        // Group by date
        const grouped = new Map<string, typeof entries>();
        for (const entry of entries) {
          const existing = grouped.get(entry.dateKey);
          if (existing) {
            existing.push(entry);
          } else {
            grouped.set(entry.dateKey, [entry]);
          }
        }

        const lines: string[] = [
          `# Recent Activity (${entries.length} entries)\n`,
        ];
        for (const [dateKey, dayEntries] of grouped) {
          lines.push(`## ${dateKey}`);
          for (const e of dayEntries) {
            const source =
              e.source === "manual"
                ? "✏️"
                : e.source.startsWith("github")
                  ? "🐙"
                  : "📌";
            lines.push(`${source} ${e.title}`);
          }
          lines.push("");
        }

        if (handle) {
          lines.push(
            `🔗 Project page: https://buffaloprojects.com/b/${handle}`,
          );
        }

        return textResult(lines.join("\n"));
      } catch (err) {
        return textResult(
          `Error: ${err instanceof Error ? err.message : "Failed to fetch activity"}`,
        );
      }
    },
  );

  // ── log_work ─────────────────────────────────────────────────
  server.tool(
    "log_work",
    "Log a work entry to your Buffalo Projects activity feed. Use this to track what you shipped, built, or accomplished.",
    {
      title: z
        .string()
        .min(1)
        .max(200)
        .describe("What did you ship? (max 200 chars)"),
      project_id: z
        .string()
        .optional()
        .describe("Optional project ID to link this entry to"),
    },
    async ({ title, project_id }) => {
      try {
        const entry = await client.logWork(title, project_id);
        const profile = await client.getProfile();
        const handle = profile?.handle;

        const lines = [
          `✅ Logged: "${entry.title}"`,
          `Date: ${entry.dateKey}`,
          handle
            ? `\n🔗 View on your project page: https://buffaloprojects.com/b/${handle}`
            : null,
          `\nManage activity: https://buffaloprojects.com/dashboard/log`,
        ]
          .filter(Boolean)
          .join("\n");

        return textResult(lines);
      } catch (err) {
        return textResult(
          `Error: ${err instanceof Error ? err.message : "Failed to log work entry"}`,
        );
      }
    },
  );
}
