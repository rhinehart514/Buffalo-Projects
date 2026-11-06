import {
  organizationVerifiedEmailResponse,
  organizationRepository,
} from "../../_shared";

import { createOrganizationEmbedHandlers } from "@/embeds/organizationManagement";
import { writeOrganizationEmbedConfiguration } from "@/embeds/organizationManagementRepository";
import { FirestoreEmbedConfigurationRepository } from "@/embeds/repository";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import { authorizedOrganization } from "@/organizations/management";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const handlers = createOrganizationEmbedHandlers({
  authenticate: authenticateOrganizationSubject,
  authorize: async (identifier, subject) => {
    const managed = await authorizedOrganization(
      identifier,
      subject,
      "publish",
      organizationRepository(),
    );
    return managed
      ? { organizationId: managed.record.id, revision: managed.record.revision }
      : null;
  },
  read: (organizationId) =>
    new FirestoreEmbedConfigurationRepository().findByResource(
      "organization",
      organizationId,
    ),
  write: writeOrganizationEmbedConfiguration,
});

interface Context {
  readonly params: Promise<{ id: string }>;
}
export async function GET(
  request: Request,
  { params }: Context,
): Promise<Response> {
  return handlers.GET(request, (await params).id);
}
export async function PUT(
  request: Request,
  { params }: Context,
): Promise<Response> {
  const subject = await authenticateOrganizationSubject(request);
  if (subject) {
    const verification = organizationVerifiedEmailResponse(subject);
    if (verification) {
      return verification;
    }
  }
  return handlers.PUT(request, (await params).id, subject);
}
