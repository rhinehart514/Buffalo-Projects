import { handleRefreshCron } from "@/ops/refreshCron";
import { refreshStores, sendRefreshAlert } from "@/ops/refreshRunnerStore";
import { launchRefreshSandbox } from "@/ops/refreshSandbox";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Creating the sandbox clones main; the refresh itself runs in the VM after
// this function returns. 300s is the Hobby maximum.
export const maxDuration = 300;

export function GET(request: Request): Promise<Response> {
  return handleRefreshCron(request, {
    env: process.env,
    now: () => new Date(),
    stores: refreshStores,
    launch: launchRefreshSandbox,
    alert: sendRefreshAlert,
  });
}
