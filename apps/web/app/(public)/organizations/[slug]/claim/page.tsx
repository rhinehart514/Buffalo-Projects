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
      absolute: `Keep ${organization.displayName}’s page | Buffalo Projects`,
    },
    description: `Ask to keep ${organization.displayName}’s page on Buffalo Projects.`,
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
          eyebrow={organization.displayName}
          title="Keep this organization’s page"
          description="Say how you’re connected. Once we confirm it, you and your team post roles and events and correct what listings get wrong."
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
