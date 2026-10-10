"use client";
import { Link } from "next-view-transitions";

import { ProjectBriefCards } from "./ProjectBriefs";
import styles from "./Skills.module.css";

import { Button, ButtonLink } from "@/components/ui/Button";
import { ArrowRight, Briefcase, ExternalLink, Sparkle } from "@/icons";
import type {
  Opportunities,
  ReachableSkill,
  SkillJobMatch,
} from "@/jobs/projectMatchContract";
import type { BriefMatch } from "@/organizations/briefMatchContract";

const REQUIREMENT = {
  required: "Required",
  preferred: "Preferred",
  mentioned: "Mentioned",
} as const;

/**
 * Posting quotes keep their source Markdown; strip only the emphasis and list
 * markers for reading. The words themselves are never changed.
 */
export function readableQuote(quote: string): string {
  return quote
    .replace(/\*\*|__/g, "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gmu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function SkillMatchCard({ match }: { match: SkillJobMatch }) {
  const required = match.credentials.filter(
    (credential) => credential.requirement === "required",
  );
  return (
    <article className={styles["card"]} aria-label={match.jobTitle}>
      <div className={styles["matchHead"]}>
        <Briefcase size={18} aria-hidden />
        <div>
          <h3>{match.jobTitle}</h3>
          <small className={styles["muted"]}>
            {match.employer} · {match.location} · {match.kind}
          </small>
        </div>
      </div>
      {match.skills.map((skill) => (
        <div key={skill.skill} className={styles["pair"]}>
          <p>
            <small>The posting says</small>“{readableQuote(skill.postingQuote)}”
            <span className={styles["muted"]}>
              {" "}
              {REQUIREMENT[skill.requirement]}
            </span>
          </p>
          <p>
            <small>Your work says{skill.vouched ? " · vouched" : ""}</small>“
            {skill.work.line}”
          </p>
        </div>
      ))}
      {required.length > 0 ? (
        <p className={styles["credential"]}>
          Also required: {required.map((item) => item.label).join(", ")}. A
          license or certification isn’t something your work can show; check the
          posting for what counts.
        </p>
      ) : null}
      {match.notShownYet.length > 0 ? (
        <p className={styles["muted"]}>
          Not shown in your work yet:{" "}
          {match.notShownYet.map((item) => item.label).join(", ")}.
        </p>
      ) : null}
      <div className={styles["decide"]}>
        <ButtonLink href={match.path} variant="outline" size="sm">
          View posting
        </ButtonLink>
        {match.applicationUrl ? (
          <ButtonLink
            href={match.applicationUrl}
            size="sm"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open application <ExternalLink size={14} aria-hidden />
          </ButtonLink>
        ) : null}
      </div>
    </article>
  );
}

function OneStepAway({ reachable }: { reachable: ReachableSkill }) {
  return (
    <aside className={styles["reach"]} aria-label="One step away">
      <strong>
        <Sparkle size={14} aria-hidden /> One step away
      </strong>
      <p>
        {reachable.openings}{" "}
        {reachable.openings === 1 ? "opening asks" : "openings ask"} for{" "}
        {reachable.label}.
        {reachable.alongside
          ? ` ${reachable.alongside.openings} of the openings that ask for ${reachable.alongside.label}, found in your work, ask for it too.`
          : ""}
      </p>
      <p>{reachable.suggestion}</p>
      <Link
        href={reachable.project ? `/app/${reachable.project.id}` : "/app"}
        className={styles["textLink"]}
      >
        {reachable.project
          ? `Add it to ${reachable.project.title}`
          : "Add a work entry"}{" "}
        <ArrowRight size={14} aria-hidden />
      </Link>
    </aside>
  );
}

/**
 * What Buffalo already has for your work. Skill matches show both quotes;
 * project matches share words with a project. Only you see this, and Buffalo
 * Projects never applies for you.
 */
export function BuffaloHasThis({
  opportunities,
  briefs = [],
  onRetry,
}: {
  opportunities: Opportunities | null;
  briefs?: readonly BriefMatch[] | null;
  onRetry: () => void;
}) {
  const {
    matches = [],
    skillMatches = [],
    reachable = [],
  } = opportunities ?? {};
  const nothing =
    opportunities !== null &&
    briefs !== null &&
    matches.length === 0 &&
    skillMatches.length === 0 &&
    briefs.length === 0;
  return (
    <section className={styles["column"]} aria-labelledby="buffalo-heading">
      <div className={styles["columnHead"]}>
        <h2 id="buffalo-heading" className={styles["heading"]}>
          For you
        </h2>
        {opportunities ? (
          <Link href="/jobs" className={styles["muted"]}>
            {opportunities.openings} openings listed now
          </Link>
        ) : null}
      </div>
      <p className={styles["lede"]}>
        Jobs and organization briefs connected to your work. Skill matches show
        the exact evidence; project matches explain the words they share. Only
        you see these suggestions.
      </p>
      {opportunities === null ? (
        <div role="status">
          <p>Jobs couldn’t load. Your project briefs can still appear below.</p>
          <Button variant="outline" onClick={onRetry}>
            Try jobs again
          </Button>
        </div>
      ) : null}
      {briefs === null ? (
        <div role="status">
          <p>
            Project briefs couldn’t load. Your job matches can still appear
            below.
          </p>
          <Button variant="outline" onClick={onRetry}>
            Try briefs again
          </Button>
        </div>
      ) : null}
      <ul className={styles["list"]}>
        {skillMatches.map((match) => (
          <li key={match.jobId}>
            <SkillMatchCard match={match} />
          </li>
        ))}
        {matches.map((match) => (
          <li key={match.path}>
            <Link href={match.path} className={styles["wordMatch"]}>
              <small>{match.kind}</small>
              <strong>{match.jobTitle}</strong>
              <span className={styles["muted"]}>
                {match.employer} · {match.location}
              </span>
              <span className={styles["muted"]}>
                For {match.projectTitle} — shares “{match.because.join(", ")}”
              </span>
            </Link>
          </li>
        ))}
        <ProjectBriefCards matches={briefs ?? []} />
        {nothing ? (
          <li className={styles["nothing"]}>
            <p>
              Nothing fits closely yet. Confirm a skill found in your work, or
              say what a project is looking for, and this fills in.
            </p>
          </li>
        ) : null}
      </ul>
      {reachable[0] ? <OneStepAway reachable={reachable[0]} /> : null}
      <p className={styles["muted"]}>
        Buffalo Projects opens the employer’s own application. It never applies
        for you.
      </p>
    </section>
  );
}
