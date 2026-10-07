import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ConnectProjectScreen } from "./screen";

import { findPublicOrganization } from "@/organizations/capabilities";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { OrganizationTeamError } from "@/organizations/team";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Connect a Project",
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{ organization: string }>;
  searchParams: Promise<{ offering?: string }>;
}

/** A builder answers an Organization's published brief or asks it to confirm a role. */
export default async function ConnectProjectPage({
  params,
  searchParams,
}: Props) {
  const [{ organization: idOrSlug }, { offering: offeringId }] =
    await Promise.all([params, searchParams]);
  const result = await findPublicOrganization({ idOrSlug });
  if (!result.found) {
    notFound();
  }
  const organization = result.projection.organization;
  const offerings = await createOrganizationOfferings()
    .list(organization.id)
    .catch((error) => {
      if (error instanceof OrganizationTeamError && error.status === 404) {
        return [];
      }
      throw error;
    });
  const offering = offeringId
    ? offerings.find(
        (candidate) =>
          candidate.id === offeringId && candidate.kind === "project",
      )
    : undefined;
  if (offeringId && !offering) {
    notFound();
  }
  return (
    <ConnectProjectScreen
      organization={{
        id: organization.id,
        slug: organization.slug,
        displayName: organization.displayName,
      }}
      brief={
        offering
          ? {
              offeringId: offering.id,
              title: offering.title,
              description: offering.description,
              deadline: offering.deadline,
            }
          : null
      }
    />
  );
}
