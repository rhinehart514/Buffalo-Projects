import { after } from "next/server";

import { handleRefreshComplete } from "@/ops/refreshCron";
import { refreshStores } from "@/ops/refreshRunnerStore";
import { stopRefreshSandbox } from "@/ops/refreshSandbox";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export function POST(request: Request): Promise<Response> {
  return handleRefreshComplete(request, {
    now: () => new Date(),
    stores: refreshStores,
    stop: stopRefreshSandbox,
    later: after,
  });
}
