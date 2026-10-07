"use client";

import { Link } from "next-view-transitions";

import styles from "./Profile.module.css";

import { Button } from "@/components/ui/Button";
import { ArrowRight } from "@/icons";
import type { BriefMatch } from "@/organizations/briefMatchContract";

/** These cards can share the For you list with jobs without sharing failure state. */
export function ProjectBriefCards({
  matches,
}: {
  matches: readonly BriefMatch[];
}) {
  return matches.map((match) => (
    <li key={`${match.organizationId}:${match.offeringId}`}>
      <article className={styles["opening"]} aria-label={match.title}>
        <h3>{match.title}</h3>
        <span>{match.organizationName} · Project brief</span>
        <p>{match.description}</p>
        {match.shownSkill ? (
          <div className={styles["because"]}>
            <p>
              The brief names {match.shownSkill.label}: “
              {match.shownSkill.briefQuote}”
            </p>
            <p>Your work says: “{match.shownSkill.workLine}”</p>
            <p>
              Read the brief with the organization before agreeing to the work.
            </p>
          </div>
        ) : (
          <p className={styles["because"]}>
            Shares “{match.because.join(", ")}” with {match.projectTitle}. Read
            the brief with the organization before agreeing to the work.
          </p>
        )}
        <Link href={match.path} className={styles["textLink"]}>
          Read brief <ArrowRight size={16} aria-hidden />
        </Link>
      </article>
    </li>
  ));
}

export function ProjectBriefs({
  matches,
  onRetry,
}: {
  matches: readonly BriefMatch[] | null;
  onRetry: () => void;
}) {
  return (
    <section className={styles["section"]} aria-labelledby="briefs-heading">
      <div className={styles["sectionHead"]}>
        <div>
          <h2 id="briefs-heading">Project briefs for you</h2>
          <p>
            Organizations asking for work that shares words with your projects
            and introduction.
          </p>
        </div>
        <Link href="/organizations" className={styles["textLink"]}>
          Browse organizations
        </Link>
      </div>
      {matches === null ? (
        <div role="status">
          <p>
            Project briefs couldn’t load. Try again to read the organizations’
            requests.
          </p>
          <Button variant="outline" onClick={onRetry}>
            Try briefs again
          </Button>
        </div>
      ) : matches.length === 0 ? (
        <p>
          No matching briefs yet. Add what you’re building to a project, or
          browse organizations.
        </p>
      ) : (
        <ul className={styles["grid"]}>
          <ProjectBriefCards matches={matches} />
        </ul>
      )}
    </section>
  );
}
