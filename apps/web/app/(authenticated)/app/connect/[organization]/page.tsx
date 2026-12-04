import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { readConnectProject } from "./read";
import { ConnectProjectScreen } from "./screen";

import { ProfileShell } from "@/profile/ProfileShell";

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
  const result = await readConnectProject(idOrSlug, offeringId);
  if (!result) {
    notFound();
  }
  const { organization, offering } = result;
  return (
    <ProfileShell>
      <ConnectProjectScreen
        organization={{
          id: organization.id,
          slug: organization.slug,
          displayName: organization.displayName,
        }}
        brief={
          offering
            ? {
                source: "offering" as const,
                id: offering.id,
                title: offering.title,
                description: offering.description,
                deadline: offering.deadline,
              }
            : null
        }
      />
    </ProfileShell>
  );
}
