import {
  projectPrivacySchema,
  projectSchema,
  projectUpdateInputSchema,
} from "@buffalo/schema";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { readJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import { projectVisibilityChanged } from "@/projectEngagements/visibility";
import { followWorkProjectPrivacy } from "@/projectImport/gridChoice";
import { ProjectLifecycleConflictError } from "@/projects/errors";
import {
  getProject,
  resolveEditableProject,
  resolveReadableProject,
} from "@/projects/repository";
import { updateProject, deleteProject } from "@/projects/service";
import { logger } from "@/utils/logger";
import { createSlug } from "@/utils/slugGenerator";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    // Owners, co-owners, and collaborators read through this server
    // projection. Raw Project documents may contain a share credential and
    // are never browser-readable by collaborators.
    const resolved = await resolveReadableProject(projectId, decoded.uid);
    if (!resolved) {
      return jsonResponse({ error: "Project not found" }, { status: 404 });
    }
    return jsonResponse({
      project: projectSchema.parse(resolved.project),
    });
  } catch (err) {
    logger.error("Error fetching project:", err);
    return jsonResponse({ error: "Failed to fetch project" }, { status: 500 });
  }
}

const ALLOWED_FIELDS = [
  "slug",
  "title",
  "description",
  "privacy",
  "builderRole",
  "category",
  "primarySkills",
  "proofStatements",
  "skillEvidence",
  "projectUrl",
  "githubRepoUrl",
  "coverImageUrl",
  "metricLabel",
  "metricValue",
  "order",
  "curation",
  "evidenceBindings",
] as const;

