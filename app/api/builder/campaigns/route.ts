import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  createCampaign,
  getCampaigns,
  getLaunches,
} from "@/services/launchControlService";
import { getProject } from "@/services/projectService";
import type { CampaignChannel } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const VALID_CHANNELS: CampaignChannel[] = [
  "email",
  "linkedin",
  "qr",
  "resume",
  "application",
  "mentor",
  "direct",
];

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const campaigns = await getCampaigns(decoded.uid);
    return NextResponse.json({ campaigns });
  } catch (err) {
    logger.error("Error fetching campaigns:", err);
    return NextResponse.json(
      { error: "Failed to fetch campaigns" },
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
    const launchId =
      typeof body["launchId"] === "string" ? body["launchId"].trim() : "";
    const projectId =
      typeof body["projectId"] === "string" ? body["projectId"].trim() : "";
    const channel = body["channel"];
    const target =
      typeof body["target"] === "string" ? body["target"].trim() : "";
    const message =
      typeof body["message"] === "string" ? body["message"].trim() : "";
    const artifactUrl =
      typeof body["artifactUrl"] === "string" ? body["artifactUrl"].trim() : "";

    if (!launchId || !projectId || !target || !message || !artifactUrl) {
      return NextResponse.json(
        {
          error:
            "launchId, projectId, target, message, and artifactUrl are required",
        },
        { status: 400 },
      );
    }
    if (
      typeof channel !== "string" ||
      !VALID_CHANNELS.includes(channel as CampaignChannel)
    ) {
      return NextResponse.json(
        { error: "channel is invalid" },
        { status: 400 },
      );
    }

    const [project, launches] = await Promise.all([
      getProject(decoded.uid, projectId),
      getLaunches(decoded.uid),
    ]);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    if (!launches.some((launch) => launch.id === launchId)) {
      return NextResponse.json({ error: "Launch not found" }, { status: 404 });
    }

    const campaign = await createCampaign(decoded.uid, {
      projectId,
      launchId,
      channel: channel as CampaignChannel,
      target: target.slice(0, 180),
      message: message.slice(0, 2000),
      artifactUrl: artifactUrl.slice(0, 1000),
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    logger.error("Error creating campaign:", err);
    return NextResponse.json(
      { error: "Failed to create campaign" },
      { status: 500 },
    );
  }
}
