"use client";

import { useEffect } from "react";

import { JoinFromLink } from "./People";
import styles from "./Record.module.css";
import { factLabel, sourceWord, STAGE } from "./words";

import { Audience } from "@/components/patterns/Audience";
import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/patterns/Detail";
import { StatusWord } from "@/components/ui/StatusWord";
import { Thumb } from "@/components/ui/Thumb";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import type { ProjectPage } from "@/projectRecord/publicRead";
import { authorizedRequest } from "@/services/http/clientRequest";
import { getIdToken } from "@/services/http/getIdToken";
import { formatBuffaloDate } from "@/time/buffaloDate";

function day(iso: string): string {
  return formatBuffaloDate(iso, { month: "short", year: undefined });
}

/** The owner's words under the name, unless they only repeat it. */
function ledeOf(project: SharedProject): string | null {
  const words = project.description.trim();
  const same = (text: string) => text.toLowerCase().replace(/[.\s]+$/u, "");
  return words && same(words) !== same(project.name) ? words : null;
}

/**
 * With no line shown, say what its Stage rests on instead of a zero: an
 * idea no source has checked, one whose owner hasn't confirmed its source,
 * or when and where it was last checked.
 */
export function nothingShownLine(project: SharedProject): string {
  const source = project.sources[0];
  if (project.unconfirmed && !project.lastSourcedAt) {
    return "Its owner hasn’t confirmed that its source is theirs yet, so nothing read from it shows here.";
  }
  if (!source || !project.lastSourcedAt) {
    return "An idea, not yet checked against a source. Stage moves only when a repo, site or payment says so.";
  }
  return `Checked ${day(project.lastSourcedAt)} from ${source.label}.`;
}

/** How long a shared project must be on screen before it counts as opened. */
const SEEN_AFTER_MS = 3000;

function useSharedOpen(link: string | null) {
  useEffect(() => {
    if (!link) {
      return;
    }
    // Counted only once the page has been on screen for a moment: a scanner
    // that fetches the address and leaves is not a person reading it. A link
    // opened in a background tab starts counting when it's brought forward.
    let timer: number | null = null;
    let sent = false;
    const send = async () => {
      sent = true;
      document.removeEventListener("visibilitychange", watch);
      // A signed-in reader says who they are, so the project's own people
      // opening their link aren't counted as someone else.
      const token = await getIdToken().catch(() => null);
      await fetch(`/api/share-links/${encodeURIComponent(link)}/open`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => undefined);
    };
    function watch() {
      if (sent) {
        return;
      }
      if (document.visibilityState === "visible") {
        timer ??= window.setTimeout(() => void send(), SEEN_AFTER_MS);
      } else if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    }
    watch();
    document.addEventListener("visibilitychange", watch);
    return () => {
      document.removeEventListener("visibilitychange", watch);
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [link]);
}

/**
 * What a project link carries to the browser: the project's own evidence.
 * Never who owns it, their handle or their name (a first account's name is
 * read from its email), and never the address of anyone's own page.
 */
export interface SharedProject {
  readonly name: string;
  readonly description: string;
  readonly stage: ProjectPage["project"]["stage"];
  readonly picture: string | null;
  readonly lastSourcedAt: string | null;
  readonly sources: ProjectPage["project"]["sources"];
  readonly facts: ProjectPage["project"]["facts"];
  readonly lines: ProjectPage["project"]["lines"];
  /** A source on it is left out until its owner confirms it is theirs. */
  readonly unconfirmed: boolean;
}

/**
 * One project as someone its owner sent it to reads it: what its sources
 * said, newest first, each line with where it came from and when it was
 * checked. Only published lines. The owner's own projects open as
 * ProjectRoom.
 */
export function ProjectView({
  project,
  link,
}: {
  project: SharedProject;
  /** The link it was opened from, so someone who works on it can ask to join. */
  link: string;
}) {
  useSharedOpen(link);

  const lines = project.lines.filter((line) => line.published);
  const stage = STAGE[project.stage];
  return (
    <DetailPage
      trail={[{ label: "Sent to you" }, { label: project.name }]}
      side={
        <>
          <DetailProperties>
            <DetailProperty label="Who sees this">
              <Audience kind="link" />
            </DetailProperty>
            <DetailProperty label="Stage">
              {project.unconfirmed && !project.lastSourcedAt ? (
                "Not confirmed yet"
              ) : (
                <StatusWord status={stage.tone}>{stage.word}</StatusWord>
              )}
            </DetailProperty>
            {project.lastSourcedAt ? (
              <DetailProperty label="Last change">
                {checkedAgo(project.lastSourcedAt)}
              </DetailProperty>
            ) : null}
          </DetailProperties>
          {project.facts.length > 0 ? (
            <DetailProperties title="Facts">
              {project.facts.map((fact) => (
                <DetailProperty key={fact.id} label={factLabel(fact.name)}>
                  <span className={styles["fact"]}>
                    {fact.value}
                    {fact.unit ? ` ${fact.unit}` : ""}
                    <span className={styles["meta"]}>
                      {sourceWord(fact.source)} · {checkedAgo(fact.checkedAt)}
                    </span>
                  </span>
                </DetailProperty>
              ))}
            </DetailProperties>
          ) : null}
          {project.sources.length > 0 ? (
            <DetailProperties title="Sources">
              {project.sources.map((source) => (
                <DetailProperty
                  key={`${source.kind}:${source.label}`}
                  label={sourceWord({ kind: source.kind, label: "" })}
                >
                  {source.url ? (
                    <a
                      href={source.url}
                      rel="nofollow noopener noreferrer"
                      target="_blank"
                      className={styles["link"]}
                    >
                      {source.label}
                    </a>
                  ) : (
                    source.label
                  )}
                </DetailProperty>
              ))}
            </DetailProperties>
          ) : null}
          <DetailProperties title="Work on this">
            <JoinFromLink link={link} />
          </DetailProperties>
        </>
      }
    >
      <DetailHead title={project.name} lede={ledeOf(project)}>
        {project.picture ? (
          <span className={styles["face"]}>
            <Thumb
              name={project.name}
              picture={project.picture}
              readPicture={authorizedRequest}
              size="tile"
            />
          </span>
        ) : null}
      </DetailHead>
      <DetailSection
        id="lines"
        title="What happened"
        count={lines.length || undefined}
      >
        {lines.length === 0 ? (
          <p className={styles["quiet"]}>{nothingShownLine(project)}</p>
        ) : (
          <DetailRows>
            {lines.map((line) => (
              <DetailRow
                key={line.id}
                state={line.sourced ? "done" : "plain"}
                title={line.title}
                href={line.url ?? undefined}
                meta={
                  <span className={styles["lineMeta"]}>
                    <span>
                      {sourceWord(line.source)} · {day(line.at)} ·{" "}
                      {checkedAgo(line.checkedAt)}
                    </span>
                  </span>
                }
              />
            ))}
          </DetailRows>
        )}
      </DetailSection>
    </DetailPage>
  );
}