export async function PUT(request: Request, context: RouteContext) {
  // Owner-scoped update: session (web) or API key (CLI/MCP enrichment).
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    // Any equal owner (storage home or co-owner) may edit content. Writes are
    // routed to the storage-home builder via resolved.storageOwnerId — the
    // content fields below never include ownership/membership fields, so a
    // co-owner cannot change owners or `builderId` through this route.
    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return jsonResponse({ error: "Project not found" }, { status: 404 });
    }
    const existing = resolved.project;

    const parsedBody = projectUpdateInputSchema.safeParse(
      await readJsonBody(request).catch(() => undefined),
    );
    if (!parsedBody.success) {
      return jsonResponse(
        {
          error: "Invalid project update",
          issues: parsedBody.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }
    const body: Record<string, unknown> = parsedBody.data;
    const updates: Record<string, unknown> = {};

    for (const field of ALLOWED_FIELDS) {
      if (field in body) {
        const val = body[field];
        if (field === "title" && typeof val === "string") {
          if (!val.trim()) {
            return jsonResponse(
              { error: "title cannot be empty" },
              { status: 400 },
            );
          }
          if (val.length > 500) {
            return jsonResponse(
              { error: "title must be under 500 characters" },
              { status: 400 },
            );
          }
          updates[field] = val.trim();
        } else if (field === "description" && typeof val === "string") {
          if (val.length > 2000) {
            return jsonResponse(
              { error: "description must be under 2000 characters" },
              { status: 400 },
            );
          }
          updates[field] = val.trim();
        } else if (field === "privacy") {
          const valid = ["private", "link", "public", "encrypted"];
          if (typeof val !== "string" || !valid.includes(val)) {
            return jsonResponse(
              { error: "privacy must be private, link, public, or encrypted" },
              { status: 400 },
            );
          }
          updates[field] = val;
        } else if (field === "order") {
          if (typeof val !== "number" || val < 0) {
            return jsonResponse(
              { error: "order must be a non-negative number" },
              { status: 400 },
            );
          }
          updates[field] = val;
        } else if (field === "curation") {
          const valid = ["featured", "foreground", "quiet"];
          if (typeof val !== "string" || !valid.includes(val)) {
            return jsonResponse(
              { error: "curation must be featured, foreground, or quiet" },
              { status: 400 },
            );
          }
          updates[field] = val;
        } else if (field === "evidenceBindings") {
          if (typeof val !== "object" || val === null || Array.isArray(val)) {
            return jsonResponse(
              { error: "evidenceBindings must be an object" },
              { status: 400 },
            );
          }
          const eb = val as Record<string, unknown>;
          const sanitized: Record<string, unknown> = {};
          if (typeof eb["githubRepo"] === "string") {
            sanitized["githubRepo"] = eb["githubRepo"].trim().slice(0, 200);
          }
          if (Array.isArray(eb["customUrls"])) {
            sanitized["customUrls"] = sanitizeEvidenceUrls(eb["customUrls"]);
          }
          updates[field] = sanitized;
        } else if (field === "primarySkills" || field === "proofStatements") {
          if (!Array.isArray(val)) {
            return jsonResponse(
              { error: `${field} must be an array` },
              { status: 400 },
            );
          }
          updates[field] = val
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim().slice(0, 160))
            .filter(Boolean)
            .slice(0, 12);
        } else if (field === "skillEvidence") {
          if (!Array.isArray(val)) {
            return jsonResponse(
              { error: "skillEvidence must be an array" },
              { status: 400 },
            );
          }
          updates[field] = val
            .filter((item): item is Record<string, unknown> => {
              return typeof item === "object" && item !== null;
            })
            .map((item) => ({
              skill:
                typeof item["skill"] === "string"
                  ? item["skill"].trim().slice(0, 120)
                  : "",
              evidence:
                typeof item["evidence"] === "string"
                  ? item["evidence"].trim().slice(0, 240)
                  : "",
              source:
                typeof item["source"] === "string"
                  ? item["source"].trim().slice(0, 40)
                  : "manual",
            }))
            .filter((item) => item.skill && item.evidence)
            .slice(0, 20);
        } else if (field === "slug" && typeof val === "string") {
          updates[field] = createSlug(val);
        } else if (typeof val === "string") {
          updates[field] = val.trim().slice(0, 500);
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      return jsonResponse({ project: projectSchema.parse(existing) });
    }

    await updateProject(
      resolved.storageOwnerId,
      projectId,
      decoded.uid,
      updates,
    );
    if ("privacy" in updates) {
      // A Project a Grid entry is changes that entry's level with it.
      const privacy = projectPrivacySchema.safeParse(updates["privacy"]);
      if (privacy.success && resolved.storageOwnerId === decoded.uid) {
        try {
          await followWorkProjectPrivacy(decoded.uid, projectId, privacy.data);
        } catch (error) {
          // The Project is already changed. A Grid entry that missed it reads
          // wider than the Project is, never narrower, and the next change fixes it.
          logger.error(
            "Could not carry a privacy change to its Grid entry:",
            error,
          );
        }
      }
      await projectVisibilityChanged({
        ownerId: resolved.storageOwnerId,
        projectId,
      });
    }
    const updated = await getProject(resolved.storageOwnerId, projectId);
    return jsonResponse({
      project: projectSchema.parse(updated),
      // Link credentials are disclosed only in the authenticated response that
      // explicitly requests link mode. Ordinary owner reads/lists and all
      // public DTOs continue to project through projectSchema and omit it.
      ...(updates["privacy"] === "link" && updated?.shareToken
        ? { shareToken: updated.shareToken }
        : {}),
    });
  } catch (err) {
    if (err instanceof ProjectLifecycleConflictError) {
      return jsonResponse({ error: err.message }, { status: 409 });
    }
    logger.error("Error updating project:", err);
    return jsonResponse({ error: "Failed to update project" }, { status: 500 });
  }
}

// PATCH is an alias for PUT
export { PUT as PATCH };

export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    // Guarded membership: deleting a shared project is storage-home only. A
    // co-owner can remove THEMSELVES via the co-owner membership endpoint, but
    // cannot destroy the project for everyone.
    const resolved = await resolveEditableProject(projectId, decoded.uid);
    if (!resolved) {
      return jsonResponse({ error: "Project not found" }, { status: 404 });
    }
    if (!resolved.isStorageOwner) {
      return jsonResponse(
        {
          error:
            "Only the project owner can delete a shared project. Remove yourself as a co-owner instead.",
        },
        { status: 403 },
      );
    }

    await deleteProject(resolved.storageOwnerId, projectId, decoded.uid);
    return jsonResponse({ success: true });
  } catch (err) {
    if (err instanceof ProjectLifecycleConflictError) {
      return jsonResponse({ error: err.message }, { status: 409 });
    }
    logger.error("Error deleting project:", err);
    return jsonResponse({ error: "Failed to delete project" }, { status: 500 });
  }
}
