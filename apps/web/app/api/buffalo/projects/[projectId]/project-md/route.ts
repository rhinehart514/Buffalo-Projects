import { createHash } from "node:crypto";

import { projectFromMarkdown, projectToMarkdown } from "@buffalo/projectmd";
import { projectSchema } from "@buffalo/schema";
import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { getProject, updateProject } from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function verifyProjectSyncRequest(request: Request) {
  return (await verifyAuth(request)) ?? (await verifyApiKey(request));
}

function projectMarkdownResponse(markdown: string, projectId: string) {
  return NextResponse.json({
    markdown,
    hash: sha256(markdown),
    url: `/api/buffalo/projects/${encodeURIComponent(projectId)}/project-md`,
  });
}

export async function GET(request: Request, context: RouteContext) {
  const decoded = await verifyProjectSyncRequest(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const project = await getProject(decoded.uid, projectId);

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return projectMarkdownResponse(
      projectToMarkdown(projectSchema.parse(project)),
      projectId,
    );
  } catch (error) {
    logger.error("Error reading project.md sync route:", error);
    return NextResponse.json(
      { error: "Failed to read project.md" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const decoded = await verifyProjectSyncRequest(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const existing = await getProject(decoded.uid, projectId);

    if (!existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = (await request.json()) as {
      markdown?: unknown;
      force?: unknown;
      lastPulledHash?: unknown;
    };

    if (typeof body.markdown !== "string" || !body.markdown.trim()) {
      return NextResponse.json(
        { error: "markdown is required" },
        { status: 400 },
      );
    }

    const currentMarkdown = projectToMarkdown(projectSchema.parse(existing));
    const currentHash = sha256(currentMarkdown);
    const lastPulledHash =
      typeof body.lastPulledHash === "string" ? body.lastPulledHash : null;

    if (
      lastPulledHash &&
      lastPulledHash !== currentHash &&
      body.force !== true
    ) {
      return NextResponse.json(
        {
          error:
            "Remote project.md changed since last pull. Re-run with force to overwrite deliberately.",
          hash: currentHash,
        },
        { status: 409 },
      );
    }

    const parsed = projectFromMarkdown(body.markdown, {
      id: projectId,
      builderId: decoded.uid,
    });

    await updateProject(decoded.uid, projectId, {
      title: parsed.title,
      description: parsed.description,
      // project.md/v0.1 has no privacy field. Preserve the existing owner
      // choice instead of silently privatizing public or link-shared pages.
      stage: parsed.stage,
      category: parsed.category,
      primarySkills: parsed.primarySkills,
      currentAsk: parsed.currentAsk,
      proofStatements: parsed.proofStatements,
      skillEvidence: parsed.skillEvidence,
      projectUrl: parsed.projectUrl,
      githubRepoUrl: parsed.githubRepoUrl,
      coverImageUrl: parsed.coverImageUrl,
      metricLabel: parsed.metricLabel,
      metricValue: parsed.metricValue,
      evidenceBindings: parsed.evidenceBindings,
    });

    const updated = await getProject(decoded.uid, projectId);
    const markdown = updated
      ? projectToMarkdown(projectSchema.parse(updated))
      : body.markdown;

    return projectMarkdownResponse(markdown, projectId);
  } catch (error) {
    logger.error("Error writing project.md sync route:", error);
    return NextResponse.json(
      { error: "Failed to write project.md" },
      { status: 500 },
    );
  }
}
