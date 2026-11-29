import { createHash } from "node:crypto";

import {
  projectAsksFromMarkdown,
  projectFromMarkdown,
  projectToMarkdown,
} from "@buffalo/projectmd";
import {
  projectSchema,
  type ProjectEvidence,
  type ProjectMilestone,
} from "@buffalo/schema";
import { z } from "zod";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { readJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import { draftAsksFromFile } from "@/projectAsks/service";
import { ProjectWriteConflictError } from "@/projects/errors";
import {
  getProject,
  resolveEditableProject,
  resolveReadableProject,
} from "@/projects/repository";
import { updateProject } from "@/projects/service";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function verifyProjectSyncRequest(request: Request) {
  return await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
}

function projectMarkdownResponse(
  markdown: string,
  projectId: string,
  asks?: { drafted: number; skipped: string[] },
) {
  return jsonResponse({
    markdown,
    hash: sha256(markdown),
    url: `/api/buffalo/projects/${encodeURIComponent(projectId)}/project-md`,
    asks,
  });
}

function reconcileStableIds<T extends { id?: string }>(
  parsed: T[],
  existing: T[],
  prefix: string,
  isSameRecord: (left: T, right: T) => boolean,
): Array<{
  item: T;
  previous?: T;
  id: string;
}> {
  const matchedExisting = new Map<number, number>();
  const usedExisting = new Set<number>();

  // Preserve identity only for a semantic match. Positional reuse can make a
  // replacement inherit a deleted record's provenance or milestone links.
  parsed.forEach((item, parsedIndex) => {
    const existingIndex = existing.findIndex(
      (candidate, index) =>
        !usedExisting.has(index) && isSameRecord(item, candidate),
    );
    if (existingIndex >= 0) {
      matchedExisting.set(parsedIndex, existingIndex);
      usedExisting.add(existingIndex);
    }
  });

  const reservedIds = new Set(
    existing.flatMap((item) => (item.id ? [item.id] : [])),
  );
  const assignedIds = new Set<string>();
  let nextId = 1;
  const allocateId = (preferred?: string) => {
    if (
      preferred &&
      !reservedIds.has(preferred) &&
      !assignedIds.has(preferred)
    ) {
      return preferred;
    }
    while (
      reservedIds.has(`${prefix}-${nextId}`) ||
      assignedIds.has(`${prefix}-${nextId}`)
    ) {
      nextId += 1;
    }
    const id = `${prefix}-${nextId}`;
    nextId += 1;
    return id;
  };

  return parsed.map((item, parsedIndex) => {
    const existingIndex = matchedExisting.get(parsedIndex);
    const previous =
      existingIndex === undefined ? undefined : existing[existingIndex];
    const reusableId =
      previous?.id && !assignedIds.has(previous.id) ? previous.id : undefined;
    const id = reusableId ?? allocateId(item.id);
    assignedIds.add(id);
    return { item, previous, id };
  });
}

export async function GET(request: Request, context: RouteContext) {
  const decoded = await verifyProjectSyncRequest(request);
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const resolved = await resolveReadableProject(projectId, decoded.uid);

    if (!resolved) {
      return jsonResponse({ error: "Project not found" }, { status: 404 });
    }

    return projectMarkdownResponse(
      projectToMarkdown(projectSchema.parse(resolved.project)),
      projectId,
    );
  } catch (error) {
    logger.error("Error reading project.md sync route:", error);
    return jsonResponse(
      { error: "Failed to read project.md" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const decoded = await verifyProjectSyncRequest(request);
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const resolved = await resolveEditableProject(projectId, decoded.uid);

    if (!resolved) {
      return jsonResponse({ error: "Project not found" }, { status: 404 });
    }
    const existing = resolved.project;

    const parsedBody = z
      .object({
        markdown: z.string().trim().min(1),
        force: z.boolean().optional(),
        lastPulledHash: z.string().nullable().optional(),
      })
      .strict()
      .safeParse(await readJsonBody(request).catch(() => null));
    if (!parsedBody.success) {
      return jsonResponse(
        { error: "Invalid project.md request" },
        { status: 400 },
      );
    }
    const body = parsedBody.data;

    const currentMarkdown = projectToMarkdown(projectSchema.parse(existing));
    const currentHash = sha256(currentMarkdown);
    const lastPulledHash = body.lastPulledHash ?? null;

    if (
      lastPulledHash &&
      lastPulledHash !== currentHash &&
      body.force !== true
    ) {
      return jsonResponse(
        {
          error:
            "Remote project.md changed since last pull. Re-run with force to overwrite deliberately.",
          hash: currentHash,
        },
        { status: 409 },
      );
    }

    const parsedResult = projectSchema.safeParse(
      projectFromMarkdown(body.markdown, {
        id: projectId,
        builderId: resolved.storageOwnerId,
      }),
    );
    if (!parsedResult.success) {
      return jsonResponse(
        {
          error: "Invalid project.md",
          issues: parsedResult.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }
    const parsed = parsedResult.data;

    const milestones = reconcileStableIds<ProjectMilestone>(
      parsed.milestones ?? [],
      existing.milestones ?? [],
      "milestone",
      (left, right) =>
        left.date === right.date &&
        left.title === right.title &&
        left.note === right.note,
    ).map(({ item, id }) => ({ ...item, id }));
    const currentMilestoneIds = new Set(
      milestones.flatMap((milestone) => (milestone.id ? [milestone.id] : [])),
    );
    const evidence = reconcileStableIds<ProjectEvidence>(
      parsed.evidence ?? [],
      existing.evidence ?? [],
      "evidence",
      (left, right) => left.source === right.source,
    ).map(({ item, previous, id }) =>
      previous
        ? {
            ...item,
            id,
            ...(previous.milestoneId &&
            currentMilestoneIds.has(previous.milestoneId)
              ? { milestoneId: previous.milestoneId }
              : {}),
            createdAt: previous.createdAt,
          }
        : { ...item, id },
    );

    const clearableFields = [
      "templateType",
      "category",
      "projectUrl",
      "githubRepoUrl",
      "coverImageUrl",
    ] as const;
    const deleteFields = clearableFields.filter(
      (field) => parsed[field] === undefined,
    );

    try {
      await updateProject(
        resolved.storageOwnerId,
        projectId,
        decoded.uid,
        {
          title: parsed.title,
          description: parsed.description,
          // project.md/v0.1 has no privacy field. Preserve the existing owner
          // choice instead of silently privatizing public or link-shared pages.
          templateType: parsed.templateType,
          category: parsed.category,
          primarySkills: parsed.primarySkills,
          proofStatements: parsed.proofStatements,
          skillEvidence: parsed.skillEvidence,
          projectUrl: parsed.projectUrl,
          githubRepoUrl: parsed.githubRepoUrl,
          coverImageUrl: parsed.coverImageUrl,
          evidence,
          milestones,
          evidenceBindings: parsed.evidenceBindings,
        },
        {
          deleteFields,
          ...(lastPulledHash && body.force !== true
            ? { expectedProject: existing }
            : {}),
        },
      );
    } catch (error) {
      if (!(error instanceof ProjectWriteConflictError)) {
        throw error;
      }
      const latest = await getProject(resolved.storageOwnerId, projectId);
      if (!latest) {
        throw error;
      }
      const latestMarkdown = projectToMarkdown(projectSchema.parse(latest));
      return jsonResponse(
        {
          error:
            "Remote project.md changed since last pull. Re-run with force to overwrite deliberately.",
          hash: sha256(latestMarkdown),
        },
        { status: 409 },
      );
    }

    const updated = await getProject(resolved.storageOwnerId, projectId);
    if (!updated) {
      throw new Error(
        "Updated Project could not be read from its storage home",
      );
    }
    const markdown = projectToMarkdown(projectSchema.parse(updated));

    const named = projectAsksFromMarkdown(body.markdown);
    const asks =
      named.length === 0
        ? undefined
        : await draftAsksFromFile(
            decoded.uid,
            resolved.storageOwnerId,
            projectId,
            named,
          );

    return projectMarkdownResponse(markdown, projectId, asks);
  } catch (error) {
    logger.error("Error writing project.md sync route:", error);
    return jsonResponse(
      { error: "Failed to write project.md" },
      { status: 500 },
    );
  }
}
