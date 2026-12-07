import type { Metadata } from "next";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { ButtonLink } from "@/components/ui/Button";
import { publicPageMetadata } from "@/lib/publicPages";
import { listCatalog } from "@/opportunityActions/catalog";
import styles from "@/opportunityActions/ui/OpportunityActions.module.css";
import { verifyOpportunity } from "@/opportunityActions/verification";

export const metadata: Metadata = publicPageMetadata({
  title: "Make something from a local opportunity",
  description:
    "Find a source-backed opportunity in Western New York and start with a working tool, application workbook or project.",
});
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export default async function OpportunitiesPage() {
  const checked = await Promise.all(
    listCatalog().map(async (opportunity) => ({
      opportunity,
      verification: await verifyOpportunity(opportunity),
    })),
  );
  const available = checked.filter(
    (item) => item.verification.status === "verified",
  );
  return (
    <FormPage align="top" width="wide">
      <article>
        <header className={styles["intro"]}>
          <h1>Turn a local opportunity into work you can start.</h1>
          <p>
            Find something worth pursuing in Western New York. Start with the
            evidence, a useful first version and a clear next step.
          </p>
          <div className={styles["introLinks"]}>
            <ButtonLink href="#opportunities">Find a starting point</ButtonLink>
            <Link className={styles["subtleLink"]} href="/app">
              Continue your work
            </Link>
          </div>
        </header>
        <section
          id="opportunities"
          aria-label="Available opportunities"
          className={styles["list"]}
        >
          {available.map(({ opportunity, verification }) => (
            <article key={opportunity.id} className={styles["item"]}>
              <div>
                <div className={styles["meta"]}>
                  <span className={styles["status"]}>
                    {opportunity.origin === "published-offer"
                      ? "Published opportunity"
                      : "Buffalo Projects build invitation"}
                  </span>
                  <span>{opportunity.region}</span>
                </div>
                <h2>
                  <Link href={`/start/${opportunity.id}`}>
                    {opportunity.title}
                  </Link>
                </h2>
                <p>{opportunity.summary}</p>
                <div className={styles["meta"]}>
                  <span>
                    Sources checked{" "}
                    {new Date(verification.checkedAt).toLocaleDateString(
                      "en-US",
                      {
                        month: "short",
                        day: "numeric",
                        timeZone: "America/New_York",
                      },
                    )}
                  </span>
                  {opportunity.deadline && (
                    <span>
                      Due{" "}
                      {new Date(opportunity.deadline).toLocaleDateString(
                        "en-US",
                        {
                          month: "long",
                          day: "numeric",
                          timeZone: "America/New_York",
                        },
                      )}
                    </span>
                  )}
                </div>
              </div>
              <div className={styles["itemAside"]}>
                <p>{opportunity.expectedOutput}</p>
                <ButtonLink href={`/start/${opportunity.id}`} variant="outline">
                  See what you can make
                </ButtonLink>
              </div>
            </article>
          ))}
          {!available.length && (
            <div className={styles["empty"]}>
              <h2>We’re checking the next starting points.</h2>
              <p>
                We couldn’t confirm current source evidence for these
                opportunities. Try again shortly, or continue a project you’ve
                already started.
              </p>
              <Link href="/app" className={styles["subtleLink"]}>
                Go to your work
              </Link>
            </div>
          )}
        </section>
        <p className={styles["updated"]}>
          A verified source tells you what is available. It doesn’t establish
          demand for a new business, guarantee eligibility or promise funding.
          Each starting point makes those limits visible.
        </p>
      </article>
    </FormPage>
  );
}
