import { handlePublicCohorts } from "./handler";

import { listPublicCohortProjections } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  return handlePublicCohorts(() =>
    listPublicCohortProjections(createFirestoreCohortRepository()),
  );
}
