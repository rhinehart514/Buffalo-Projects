import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClaimPreview } from "../../FormPreview";
import styles from "../../OrganizationForms.module.css";

import { ClaimOrganizationScreen } from "./ClaimOrganizationScreen";

import { FormPage } from "@/components/patterns/FormPage";
import { profilesBetaOpen } from "@/domain/profilesBeta";
import { publicPageMetadata } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { loadOrganizationPage } from "@/organizations/pageRead";
import { BetaScreen } from "@/profile/BetaScreen";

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
  const projection = await loadOrganizationPage(slug);
  if (!projection) {
    notFound();
  }
  const { organization } = projection;

  // Keeping a page leads into the organization's Team, which is in beta.
  if (!profilesBetaOpen()) {
    return <BetaScreen signedIn={false} />;
  }

  return (
    <FormPage variant="band" align="top" maxWidth={640}>
      <article className={cn(styles["page"], "bp-system")}>
        <div className={styles["shell"]}>
          <Link
            className={styles["back"]}
            href={`/organizations/${encodeURIComponent(organization.slug)}`}
          >
            <span aria-hidden="true">←</span> {organization.displayName}
          </Link>
          <ClaimOrganizationScreen
            organization={{
              displayName: organization.displayName,
              revision: organization.revision,
              slug: organization.slug,
            }}
          />
          <ClaimPreview projection={projection} />
        </div>
      </article>
    </FormPage>
  );
}
