import { errorBody, privateJson, spaceRequestResponse } from "../../_lib";

import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { listReadableSpaceRequests } from "@/spaces/capabilities";
import { authorizedSpace } from "@/spaces/management";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ spaceId: string }>;
}

/** Space operators see only requests for their granted Space. */
export async function GET(request: Request, { params }: Params) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const { spaceId } = await params;
  const repository = createSpaceRepository();
  try {
    const managed = await authorizedSpace(
      spaceId,
      subject,
      "manage-requests",
      repository,
    );
    const requests = await listReadableSpaceRequests(
      managed.record.id,
      {
        subjectId: subject.uid,
        grants: managed.grants,
        actor: {
          kind: "person",
          id: subject.uid,
          label: subject.email ?? subject.uid,
        },
      },
      { repository },
    );
    return privateJson({ requests: requests.map(spaceRequestResponse) });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
