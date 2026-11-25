import Link from "next/link";

import { AskRow } from "./components/AskRow";
import { OwnerOr } from "./components/ProjectOwnerTools";
import { toEntryDate } from "./components/workEntryHelpers";
import styles from "./ProjectPage.module.css";

import { Display } from "@/components/ui/Display";
import type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import type { PublicAsk } from "@/projectAsks/core";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

interface Props {
  builder: PublicBuilderClient;
  credits?: readonly PublicEngagementCredit[];
  project: PublicProjectClient;
  vouches: readonly PublicVouchClient[];
  workEntries: readonly PublicWorkEntryClient[];
  handle: string;
  builderHref: string | null;
  gitHubActivity?: PublicGitHubActivity | null;
  /** Opened from one ask's own address: that ask leads, its answer open. */
  focusAskId?: string;
}

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});
const MONTH = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "America/New_York",
});

function format(formatter: Intl.DateTimeFormat, value: Date | string | null) {
  if (value === null) {
    return "";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : formatter.format(date);
}

function sourceWord(source: PublicWorkEntryClient["source"]): string {
  switch (source) {
    case "github_commit":
    case "github_release":
    case "github_pr":
    case "github_issue":
      return "GitHub";
    case "agent":
      return "An agent";
    case "cli":
      return "The CLI";
    case "mcp":
      return "MCP";
    case "rss":
      return "RSS";
    case "webhook":
      return "A webhook";
    case "calendar":
      return "Calendar";
    case "linear":
      return "Linear";
    default:
      return "By hand";
  }
}

function hostOf(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/u, "").replace(/\/$/u, "");
}

/** The focused ask first, then open ones soonest to close, then ended ones. */
function orderAsks(asks: readonly PublicAsk[], focusAskId?: string) {
  return [...asks].sort(
    (a, b) =>
      Number(b.id === focusAskId) - Number(a.id === focusAskId) ||
      Number(b.status === "open") - Number(a.status === "open") ||
      a.expiresOn.localeCompare(b.expiresOn),
  );
}

/**
 * One project's page, for everyone, as a sheet of tables: what it asks for,
 * who took part, and the work, each with its columns named and one row per
 * thing. An ask's answer opens under its row. The owner gets the same page
 * with their controls in the same places.
 */
