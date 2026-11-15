import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/Button";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";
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
      absolute: `Correct ${organization.displayName} | Buffalo Projects`,
    },
    description: `Review or suggest a correction to the source-backed public record for ${organization.displayName}.`,
    robots: { index: false, follow: true },
  });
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
  const page = `/organizations/${encodeURIComponent(organization.slug)}`;
  const kept = organization.stewardship === "stewarded";
  const team = kept
    ? {
        heading: "Work there?",
        body: `${organization.displayName}’s team changes its page and closes or corrects its roles and events from Team.`,
        href: "/app/team",
        label: "Open your team",
      }
    : {
        heading: "Work there?",
        body: "Confirm the page, and you can post roles and events and correct what listings get wrong yourself.",
        href: `${page}/claim`,
        label: "Confirm this page",
      };

  return (
    <PageShell contentClassName="max-w-reading py-16 font-sans sm:py-24">
      <PageHeader
        eyebrow="Corrections"
        title={`Fix something on ${organization.displayName}’s page`}
        description="Roles and events come from the sites that posted them. Tell us what’s wrong and where it’s right, and we fix it and keep the credit with that source."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Surface className="flex flex-col items-start gap-4 p-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Something listed is wrong
            </h2>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              Send the page or role that’s wrong and a link that shows it right.
              We reply from hi@buffaloprojects.com.
            </p>
          </div>
          <ButtonLink href={`mailto:hi@buffaloprojects.com?subject=${subject}`}>
            Email a correction
          </ButtonLink>
        </Surface>

        <Surface className="flex flex-col items-start gap-4 p-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              {team.heading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              {team.body}
            </p>
          </div>
          <ButtonLink render={<Link href={team.href} />} variant="secondary">
            {team.label}
          </ButtonLink>
        </Surface>
      </div>

      <Link
        className="mt-8 inline-block text-sm font-medium text-success underline-offset-4 hover:underline"
        href={page}
      >
        Back to {organization.displayName}
      </Link>
    </PageShell>
  );
}
