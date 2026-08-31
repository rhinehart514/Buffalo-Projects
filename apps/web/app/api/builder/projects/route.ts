import {
  projectCreateInputSchema,
  projectSchema,
  projectsResponseSchema,
} from "@buffalo/schema";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { getBuilderProjects } from "@/projects/repository";
import { createProject } from "@/services/projectService";
import { logger } from "@/utils/logger";
import { createSlug, withRandomSuffix } from "@/utils/slugGenerator";

export async function GET(request: Request) {
  const decoded =
    (await verifyAuth(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // The authenticated workspace includes Projects the caller co-owns, not
    // only Projects stored under their own Builder document. Public page
    // presence remains a separate projection concern.
    const projects = await getBuilderProjects(decoded.uid);
    return NextResponse.json(projectsResponseSchema.parse({ projects }));
  } catch (err) {
    logger.error("Error fetching projects:", err);
    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  // Owner-scoped: a session is the builder in the web app; an API key is the
  // CLI/MCP acting on the builder's behalf (e.g. `buffalo scan`). Either may
  // create projects for their own account.
  const decoded =
    (await verifyAuth(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parsedBody = projectCreateInputSchema.safeParse(
      await request.json().catch(() => undefined),
    );
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: "Invalid project data",
          issues: parsedBody.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }
    const body = parsedBody.data;

    const customUrls = sanitizeEvidenceUrls(
      body.evidenceBindings?.customUrls,
      10,
    );
    const project = await createProject(decoded.uid, {
      title: body.title,
      description: body.description,
      slug: withRandomSuffix(createSlug(body.slug || body.title)),
      stage: body.stage,
      builderRole: body.builderRole,
      category: body.category,
      primarySkills: body.primarySkills ?? [],
      proofStatements: body.proofStatements ?? [],
      currentAsk: body.currentAsk,
      privacy: body.privacy,
      projectUrl: body.projectUrl,
      githubRepoUrl: body.githubRepoUrl,
      coverImageUrl: body.coverImageUrl,
      openRoles: body.openRoles,
      evidenceBindings: customUrls.length > 0 ? { customUrls } : {},
      ...(body.curation ? { curation: body.curation } : {}),
      ...(body.order !== undefined ? { order: body.order } : {}),
    });

    return NextResponse.json(
      {
        project: projectSchema.parse(project),
        // Creation is the one owner-only response that reveals a new link
        // credential. It is never included in later list/read projections.
        ...(project.privacy === "link" && project.shareToken
          ? { shareToken: project.shareToken }
          : {}),
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid project data" },
        { status: 400 },
      );
    }
    logger.error("Error creating project:", err);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}
