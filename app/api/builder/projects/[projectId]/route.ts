import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getProject,
  updateProject,
  deleteProject,
} from "@/services/projectService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  } catch (err) {
    logger.error("Error fetching project:", err);
    return NextResponse.json(
      { error: "Failed to fetch project" },
      { status: 500 },
    );
  }
}

const ALLOWED_FIELDS = [
  "title",
  "description",
  "privacy",
  "projectUrl",
  "githubRepoUrl",
  "coverImageUrl",
  "metricLabel",
  "metricValue",
  "order",
  "evidenceBindings",
] as const;

export async function PUT(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const existing = await getProject(decoded.uid, projectId);
    if (!existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    for (const field of ALLOWED_FIELDS) {
      if (field in body) {
        const val = body[field];
        if (field === "title" && typeof val === "string") {
          if (!val.trim()) {
            return NextResponse.json(
              { error: "title cannot be empty" },
              { status: 400 },
            );
          }
          if (val.length > 500) {
            return NextResponse.json(
              { error: "title must be under 500 characters" },
              { status: 400 },
            );
          }
          updates[field] = val.trim();
        } else if (field === "description" && typeof val === "string") {
          if (val.length > 2000) {
            return NextResponse.json(
              { error: "description must be under 2000 characters" },
              { status: 400 },
            );
          }
          updates[field] = val.trim();
        } else if (field === "privacy") {
          const valid = ["private", "link", "public", "encrypted"];
          if (typeof val !== "string" || !valid.includes(val)) {
            return NextResponse.json(
              { error: "privacy must be private, link, public, or encrypted" },
              { status: 400 },
            );
          }
          updates[field] = val;
        } else if (field === "order") {
          if (typeof val !== "number" || val < 0) {
            return NextResponse.json(
              { error: "order must be a non-negative number" },
              { status: 400 },
            );
          }
          updates[field] = val;
        } else if (field === "evidenceBindings") {
          if (typeof val !== "object" || val === null || Array.isArray(val)) {
            return NextResponse.json(
              { error: "evidenceBindings must be an object" },
              { status: 400 },
            );
          }
          const eb = val as Record<string, unknown>;
          const sanitized: Record<string, unknown> = {};
          if (typeof eb["githubRepo"] === "string") {
            sanitized["githubRepo"] = eb["githubRepo"].trim().slice(0, 200);
          }
          if (typeof eb["squareCatalogCategory"] === "string") {
            sanitized["squareCatalogCategory"] = eb["squareCatalogCategory"]
              .trim()
              .slice(0, 200);
          }
          if (typeof eb["instagramHandle"] === "string") {
            sanitized["instagramHandle"] = eb["instagramHandle"]
              .trim()
              .slice(0, 100);
          }
          if (typeof eb["substackUrl"] === "string") {
            sanitized["substackUrl"] = eb["substackUrl"].trim().slice(0, 500);
          }
          if (Array.isArray(eb["customUrls"])) {
            sanitized["customUrls"] = (eb["customUrls"] as unknown[])
              .filter((u): u is string => typeof u === "string")
              .map((u) => u.trim().slice(0, 100).toLowerCase())
              .filter((u) => u.length > 0)
              .slice(0, 10);
          }
          updates[field] = sanitized;
        } else if (typeof val === "string") {
          updates[field] = val.trim().slice(0, 500);
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ project: existing });
    }

    await updateProject(decoded.uid, projectId, updates);
    const updated = await getProject(decoded.uid, projectId);
    return NextResponse.json({ project: updated });
  } catch (err) {
    logger.error("Error updating project:", err);
    return NextResponse.json(
      { error: "Failed to update project" },
      { status: 500 },
    );
  }
}

// PATCH is an alias for PUT
export { PUT as PATCH };

export async function DELETE(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const existing = await getProject(decoded.uid, projectId);
    if (!existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    await deleteProject(decoded.uid, projectId);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Error deleting project:", err);
    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 },
    );
  }
}
