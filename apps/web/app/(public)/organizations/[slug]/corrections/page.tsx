import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CorrectionsPreview } from "../../FormPreview";
import styles from "../../OrganizationForms.module.css";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { ButtonLink } from "@/components/ui/Button";
import { organizationPath } from "@/lib/pagePaths";
import { publicPageMetadata } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { loadOrganizationPage } from "@/organizations/pageRead";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Props {
  readonly params: Promise<{ slug: string }>;
}

const loadOrganization = async (slug: string) =>
  (await loadOrganizationPage(slug))?.organization ?? null;

const CORRECTIONS_EMAIL = "hi@buffaloprojects.com";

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
  const projection = await loadOrganizationPage(slug);
  if (!projection) {
    notFound();
  }
  const { organization } = projection;

  // There is no corrections API: a correction is an email to us.
  const subject = encodeURIComponent(
    `Correction for ${organization.displayName} on Buffalo Projects`,
  );
  const page = organizationPath(organization.slug);
  const kept = organization.stewardship === "stewarded";
  const team = kept
    ? {
        body: `${organization.displayName}’s team answers for its roles, corrects them and changes what the page says on the page itself, signed in. Visitors see the same page without the controls.`,
        href: page,
        label: "Change it on the page",
      }
    : {
        body: "Take over the page with your work email, right on it. Then you answer for its roles, post new ones and correct what listings get wrong yourself.",
        href: `${page}#claim`,
        label: "Take over the page",
      };

  return (
    <FormPage align="top">
      <article className={cn(styles["page"], "bp-system")}>
        <div className={styles["shell"]}>
          <Link className={styles["back"]} href={page}>
            <span aria-hidden="true">←</span> {organization.displayName}
          </Link>
          <header className={styles["head"]}>
            <p className={styles["eyebrow"]}>Corrections</p>
            <h1 className={styles["title"]}>
              Fix something on {organization.displayName}’s page
            </h1>
            <p className={styles["lede"]}>
              Roles and events come from the sites that posted them. Tell us
              what’s wrong and where it’s right, and we fix it and keep the
              credit with that source.
            </p>
          </header>

          <section className={styles["plate"]} aria-label="Ways to fix it">
            <div className={styles["section"]}>
              <h2>Something listed is wrong</h2>
              <p>
                Send the page or role that’s wrong and a link that shows it
                right. This opens your email app, addressed to{" "}
                {CORRECTIONS_EMAIL}. We reply from the same address.
              </p>
              <div className={styles["actions"]}>
                <ButtonLink
                  href={`mailto:${CORRECTIONS_EMAIL}?subject=${subject}`}
                >
                  Email a correction
                </ButtonLink>
              </div>
            </div>

            <div className={styles["section"]}>
              <h2>Work there?</h2>
              <p>{team.body}</p>
              <div className={styles["actions"]}>
                <Link className={styles["textLink"]} href={team.href}>
                  {team.label} <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </section>
          <CorrectionsPreview projection={projection} />
        </div>
      </article>
    </FormPage>
  );
}
