import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { publicPageMetadata } from "@/lib/publicPages";
import { getOpportunity } from "@/opportunityActions/catalog";
import styles from "@/opportunityActions/ui/OpportunityActions.module.css";
import { StartAction } from "@/opportunityActions/ui/StartAction";
import { verifyOpportunity } from "@/opportunityActions/verification";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const opportunity = getOpportunity((await params).id);
  return publicPageMetadata({
    title: opportunity ? `${opportunity.title}` : "Opportunity unavailable",
  });
}
export default async function OpportunityPage({ params }: Props) {
  const opportunity = getOpportunity((await params).id);
  if (!opportunity) {
    notFound();
  }
  const verification = await verifyOpportunity(opportunity);
  return (
    <FormPage align="top" width="wide">
      <article>
        <Link className={styles["back"]} href="/start">
          All opportunities
        </Link>
        <header className={styles["intro"]}>
          <h1 className={styles["title"]}>{opportunity.title}</h1>
          <p>{opportunity.summary}</p>
          <div className={styles["meta"]}>
            <span>
              {opportunity.origin === "published-offer"
                ? "Published opportunity"
                : "A Buffalo Projects build invitation"}
            </span>
            <span>{opportunity.region}</span>
            {opportunity.deadline && (
              <span>
                Deadline:{" "}
                {new Date(opportunity.deadline).toLocaleString("en-US", {
                  dateStyle: "long",
                  timeStyle: "short",
                  timeZone: "America/New_York",
                })}{" "}
                Eastern
              </span>
            )}
          </div>
        </header>
        {verification.status !== "verified" && (
          <div role="status" className={styles["notice"]}>
            <strong>This starting point is not currently available.</strong>
            <p>
              {verification.reasons.join(" ") ||
                "We could not confirm the current source requirements."}{" "}
              The details below are retained for reference. Check the publisher
              before acting.
            </p>
          </div>
        )}
        <div className={styles["layout"]}>
          <div className={styles["main"]}>
            <section>
              <h2>What you can make</h2>
              <p>{opportunity.expectedOutput}</p>
              <p>{opportunity.who}</p>
            </section>
            <section>
              <h2>Start here</h2>
              <ol>
                {opportunity.steps.map((step) => (
                  <li key={step.id}>
                    <h3>{step.title}</h3>
                    <p>{step.instruction}</p>
                    <p className={styles["sectionNote"]}>
                      Keep evidence: {step.evidenceRequired}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
            {opportunity.eligibility.length > 0 && (
              <section>
                <h2>Who can take part</h2>
                <ul>
                  {opportunity.eligibility.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {opportunity.constraints.length > 0 && (
              <section>
                <h2>Before you commit</h2>
                <ul>
                  {opportunity.constraints.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {opportunity.hypotheses.length > 0 && (
              <section>
                <h2>What still needs testing</h2>
                <p className={styles["sectionNote"]}>
                  These are possibilities to investigate, not verified findings.
                </p>
                <ul>
                  {opportunity.hypotheses.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h2>Evidence you can inspect</h2>
              {opportunity.sources.map((source) => (
                <div key={source.id} className={styles["source"]}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.label}
                  </a>
                  <ul>
                    {source.facts.map((fact) => (
                      <li key={fact}>{fact}</li>
                    ))}
                  </ul>
                  {source.dataAsOf && (
                    <p className={styles["sectionNote"]}>
                      Data period: {source.dataAsOf}
                    </p>
                  )}
                  {source.limitations.map((item) => (
                    <p key={item} className={styles["sectionNote"]}>
                      {item}
                    </p>
                  ))}
                </div>
              ))}
              <p className={styles["updated"]}>
                Last checked{" "}
                {new Date(verification.checkedAt).toLocaleString("en-US", {
                  timeZone: "America/New_York",
                })}{" "}
                Eastern. Source changes can make a starting point unavailable.
              </p>
            </section>
          </div>
          <StartAction opportunity={opportunity} verification={verification} />
        </div>
      </article>
    </FormPage>
  );
}
