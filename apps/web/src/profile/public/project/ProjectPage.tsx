import type { ReactNode } from "react";

import { AskRow } from "./components/AskRow";
import { EditProjectLink } from "./components/EditProjectLink";
import { toEntryDate } from "./components/workEntryHelpers";
import styles from "./ProjectPage.module.css";

import {
  DetailEvent,
  DetailFeed,
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { PartyName } from "@/profile/public/components/PartyName";
import { siteMark } from "@/profile/public/record/recordView";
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
  /** Opened from one ask's own address: that ask leads, open. */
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

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  const letters =
    parts.length > 1
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`
      : (parts[0]?.slice(0, 2) ?? "");
  return letters.toUpperCase() || "?";
}

/** Where a logged entry came from, and the mark its line carries. */
function sourceOf(
  source: PublicWorkEntryClient["source"],
  maker: string,
): { word: string; mark: string } {
  switch (source) {
    case "github_commit":
    case "github_release":
    case "github_pr":
    case "github_issue":
      return { word: "from GitHub", mark: "GH" };
    case "agent":
      return { word: "by an agent", mark: "AI" };
    case "cli":
      return { word: "from the CLI", mark: "CL" };
    case "mcp":
      return { word: "over MCP", mark: "AI" };
    case "rss":
      return { word: "from RSS", mark: "RS" };
    case "webhook":
      return { word: "from a webhook", mark: "WH" };
    case "calendar":
      return { word: "from a calendar", mark: "CA" };
    case "linear":
      return { word: "from Linear", mark: "LI" };
    default:
      return { word: "by hand", mark: initialsOf(maker) };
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

interface Happening {
  id: string;
  at: Date | null;
  mark: string;
  line: ReactNode;
  note?: string | null;
  quote?: string | null;
}

/**
 * One project's page, for everyone, read as a detail view: what it is, its
 * Stage and its own address first, then what it asks for and everything that
 * has happened under it; who can see it and who took part down the side. An
 * ask opens in place. Nothing here edits: the owner gets the same page with
 * one way to where the project is edited.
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
  const firstName = builder.name.split(/\s+/u)[0] ?? builder.name;
  const makerHref = builderHref ?? `/b/${handle}`;
  // A vouch with no project belongs to the person's page, not to each project.
  const witnesses = vouches.filter(
    (vouch) => vouch.authorName && vouch.projectId === project.id,
  );
  const asks = orderAsks(project.asks ?? [], focusAskId);
  const openAsks = asks.filter((ask) => ask.status === "open").length;
  const signals = project.proofStatements ?? [];

  const links: Array<{ label: string; href: string }> = [];
  if (project.projectUrl) {
    links.push({ label: "Site", href: project.projectUrl });
  }
  if (project.githubRepoUrl) {
    links.push({ label: "Code", href: project.githubRepoUrl });
  }
  if (
    project.evidenceBindings?.githubRepo &&
    !project.githubRepoUrl?.includes(project.evidenceBindings.githubRepo)
  ) {
    links.push({
      label: "Code",
      href: `https://github.com/${project.evidenceBindings.githubRepo}`,
    });
  }
  for (const url of sanitizeEvidenceUrls(
    project.evidenceBindings?.customUrls,
  )) {
    links.push({ label: "Source", href: url });
  }

  // Everything that has happened, newest first: logged work, releases,
  // credit both sides confirmed, and what witnesses said.
  const happenings: Happening[] = [
    ...workEntries.map((entry) => {
      const source = sourceOf(entry.source, builder.name);
      return {
        id: entry.id,
        at: toEntryDate(entry),
        mark: source.mark,
        line: (
          <>
            <strong>{entry.title}</strong>, logged {source.word}
          </>
        ),
        note: entry.annotation ?? null,
      };
    }),
    ...(gitHubActivity?.releases ?? []).map((release) => ({
      id: `release:${release.repo}:${release.tag}`,
      at: new Date(release.date),
      mark: "GH",
      line: (
        <>
          <strong>Released {release.name || release.tag}</strong>, from GitHub
        </>
      ),
    })),
    ...credits.map((credit) => ({
      id: `credit:${credit.id}`,
      at: new Date(credit.creditedAt),
      mark: initialsOf(credit.party.name),
      line: (
        <>
          <strong>{credit.party.name}</strong> credited as{" "}
          {credit.label.toLowerCase()}, confirmed by both
        </>
      ),
    })),
    ...witnesses.map((vouch) => ({
      id: `vouch:${vouch.id}`,
      at: vouch.completedAt ? new Date(vouch.completedAt) : null,
      mark: initialsOf(vouch.authorName ?? ""),
      line: (
        <>
          <strong>{vouch.authorName}</strong>
          {vouch.authorRole ? `, ${vouch.authorRole},` : ""} saw it happen (not
          confirmed)
        </>
      ),
      quote: vouch.text,
    })),
  ].sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  let lastLogged: Date | undefined;
  for (const entry of workEntries) {
    const at = toEntryDate(entry);
    if (!lastLogged || at.getTime() > lastLogged.getTime()) {
      lastLogged = at;
    }
  }

  // What the project is, said first: its Stage and its own addresses, on
  // one line under the name, so a Live project reads as Live at a glance.
  const stage = project.stageWords ?? (live ? "Live" : null);
  const own = links.filter((link) => link.label !== "Source");
  const sources = links.filter((link) => link.label === "Source");
  const outside = (href: string) =>
    href.startsWith("http") ? href : `https://${href}`;
  const facts =
    stage || own.length > 0 ? (
      <p className={styles["facts"]}>
        {stage ? (
          <DetailWord
            tone={/^(Live|Used|Paid)/u.test(stage) ? "live" : undefined}
          >
            {stage}
          </DetailWord>
        ) : null}
        {own.map((link, index) => (
          <a
            key={`${link.href}-${index}`}
            href={outside(link.href)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${link.label}: ${hostOf(link.href)}`}
          >
            {hostOf(link.href)}
            <Icon name="out" size={12} />
          </a>
        ))}
      </p>
    ) : null;

  const side = (
    <>
      <DetailProperties>
        <DetailProperty label="Seen by">
          {isPublic ? "Anyone" : "Anyone with the link"}
        </DetailProperty>
        {sources.map((link, index) => (
          <DetailProperty key={`${link.href}-${index}`} label={link.label}>
            <a
              href={outside(link.href)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {hostOf(link.href)}
            </a>
          </DetailProperty>
        ))}
        {lastLogged ? (
          <DetailProperty label="Last logged">
            {format(DAY, lastLogged)}
          </DetailProperty>
        ) : null}
        <DetailProperty label="Asks">
          {openAsks > 0 ? (
            <DetailWord tone="live">{openAsks} open</DetailWord>
          ) : (
            <DetailWord tone="quiet">None open</DetailWord>
          )}
        </DetailProperty>
      </DetailProperties>
      <DetailProperties title="Who took part">
        <DetailProperty label="Makes it">
          <PartyName
            kind="builder"
            name={builder.name}
            path={makerHref}
            photo={builder.avatarUrl}
          />
        </DetailProperty>
        {credits.map((credit) => (
          <DetailProperty key={credit.id} label={credit.label}>
            <PartyName
              kind={credit.party.kind}
              name={credit.party.name}
              path={credit.party.path}
            />{" "}
            <DetailWord tone="good">
              Confirmed {format(MONTH, credit.creditedAt)}
            </DetailWord>
          </DetailProperty>
        ))}
        {witnesses.map((vouch) => (
          <DetailProperty key={vouch.id} label="Saw it">
            <PartyName kind="builder" name={vouch.authorName ?? ""} />
            <DetailWord tone="quiet">Not confirmed</DetailWord>
          </DetailProperty>
        ))}
      </DetailProperties>
      {credits.length === 0 ? (
        <p className={styles["sideNote"]}>
          Someone who helps shows here once {firstName} and they both confirm
          it.
        </p>
      ) : null}
    </>
  );

  return (
    <DetailPage
      trail={[
        { label: builder.name, href: makerHref },
        { label: project.title },
      ]}
      actions={<EditProjectLink handle={handle} projectId={project.id} />}
      side={side}
    >
      <div className={styles["head"]}>
        <Thumb
          name={project.title}
          picture={project.coverImageUrl}
          mark={siteMark(
            project.projectUrl ? outside(project.projectUrl) : null,
          )}
          size="tile"
        />
        <div className={styles["headText"]}>
          <DetailHead title={project.title} lede={project.description || null}>
            {facts}
            {signals.length > 0 ? (
              <ul className={styles["signals"]}>
                {signals.map((statement) => (
                  <li key={statement}>{statement}</li>
                ))}
              </ul>
            ) : null}
          </DetailHead>
        </div>
      </div>

      {asks.length > 0 ? (
        <DetailSection
          id="project-asks"
          title="Asks"
          count={asks.length}
          aside={openAsks > 0 ? `${openAsks} open to others` : "None open"}
        >
          <DetailRows>
            {asks.map((ask) => (
              <AskRow
                key={ask.id}
                ask={ask}
                makerName={builder.name}
                makerPhoto={builder.avatarUrl ?? null}
                focused={ask.id === focusAskId}
              />
            ))}
          </DetailRows>
        </DetailSection>
      ) : null}

      {happenings.length > 0 ? (
        <DetailSection
          id="project-activity"
          title="Activity"
          count={happenings.length}
        >
          <DetailFeed>
            {happenings.map((happening) => (
              <DetailEvent
                key={happening.id}
                mark={happening.mark}
                line={happening.line}
                when={happening.at ? format(DAY, happening.at) : undefined}
                note={happening.note}
                quote={happening.quote}
              />
            ))}
          </DetailFeed>
        </DetailSection>
      ) : (
        <p className={styles["empty"]}>
          Nothing logged yet. What {firstName} logs shows here.
        </p>
      )}
    </DetailPage>
  );
}
