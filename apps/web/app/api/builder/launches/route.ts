import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { createLaunch, getLaunches } from "@/services/launchControlService";
import { getProject } from "@/services/projectService";
import type {
  LaunchGoal,
  LaunchStatus,
  ReadinessSnapshot,
} from "@/types/accelerator";
import { logger } from "@/utils/logger";

const VALID_GOALS: LaunchGoal[] = [
  "internship",
  "grant",
  "accelerator",
  "mentor",
  "users",
  "collaborators",
  "demo_day",
];

const VALID_STATUSES: LaunchStatus[] = [
  "draft",
  "ready",
  "launched",
  "paused",
  "completed",
];

function linkOnlyUrlHasToken(artifactUrl: string, shareToken: string) {
  try {
    const url = new URL(artifactUrl, "https://buffalo.local");
    return url.searchParams.get("token") === shareToken;
  } catch {
    return false;
  }
}

function sanitizeReadinessSnapshot(
  value: unknown,
): ReadinessSnapshot | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const data = value as Record<string, unknown>;
  return {
    score: typeof data["score"] === "number" ? data["score"] : 0,
    label:
      typeof data["label"] === "string" ? data["label"].slice(0, 80) : "Draft",
    strengths: Array.isArray(data["strengths"])
      ? data["strengths"]
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 8)
      : [],
    gaps: Array.isArray(data["gaps"])
      ? data["gaps"]
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 8)
      : [],
    nextAction:
      typeof data["nextAction"] === "string"
        ? data["nextAction"].trim().slice(0, 240)
        : "Choose the next launch action.",
    capturedAt: new Date(),
  };
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const launches = await getLaunches(decoded.uid);
    return NextResponse.json({ launches });
  } catch (err) {
    logger.error("Error fetching launches:", err);
    return NextResponse.json(
      { error: "Failed to fetch launches" },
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
    const goal = body["goal"];
    const status = body["status"];

    if (!projectId) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 },
      );
    }
    if (typeof goal !== "string" || !VALID_GOALS.includes(goal as LaunchGoal)) {
      return NextResponse.json({ error: "goal is invalid" }, { status: 400 });
    }
    if (
      status !== undefined &&
      (typeof status !== "string" ||
        !VALID_STATUSES.includes(status as LaunchStatus))
    ) {
      return NextResponse.json({ error: "status is invalid" }, { status: 400 });
    }

    const project = await getProject(decoded.uid, projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const targetAudience = Array.isArray(body["targetAudience"])
      ? body["targetAudience"]
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const artifactUrl =
      typeof body["artifactUrl"] === "string"
        ? body["artifactUrl"].trim().slice(0, 1000)
        : undefined;
    if (artifactUrl) {
      if (project.privacy === "private" || project.privacy === "encrypted") {
        return NextResponse.json(
          { error: "Project must be link-only or public before sending" },
          { status: 400 },
        );
      }
      if (
        project.privacy === "link" &&
        (!project.shareToken ||
          !linkOnlyUrlHasToken(artifactUrl, project.shareToken))
      ) {
        return NextResponse.json(
          { error: "Link-only sends must include the project share token" },
          { status: 400 },
        );
      }
    }

    const launch = await createLaunch(decoded.uid, {
      projectId,
      goal: goal as LaunchGoal,
      status: status as LaunchStatus | undefined,
      artifactUrl,
      targetAudience,
      readinessSnapshot: sanitizeReadinessSnapshot(body["readinessSnapshot"]),
    });

    return NextResponse.json({ launch }, { status: 201 });
  } catch (err) {
    logger.error("Error creating launch:", err);
    return NextResponse.json(
      { error: "Failed to create launch" },
      { status: 500 },
    );
  }
}
