import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getMilestones,
  getWorkspaceByCode,
} from "@/services/acceleratorService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const milestones = await getMilestones(decoded.uid);
    const workspace = builder.workspaceCode
      ? await getWorkspaceByCode(builder.workspaceCode)
      : null;

    const sortedMilestones = [...milestones].sort((a, b) => a.week - b.week);

    // Build markdown export
    const lines: string[] = [];

    lines.push(`# ${builder.projectTitle || builder.name}`);
    lines.push("");

    if (builder.projectDescription) {
      lines.push(builder.projectDescription);
      lines.push("");
    }

    if (builder.oneLiner) {
      lines.push(`> ${builder.oneLiner}`);
      lines.push("");
    }

    // Canvas data
    if (workspace?.bmcData) {
      const blocks = Object.entries(workspace.bmcData);
      const filled = blocks.filter(([, v]) => v.items && v.items.length > 0);
      if (filled.length > 0) {
        lines.push("## Project Thinking");
        lines.push("");
        for (const [key, val] of filled) {
          const label = key
            .replace(/([A-Z])/g, " $1")
            .replace(/^./, (s) => s.toUpperCase())
            .trim();
          lines.push(`**${label}:** ${val.items.join(", ")}`);
        }
        lines.push("");
      }
    }

    // Tags
    if (builder.tags.length > 0) {
      lines.push(`**Tags:** ${builder.tags.join(", ")}`);
      lines.push("");
    }

    // Links
    const links: string[] = [];
    if (builder.projectUrl) {
      links.push(`- Live site: ${builder.projectUrl}`);
    }
    if (builder.githubRepoUrl) {
      links.push(`- GitHub: ${builder.githubRepoUrl}`);
    }
    links.push(
      `- Project page: https://buffaloprojects.com/b/${builder.handle}`,
    );
    if (links.length > 0) {
      lines.push("## Links");
      lines.push("");
      lines.push(...links);
      lines.push("");
    }

    // Milestones
    if (sortedMilestones.length > 0) {
      lines.push("## Milestone History");
      lines.push("");
      for (const m of sortedMilestones) {
        lines.push(`### Update ${m.week}`);
        lines.push(`**Shipped:** ${m.shipped}`);
        lines.push(`**Learned:** ${m.learned}`);
        if (m.next) {
          lines.push(`**Next:** ${m.next}`);
        }
        if (m.evidenceLinks && m.evidenceLinks.length > 0) {
          lines.push(`**Evidence:** ${m.evidenceLinks.join(", ")}`);
        }
        lines.push("");
      }
    }

    // Impact
    if (builder.metricLabel && builder.metricValue) {
      lines.push("## Impact");
      lines.push(`**${builder.metricLabel}:** ${builder.metricValue}`);
      lines.push("");
    }

    lines.push("---");
    lines.push(
      `*Exported from [Buffalo Projects](https://buffaloprojects.com/b/${builder.handle})*`,
    );

    const markdown = lines.join("\n");

    return new NextResponse(markdown, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${builder.handle}-context.md"`,
      },
    });
  } catch (err) {
    console.error("Export error:", err);
    return NextResponse.json(
      { error: "Failed to export context" },
      { status: 500 },
    );
  }
}
