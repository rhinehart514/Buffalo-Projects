import { errorBody, privateJson } from "./_lib";

import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { currentSpaceGrants } from "@/spaces/management";
import { authorizeSpaceOperation } from "@/spaces/policy";
import { createSpaceRepository } from "@/spaces/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/** List only Spaces for which the authenticated subject has a real grant. */
export async function GET(request: Request) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  try {
    const repository = createSpaceRepository();
    const records = await repository.list();
    const spaces = (
      await Promise.all(
        records.map(async (record) => {
          const grants = await currentSpaceGrants(
            record,
            subject,
            await repository.listGrants(record.id),
          );
          const decision = authorizeSpaceOperation({
            record,
            grants,
            subjectId: subject.uid,
            operation: "read",
          });
          if (!decision.allowed) {
            return null;
          }
          return {
            space: record,
            role: decision.role,
          };
        }),
      )
    ).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    return privateJson({ spaces });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
