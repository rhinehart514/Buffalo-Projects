import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { ClaimOrganizationScreen } from "./ClaimOrganizationScreen";

import { PageHeader, PageShell } from "@/components/ui/Surface";
import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "@/organizations/capabilities";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Props {
  readonly params: Promise<{ slug: string }>;
}

function organizationResult(result: FindOrganizationResult) {
  return result.found ? result.projection.organization : null;
}

const loadOrganization = cache(async (slug: string) =>
  organizationResult(await findPublicOrganization({ idOrSlug: slug })),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const organization = await loadOrganization(slug);
  if (!organization) {
    return {
      title: "Organization not found | Buffalo Projects",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: {
      absolute: `Early access for ${organization.displayName} | Buffalo Projects`,
    },
    description: `Request early access to manage organization information for ${organization.displayName}.`,
    robots: { index: false, follow: true },
  };
}

export default async function ClaimOrganizationPage({ params }: Props) {
  const { slug } = await params;
  const organization = await loadOrganization(slug);
  if (!organization) {
    notFound();
  }

  return (
    <PageShell
      contentClassName="max-w-3xl py-14 font-sans sm:py-20"
      header={
        <PageHeader
          eyebrow="Organization early access"
          title={`Request early access for ${organization.displayName}`}
          description="Organization management is in early access. We’ll review your connection to this organization before granting editing access."
        />
      }
    >
      <ClaimOrganizationScreen
        organization={{
          displayName: organization.displayName,
          revision: organization.revision,
          slug: organization.slug,
        }}
      />
    </PageShell>
  );
}
