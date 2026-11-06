import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClaimOrganizationScreen } from "./ClaimOrganizationScreen";

import { PageHeader, PageShell } from "@/components/ui/Surface";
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
      absolute: `Early access for ${organization.displayName} | Buffalo Projects`,
    },
    description: `Request early access to manage organization information for ${organization.displayName}.`,
    robots: { index: false, follow: true },
  });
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
