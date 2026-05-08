import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  createProjectUpdate,
  getProjectUpdates,
} from "@/services/launchControlService";
import { getProject } from "@/services/projectService";
import type { ProjectUpdate, ProjectUpdateStatus } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const VALID_STATUSES: ProjectUpdateStatus[] = [
  "draft",
  "published",
  "distributed",
  "archived",
];

const VALID_SOURCES: ProjectUpdate["source"][] = [
  "manual",
  "milestone",
  "github",
  "vouch",
  "metric",
];

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const updates = await getProjectUpdates(decoded.uid);
    return NextResponse.json({ updates });
  } catch (err) {
    logger.error("Error fetching project updates:", err);
    return NextResponse.json(
      { error: "Failed to fetch updates" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const projectId =
      typeof body["projectId"] === "string" ? body["projectId"].trim() : "";
    const title = typeof body["title"] === "string" ? body["title"].trim() : "";
    const bodyText =
      typeof body["body"] === "string" ? body["body"].trim() : "";
    const status = body["status"];
    const source = body["source"];

    if (!projectId || !title || !bodyText) {
      return NextResponse.json(
        { error: "projectId, title, and body are required" },
        { status: 400 },
      );
    }
    if (
      status !== undefined &&
      (typeof status !== "string" ||
        !VALID_STATUSES.includes(status as ProjectUpdateStatus))
    ) {
      return NextResponse.json({ error: "status is invalid" }, { status: 400 });
    }
    if (
      source !== undefined &&
      (typeof source !== "string" ||
        !VALID_SOURCES.includes(source as ProjectUpdate["source"]))
    ) {
      return NextResponse.json({ error: "source is invalid" }, { status: 400 });
    }

    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const update = await createProjectUpdate(decoded.uid, {
      projectId,
      title: title.slice(0, 160),
      body: bodyText.slice(0, 2000),
      status: status as ProjectUpdateStatus | undefined,
      source: source as ProjectUpdate["source"] | undefined,
      readinessImpact:
        typeof body["readinessImpact"] === "string"
          ? body["readinessImpact"].trim().slice(0, 240)
          : undefined,
      distributionPrompt:
        typeof body["distributionPrompt"] === "string"
          ? body["distributionPrompt"].trim().slice(0, 240)
          : undefined,
    });

    return NextResponse.json({ update }, { status: 201 });
  } catch (err) {
    logger.error("Error creating project update:", err);
    return NextResponse.json(
      { error: "Failed to create update" },
      { status: 500 },
    );
  }
}
