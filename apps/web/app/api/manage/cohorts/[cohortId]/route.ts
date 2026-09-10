import {
  authenticateCohortSubject,
  dataResponse,
  getCohortRepository,
  invalidateCohortProjection,
  mapCohortError,
  readJsonRecord,
  requestIdFrom,
  unauthorizedResponse,
} from "../_shared";

import {
  getPrivateCohort,
  updateCohort,
  closeCohort,
} from "@/cohorts/capabilities";
import {
  cohortRevisionNumberSchema,
  cohortUpdateCommandSchema,
} from "@/cohorts/contracts";
import { authorizeOrganizationCapability } from "@/organizations/capabilities";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** Authorized private projection. Missing and unauthorized ids are identical. */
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
    const repository = getCohortRepository();
    const data = await getPrivateCohort(
      { repository, subjectId: subject.uid },
      cohortId,
    );
    return dataResponse(data);
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Update authored Cohort fields with an optimistic aggregate revision. */
export async function PATCH(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId } = await params;

  try {
    const body = await readJsonRecord(request);
    const input = cohortUpdateCommandSchema.parse({
      schemaVersion: body["schemaVersion"],
      expectedRevision: body["expectedRevision"],
      ...(body["convenerOrganizationId"] === undefined
        ? {}
        : { convenerOrganizationId: body["convenerOrganizationId"] }),
      ...(body["lifecycle"] === undefined
        ? {}
        : { lifecycle: body["lifecycle"] }),
      ...(body["visibility"] === undefined
        ? {}
        : { visibility: body["visibility"] }),
      ...(body["slug"] === undefined ? {} : { slug: body["slug"] }),
      ...(body["name"] === undefined ? {} : { name: body["name"] }),
      ...(body["purpose"] === undefined ? {} : { purpose: body["purpose"] }),
      ...(body["cadence"] === undefined ? {} : { cadence: body["cadence"] }),
    });
    const repository = getCohortRepository();
    const data = await updateCohort(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision: input.expectedRevision,
        requestId: requestIdFrom(body),
        authorizeOrganization: async (organizationId) => {
          await authorizeOrganizationCapability(
            organizationId,
            { subjectId: subject.uid, kind: "person" },
            "publish",
          );
        },
      },
      cohortId,
      input,
    );
    invalidateCohortProjection(data.id, data.slug);
    return dataResponse(data);
  } catch (error) {
    return mapCohortError(error);
  }
}

/** Close is a terminal, auditable state transition rather than deletion. */
export async function DELETE(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const subject = await authenticateCohortSubject(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const { cohortId } = await params;

  try {
    const body = await readJsonRecord(request);
    const expectedRevision = cohortRevisionNumberSchema.parse(
      body["expectedRevision"],
    );
    const repository = getCohortRepository();
    const data = await closeCohort(
      {
        repository,
        subjectId: subject.uid,
        expectedRevision,
        requestId: requestIdFrom(body),
      },
      cohortId,
    );
    invalidateCohortProjection(data.id, data.slug);
    return dataResponse(data);
  } catch (error) {
    return mapCohortError(error);
  }
}
