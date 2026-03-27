import { NextResponse } from "next/server";

import { updateBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * POST /api/screenshot
 * Captures screenshots of builder project URLs.
 * Triggered by cron or admin. Updates builder.projectScreenshotUrl.
 *
 * Uses free screenshot APIs that return direct image URLs.
 * Can be upgraded to Puppeteer/Playwright for self-hosted screenshots later.
 */
export async function POST(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  const expectedKey = process.env["MONITOR_API_KEY"];
  if (!expectedKey || apiKey !== expectedKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const buildersSnap = await adminDb
      .collection("builders")
      .where("profilePublic", "==", true)
      .get();

    const builders = buildersSnap.docs
      .map((doc) => {
        const data = doc.data() as Record<string, unknown>;
        return {
          uid: doc.id,
          projectUrl: (data["projectUrl"] as string) || "",
        };
      })
      .filter((b) => b.projectUrl.length > 0);

    let captured = 0;
    let failed = 0;

    // Process in batches of 3
    for (let i = 0; i < builders.length; i += 3) {
      const batch = builders.slice(i, i + 3);
      const results = await Promise.allSettled(
        batch.map(async (builder) => {
          try {
            const screenshotUrl = await captureScreenshot(builder.projectUrl);
            if (screenshotUrl) {
              await updateBuilder(builder.uid, {
                projectScreenshotUrl: screenshotUrl,
              });
              return "ok";
            }
            return "failed";
          } catch (_err) {
            return "failed";
          }
        }),
      );

      for (const r of results) {
        if (r.status === "fulfilled" && r.value === "ok") {
          captured++;
        } else {
          failed++;
        }
      }
    }

    return NextResponse.json({ captured, failed, total: builders.length });
  } catch (error) {
    return NextResponse.json(
      { error: "Screenshot capture failed", detail: String(error) },
      { status: 500 },
    );
  }
}

/**
 * GET /api/screenshot?handle=xxx
 * Capture screenshot for a single builder's project URL.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const handle = url.searchParams.get("handle");

  if (!handle) {
    return NextResponse.json({ error: "handle required" }, { status: 400 });
  }

  const { getBuilderByHandle } = await import("@/services/acceleratorService");
  const builder = await getBuilderByHandle(handle);

  if (!builder?.projectUrl) {
    return NextResponse.json(
      { error: "Builder not found or no project URL" },
      { status: 404 },
    );
  }

  const screenshotUrl = await captureScreenshot(builder.projectUrl);
  if (screenshotUrl) {
    await updateBuilder(builder.uid, { projectScreenshotUrl: screenshotUrl });
  }

  return NextResponse.json({
    screenshotUrl: screenshotUrl || null,
    projectUrl: builder.projectUrl,
  });
}

/**
 * Captures a screenshot using the Microlink API.
 * Returns the direct image URL from the API response.
 * Free tier: 50 req/day, good enough for weekly cron on < 50 builders.
 */
async function captureScreenshot(projectUrl: string): Promise<string | null> {
  try {
    const encoded = encodeURIComponent(projectUrl);
    const apiUrl = `https://api.microlink.io/?url=${encoded}&screenshot=true&meta=false&embed=screenshot.url&viewport.width=1280&viewport.height=800`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const res = await fetch(apiUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as {
      data?: { screenshot?: { url?: string } };
      screenshot?: { url?: string };
    };

    // Microlink with embed=screenshot.url redirects to the image
    // But when called with Accept: application/json, it returns JSON
    // The screenshot URL is in data.screenshot.url
    const screenshotUrl =
      data?.data?.screenshot?.url ?? data?.screenshot?.url ?? null;

    return screenshotUrl;
  } catch (_err) {
    return null;
  }
}
