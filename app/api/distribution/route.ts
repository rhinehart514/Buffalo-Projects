/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
import { NextResponse } from "next/server";

import {
  getDistribution,
  initializeDistribution,
  addDistributionTarget,
  updateDistributionTarget,
  addContentPiece,
  setDistributionLane,
} from "@/services/acceleratorService";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const builderId = searchParams.get("builderId");

    if (!builderId) {
      return NextResponse.json(
        { error: "builderId is required" },
        { status: 400 },
      );
    }

    let dist = await getDistribution(builderId);
    if (!dist) {
      dist = await initializeDistribution(builderId);
    }
    return NextResponse.json(dist);
  } catch (err) {
    console.error("Error fetching distribution:", err);
    return NextResponse.json(
      { error: "Failed to fetch distribution data" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { builderId, action } = body;

    if (!builderId || !action) {
      return NextResponse.json(
        { error: "builderId and action are required" },
        { status: 400 },
      );
    }

    switch (action) {
      case "addTarget": {
        const { target } = body;
        if (!target?.name || !target?.channel) {
          return NextResponse.json(
            { error: "target.name and target.channel are required" },
            { status: 400 },
          );
        }
        await addDistributionTarget(builderId, target);
        break;
      }

      case "updateTarget": {
        const { targetId, update } = body;
        if (!targetId) {
          return NextResponse.json(
            { error: "targetId is required" },
            { status: 400 },
          );
        }
        await updateDistributionTarget(builderId, targetId, update);
        break;
      }

      case "addContent": {
        const { piece } = body;
        if (!piece?.platform || !piece?.content) {
          return NextResponse.json(
            { error: "piece.platform and piece.content are required" },
            { status: 400 },
          );
        }
        await addContentPiece(builderId, piece);
        break;
      }

      case "setLane": {
        const { lane, strategy } = body;
        if (!lane) {
          return NextResponse.json(
            { error: "lane is required" },
            { status: 400 },
          );
        }
        await setDistributionLane(builderId, lane, strategy ?? "");
        break;
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 },
        );
    }

    // Return updated distribution data
    const dist = await getDistribution(builderId);
    return NextResponse.json(dist);
  } catch (err) {
    console.error("Distribution action error:", err);
    return NextResponse.json(
      { error: "Failed to perform distribution action" },
      { status: 500 },
    );
  }
}
