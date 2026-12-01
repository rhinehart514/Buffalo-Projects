import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClaimPreview } from "../../FormPreview";
import { organizationPictures } from "../../pictures";

import { ClaimOrganizationScreen } from "./ClaimOrganizationScreen";

import { profilesBetaOpen } from "@/domain/profilesBeta";
import { publicPageMetadata } from "@/lib/publicPages";
import { loadOrganizationPage } from "@/organizations/pageRead";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Props {
  readonly params: Promise<{ slug: string }>;
}

const loadOrganization = async (slug: string) =>
  (await loadOrganizationPage(slug))?.organization ?? null;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const organization = await loadOrganization(slug);
  if (!organization) {
    return publicPageMetadata({
      title: "Organization not found",
      robots: { index: false, follow: false },
    });
  }
  return publicPageMetadata({
    title: {
      absolute: `Claim ${organization.displayName}’s page | Buffalo Projects`,
    },
    description: `Claim ${organization.displayName}’s page on Buffalo Projects.`,
    robots: { index: false, follow: true },
  });
}

export default async function ClaimOrganizationPage({ params }: Props) {
  const { slug } = await params;
  const projection = await loadOrganizationPage(slug);
  if (!projection) {
    notFound();
  }
  const { organization } = projection;

  // A claim leads into the Organization's Team, which is in beta: the screen
  // checks the reader's admission, the same check /app makes.
  return (
    <ClaimOrganizationScreen
      betaOpen={profilesBetaOpen()}
      organization={{
        displayName: organization.displayName,
        revision: organization.revision,
        slug: organization.slug,
      }}
      preview={
        <ClaimPreview
          projection={projection}
          picture={organizationPictures().mark(projection)}
        />
      }
    />
  );
}
