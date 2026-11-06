import {
  errorBody,
  privateJson,
  spaceRequestResponse,
} from "../../../manage/spaces/_lib";

import { readJsonBody } from "@/lib/http/body";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { requestSpaceUse } from "@/spaces/capabilities";
import { spaceRequestBodySchema } from "@/spaces/commands";
import { createSpaceRequest, resolveSpaceRecord } from "@/spaces/management";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ idOrSlug: string }>;
}

/** A request is authenticated and privacy-minimized before persistence. */
export async function POST(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  // The operator receives this request and its contact details; require an
  // address Firebase has verified so throwaway accounts cannot spam them.
  if (!subject.email || subject.emailVerified !== true) {
    return privateJson(
      { error: "Verify your email before requesting a space." },
      403,
    );
  }
  const rateLimit = await enforceApiRateLimit(
    request,
    `space-request:${subject.uid}`,
  );
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const { idOrSlug } = await params;
  let identifier: string;
  try {
    identifier = decodeURIComponent(idOrSlug).trim();
  } catch {
    return privateJson({ error: "Invalid Space identifier" }, 400);
  }
  const repository = createSpaceRepository();
  const record = await resolveSpaceRecord(identifier, repository);
  if (!record) {
    return privateJson({ error: "Space not found" }, 404);
  }

  const raw = await readJsonBody(request).catch(() => null);
  const parsed = spaceRequestBodySchema.safeParse(raw);
  if (!parsed.success) {
    return privateJson({ error: "Invalid Space request" }, 400);
  }

  try {
    const created = await requestSpaceUse(
      createSpaceRequest(record.id, subject, parsed.data),
      {
        subjectId: subject.uid,
        grants: [],
        actor: {
          kind: "person",
          id: subject.uid,
          label: subject.email ?? subject.uid,
        },
      },
      { repository },
    );
    return privateJson({ request: spaceRequestResponse(created) }, 201);
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