export function ProjectPage({
  builder,
  credits = [],
  project,
  vouches,
  workEntries,
  handle,
  builderHref,
  gitHubActivity,
  focusAskId,
}: Props) {
  const isPublic = project.privacy === "public";
  const live = project.projectUrlStatus === "live";
  // A vouch with no project belongs to the person's page, not to each project.
  const witnesses = vouches.filter(
    (vouch) => vouch.authorName && vouch.projectId === project.id,
  );
  const asks = orderAsks(project.asks ?? [], focusAskId);
  const openAsks = asks.filter((ask) => ask.status === "open").length;
  const signals = project.proofStatements ?? [];

  const links: Array<{ word: string; href: string }> = [];
  if (project.projectUrl) {
    links.push({ word: live ? "Live at" : "Site", href: project.projectUrl });
  }
  if (project.githubRepoUrl) {
    links.push({ word: "Code", href: project.githubRepoUrl });
  }
  if (
    project.evidenceBindings?.githubRepo &&
    !project.githubRepoUrl?.includes(project.evidenceBindings.githubRepo)
  ) {
    links.push({
      word: "Code",
      href: `https://github.com/${project.evidenceBindings.githubRepo}`,
    });
  }
  for (const url of sanitizeEvidenceUrls(
    project.evidenceBindings?.customUrls,
  )) {
    links.push({ word: "Source", href: url });
  }

  // One ledger, newest first: what the maker logged and what GitHub released.
  const ledger = [
    ...workEntries.map((entry) => ({
      id: entry.id,
      at: toEntryDate(entry),
      title: entry.title,
      note: entry.annotation ?? null,
      source: sourceWord(entry.source),
    })),
    ...(gitHubActivity?.releases ?? []).map((release) => ({
      id: `release:${release.repo}:${release.tag}`,
      at: new Date(release.date),
      title: `Released ${release.name || release.tag}`,
      note: null,
      source: "GitHub",
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const asksTable =
    asks.length > 0 ? (
      <section
        className={`${styles["plate"]} ${styles["wide"]}`}
        aria-labelledby="project-asks"
      >
        <div className={styles["plateHead"]}>
          <h2 className={styles["plateTitle"]} id="project-asks">
            Asks
          </h2>
          <p className={styles["plateNote"]}>
            {openAsks === 0
              ? "Nothing open right now"
              : openAsks === 1
                ? "1 open to others"
                : `${openAsks} open to others`}
          </p>
        </div>
        <table className={styles["table"]}>
          <thead>
            <tr>
              <th scope="col">Kind</th>
              <th scope="col">What</th>
              <th scope="col">For</th>
              <th scope="col">Standing</th>
              <th scope="col">
                <span className="sr-only">Answer</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {asks.map((ask) => (
              <AskRow
                key={ask.id}
                ask={ask}
                makerName={builder.name}
                focused={ask.id === focusAskId}
              />
            ))}
          </tbody>
        </table>
      </section>
    ) : null;

  const peopleTable = (
    <section className={styles["plate"]} aria-labelledby="project-people">
      <div className={styles["plateHead"]}>
        <h2 className={styles["plateTitle"]} id="project-people">
          Who took part
        </h2>
        <p className={styles["plateNote"]}>
          Credit shows once both sides confirm
        </p>
      </div>
      <table className={styles["table"]}>
        <thead>
          <tr>
            <th scope="col">Who</th>
            <th scope="col">Part</th>
            <th scope="col">Standing</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td data-cell="lead" className={styles["strong"]}>
              {builderHref ? (
                <Link href={builderHref}>{builder.name}</Link>
              ) : (
                builder.name
              )}
            </td>
            <td data-cell="line" className={styles["muted"]}>
              Makes it
            </td>
            <td className={styles["fit"]} data-cell="side">
              Owner
            </td>
          </tr>
          {credits.map((credit) => (
            <tr key={credit.id}>
              <td data-cell="lead" className={styles["strong"]}>
                {credit.party.path ? (
                  <Link href={credit.party.path}>{credit.party.name}</Link>
                ) : (
                  credit.party.name
                )}
              </td>
              <td data-cell="line" className={styles["muted"]}>
                {credit.label}
              </td>
              <td className={styles["fit"]} data-cell="side">
                <span className={styles["word"]} data-tone="good">
                  Confirmed
                </span>
                <span className={styles["muted"]}>
                  {" "}
                  {format(MONTH, credit.creditedAt)}
                </span>
              </td>
            </tr>
          ))}
          {witnesses.map((vouch) => (
            <tr key={vouch.id}>
              <td data-cell="lead">
                <div className={styles["strong"]}>{vouch.authorName}</div>
                {vouch.authorRole ? (
                  <p className={styles["sub"]}>{vouch.authorRole}</p>
                ) : null}
              </td>
              <td data-cell="line">
                <span className={styles["muted"]}>
                  Saw it happen
                  {vouch.relationship
                    ? `, as ${vouch.relationship.toLowerCase()}`
                    : ""}
                </span>
                {vouch.text ? (
                  <p className={styles["sub"]}>&ldquo;{vouch.text}&rdquo;</p>
                ) : null}
              </td>
              <td className={styles["fit"]} data-cell="side">
                <span className={styles["word"]} data-tone="quiet">
                  Not confirmed
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  const workTable = (
    <section className={styles["plate"]} aria-labelledby="project-work">
      <div className={styles["plateHead"]}>
        <h2 className={styles["plateTitle"]} id="project-work">
          The work
        </h2>
        {ledger.length > 0 ? (
          <p className={styles["plateNote"]}>
            {ledger.length === 1 ? "1 entry" : `${ledger.length} entries`}
          </p>
        ) : null}
      </div>
      {ledger.length > 0 || signals.length > 0 ? (
        <table className={styles["table"]}>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">What happened</th>
              <th scope="col">From</th>
            </tr>
          </thead>
          <tbody>
            {signals.map((statement) => (
              <tr key={statement}>
                <td className={styles["num"]} data-cell="side">
                  Ongoing
                </td>
                <td data-cell="lead">{statement}</td>
                <td
                  className={`${styles["fit"]} ${styles["muted"]}`}
                  data-cell="line"
                >
                  In {builder.name.split(/\s+/u)[0]}’s words
                </td>
              </tr>
            ))}
            {ledger.map((entry) => (
              <tr key={entry.id}>
                <td className={styles["num"]} data-cell="side">
                  {format(DAY, entry.at)}
                </td>
                <td data-cell="lead">
                  {entry.title}
                  {entry.note ? (
                    <p className={styles["sub"]}>{entry.note}</p>
                  ) : null}
                </td>
                <td
                  className={`${styles["fit"]} ${styles["muted"]}`}
                  data-cell="line"
                >
                  {entry.source}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className={styles["quiet"]}>
          {builder.name} hasn’t logged work on this yet. What they log, by hand,
          from GitHub or from an agent, shows here with where it came from.
        </p>
      )}
    </section>
  );

  return (
    <div className={styles["page"]}>
      <header
        className={styles["head"]}
        style={{ viewTransitionName: `vt-project-${project.id}` }}
      >
        {builderHref ? (
          <Link href={builderHref} className={styles["maker"]}>
            {builder.name}
          </Link>
        ) : (
          <span className={styles["maker"]}>{builder.name}</span>
        )}
        <Display as="h1" size="md" className={styles["title"]}>
          {project.title}
        </Display>
        {project.description ? (
          <p className={styles["description"]}>{project.description}</p>
        ) : null}
        <ul className={styles["facts"]}>
          {live ? (
            <li className={styles["fact"]}>
              <span className={styles["factWord"]} data-tone="live">
                Live
              </span>
            </li>
          ) : null}
          <li className={styles["fact"]}>
            <span className={styles["factWord"]}>
              {isPublic ? "Public" : "Shared by link"}
            </span>
          </li>
          {ledger[0] ? (
            <li className={styles["fact"]}>
              <span>Last logged</span>
              <span className={styles["factWord"]}>
                {format(DAY, ledger[0].at)}
              </span>
            </li>
          ) : null}
          {links.map((link, index) => (
            <li key={`${link.href}-${index}`} className={styles["fact"]}>
              <span>{link.word}</span>
              <a
                className={styles["factLink"]}
                href={
                  link.href.startsWith("http")
                    ? link.href
                    : `https://${link.href}`
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                {hostOf(link.href)}
              </a>
            </li>
          ))}
        </ul>
      </header>

      <div className={styles["sheet"]}>
        <OwnerOr
          handle={handle}
          part="asks"
          projectId={project.id}
          isPublic={isPublic}
          className={styles["wide"]}
        >
          {asksTable}
        </OwnerOr>
        <OwnerOr
          handle={handle}
          part="people"
          projectId={project.id}
          isPublic={isPublic}
        >
          {peopleTable}
        </OwnerOr>
        {workTable}
      </div>

      <footer className={styles["foot"]}>
        <Link href={builderHref ?? `/b/${handle}`}>
          Everything {builder.name} makes
        </Link>
        <Link href="/">Buffalo Projects</Link>
      </footer>
    </div>
  );
}
