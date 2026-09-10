import { NextResponse } from "next/server";

import {
  authenticateCohortSubject,
  getCohortRepository,
  mapCohortError,
  unauthorizedResponse,
} from "../../_shared";

import { exportCohortForSubject } from "@/cohorts/capabilities";
import { listCohortWork } from "@/cohorts/work";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** Export the role-filtered private Cohort package for the current subject. */
export async function GET(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId } = await params;

  try {
    const data = await exportCohortForSubject(
      { repository: getCohortRepository(), subjectId: subject.uid },
      cohortId,
    );
    const sharedWork = (
      await listCohortWork(cohortId, subject.uid, undefined, { all: true })
    )
      .filter((item) => data.exportedRole === "convener" || item.canWithdraw)
      .map(({ canWithdraw: _canWithdraw, ...item }) => item);
    return NextResponse.json(
      { ...data, data: { ...data.data, sharedWork } },
      {
        headers: {
          "content-disposition": `attachment; filename="cohort-${cohortId}-export.json"`,
          "cache-control": "no-store",
        },
      },
    );
  } catch (error) {
    return mapCohortError(error);
  }
}
