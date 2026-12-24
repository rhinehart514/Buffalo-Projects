import { verifyBuilderSubject } from "@/builders/requestAuth";
import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { nextStepMutationSchema } from "@/next-steps/contracts";
import { loadNextSteps, mutateNextSteps } from "@/next-steps/service";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };
const json = (data: unknown, status = 200) =>
  jsonResponse(data, { status, headers });

export async function GET(request: Request) {
  const viewer = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!viewer) {
    return json({ error: "Unauthorized" }, 401);
  }
  try {
    const [jobs, events] = await Promise.all([
      readJobsSnapshot(),
      readEventContext(),
    ]);
    return json(await loadNextSteps(viewer.uid, { jobs, events }, new Date()));
  } catch {
    return json({ error: "Could not load your next steps. Try again." }, 500);
  }
}

export async function PUT(request: Request) {
  const viewer = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!viewer) {
    return json({ error: "Unauthorized" }, 401);
  }
  const parsed = nextStepMutationSchema.safeParse(
    await readJsonBody(request).catch(() => null),
  );
  if (!parsed.success) {
    return json({ error: "Check the fields and try again." }, 400);
  }
  const body = parsed.data;
  try {
    const result = await mutateNextSteps(viewer.uid, body);
    return json(result.body, result.status);
  } catch {
    return json(
      { error: "Could not save your changes. Your draft is still here." },
      500,
    );
  }
}
