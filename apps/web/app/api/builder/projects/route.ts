import {
  projectCreateInputSchema,
  projectSchema,
  projectsResponseSchema,
} from "@buffalo/schema";
import { ZodError } from "zod";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { BuilderCapError, builderCapResponse } from "@/lib/builderCaps";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { readJsonBody } from "@/lib/http/body";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { tieNewWorkProject } from "@/projectImport/workProject";
import { getBuilderProjects } from "@/projects/repository";
import { createProject, createProjectIdempotent } from "@/projects/service";
import { logger } from "@/utils/logger";
import { createSlug, withRandomSuffix } from "@/utils/slugGenerator";
import { markWaitlistProject } from "@/waitlist/store";

export async function GET(request: Request) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // The authenticated workspace includes Projects the caller co-owns, not
    // only Projects stored under their own Builder document. Public page
    // presence remains a separate projection concern.
    const projects = await getBuilderProjects(decoded.uid);
    return jsonResponse(projectsResponseSchema.parse({ projects }));
  } catch (err) {
    logger.error("Error fetching projects:", err);
    return jsonResponse({ error: "Failed to fetch projects" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  // Owner-scoped: a session is the builder in the web app; an API key is the
  // CLI/MCP acting on the builder's behalf (e.g. `buffalo scan`). Either may
  // create projects for their own account.
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforce("api.write", decoded.uid);
  if (limited) {
    return limited;
  }

  try {
    const parsedBody = projectCreateInputSchema.safeParse(
      await readJsonBody(request).catch(() => undefined),
    );
    if (!parsedBody.success) {
      return jsonResponse(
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
    const operationId = request.headers.get("Idempotency-Key");
    if (
      operationId &&
      (operationId.length > 200 || !/^mcp:[a-f0-9]{64}$/.test(operationId))
    ) {
      return jsonResponse(
        { error: "Invalid idempotency key" },
        { status: 400 },
      );
    }

    const customUrls = sanitizeEvidenceUrls(
      body.evidenceBindings?.customUrls,
      10,
    );
    const projectInput = {
      title: body.title,
      description: body.description,
      slug: withRandomSuffix(createSlug(body.slug || body.title)),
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
    };
    const project = operationId
      ? await createProjectIdempotent(decoded.uid, projectInput, operationId)
      : await createProject(decoded.uid, projectInput);
    await markWaitlistProject(decoded.uid);
    await tieNewWorkProject(decoded.uid, project);

    return jsonResponse(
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
    if (err instanceof BuilderCapError) {
      return builderCapResponse(err);
    }
    if (err instanceof ZodError) {
      return jsonResponse({ error: "Invalid project data" }, { status: 400 });
    }
    logger.error("Error creating project:", err);
    return jsonResponse({ error: "Failed to create project" }, { status: 500 });
  }
}
