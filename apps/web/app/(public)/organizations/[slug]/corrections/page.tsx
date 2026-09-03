import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";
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
      absolute: `Correct ${organization.displayName} | Buffalo Projects`,
    },
    description: `Review or suggest a correction to the source-backed public record for ${organization.displayName}.`,
    robots: { index: false, follow: true },
  };
}

export default async function OrganizationCorrectionsPage({ params }: Props) {
  const { slug } = await params;
  const organization = await loadOrganization(slug);
  if (!organization) {
    notFound();
  }

  const subject = encodeURIComponent(
    `Correction for ${organization.displayName} on Buffalo Projects`,
  );
  const organizationActionHref =
    organization.stewardship === "stewarded"
      ? `/manage/organizations/${encodeURIComponent(organization.id)}`
      : `/organizations/${encodeURIComponent(organization.slug)}/claim`;
  const organizationActionLabel =
    organization.stewardship === "unclaimed"
      ? "Request stewardship"
      : organization.stewardship === "pending"
        ? "Review stewardship status"
        : "Manage this Organization";

  return (
    <PageShell contentClassName="max-w-reading py-16 font-sans sm:py-24">
      <PageHeader
        eyebrow="Organization record"
        title={`Correct ${organization.displayName}`}
        description="Use the route that matches what needs to change. Source-owned Jobs and Events remain with their credited publishers; an authorized steward can maintain Organization-owned information."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Surface className="flex flex-col items-start gap-4 p-5">
          <div>
            <h2 className="font-semibold text-foreground">
              Organization information
            </h2>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              Request stewardship or sign in if this Organization has already
              granted you access.
            </p>
          </div>
          <ButtonLink render={<Link href={organizationActionHref} />}>
            {organizationActionLabel}
          </ButtonLink>
        </Surface>

        <Surface className="flex flex-col items-start gap-4 p-5">
          <div>
            <h2 className="font-semibold text-foreground">
              Source-backed activity
            </h2>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              Send the affected URL and the authoritative source. Buffalo
              Projects will preserve attribution while reviewing it.
            </p>
          </div>
          <ButtonLink
            href={`mailto:hi@buffaloprojects.com?subject=${subject}`}
            variant="secondary"
          >
            Suggest a correction
          </ButtonLink>
        </Surface>
      </div>

      <Link
        className="mt-8 inline-block text-sm font-medium text-success underline-offset-4 hover:underline"
        href={`/organizations/${encodeURIComponent(organization.slug)}`}
      >
        Back to {organization.displayName}
      </Link>
    </PageShell>
  );
}
