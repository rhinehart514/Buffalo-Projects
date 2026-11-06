import { errorBody, privateJson } from "../../_lib";

import { resolveEvidenceBackedSpacePlace } from "@/composition/publicSpaces";
import { verifyNetworkSubject as authenticatedSubject } from "@/lib/http/networkAuth";
import { findPublicOrganization } from "@/organizations/capabilities";
import { authorizedSpace } from "@/spaces/management";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ spaceId: string }> },
) {
  const subject = await authenticatedSubject(request);
  if (!subject) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  try {
    const { spaceId } = await params;
    const managed = await authorizedSpace(spaceId, subject, "read");
    const place = resolveEvidenceBackedSpacePlace(managed.record.placeId);
    const operators = await Promise.all(
      managed.record.operatorOrganizationIds.map(async (id) => {
        const result = await findPublicOrganization({ idOrSlug: id });
        if (!result.found || !result.projection) {
          return null;
        }
        const organization = result.projection.organization;
        return {
          id: organization.id,
          name: organization.displayName,
          href: `/organizations/${encodeURIComponent(organization.slug)}`,
        };
      }),
    );
    if (!place || operators.some((operator) => operator === null)) {
      return privateJson(
        { error: "Confirm the Space's place and operator before previewing." },
        422,
      );
    }
    return privateJson({ space: managed.record, place, operators });
  } catch (error) {
    const mapped = errorBody(error);
    return privateJson(mapped.body, mapped.status);
  }
}
