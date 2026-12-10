"use client";

import { useEffect } from "react";

import { JoinFromLink } from "./People";
import styles from "./Record.module.css";
import { factLabel, sourceWord, STAGE } from "./words";

import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import { StatusWord } from "@/components/ui/StatusWord";
import { Thumb } from "@/components/ui/Thumb";
import { getIdToken } from "@/lib/http/getIdToken";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import type { ProjectPage } from "@/projectRecord/publicRead";
import { formatBuffaloDate } from "@/time/buffaloDate";

function day(iso: string): string {
  return formatBuffaloDate(iso, { month: "short", year: undefined });
}

/** How long a shared project must be on screen before it counts as opened. */
const SEEN_AFTER_MS = 3000;

/**
 * One project as a visitor reads it: what its sources said, newest first,
 * each line with where it came from and when it was checked. Only published
 * lines. Visitors arrive only by an owner's share link; the owner's own
 * projects open as ProjectRoom.
 */
export function ProjectView({
  page,
  viaLink = false,
  link = null,
}: {
  page: ProjectPage;
  /** Opened from a link its owner sent: the builder's page isn't reachable. */
  viaLink?: boolean;
  /** The link it was opened from, so someone who works on it can ask to join. */
  link?: string | null;
}) {
  const { builder, project } = page;

  useEffect(() => {
    if (!viaLink || !link) {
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
  }, [viaLink, link]);

  const lines = project.lines.filter((line) => line.published);
  const stage = STAGE[project.stage];
  return (
    <DetailPage
      trail={
        viaLink
          ? [{ label: builder.name }, { label: project.name }]
          : [
              { label: "Projects", href: "/projects" },
              { label: builder.name, href: builder.path },
              { label: project.name },
            ]
      }
      side={
        <>
          <DetailProperties>
            <DetailProperty label="Stage">
              <StatusWord status={stage.tone}>{stage.word}</StatusWord>
            </DetailProperty>
            <DetailProperty label="Last change">
              {checkedAgo(project.lastSourcedAt)}
            </DetailProperty>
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
          {link ? (
            <DetailProperties title="Work on this">
              <JoinFromLink link={link} />
            </DetailProperties>
          ) : null}
        </>
      }
    >
      <DetailHead title={project.name} lede={project.description || null}>
        <span className={styles["face"]}>
          <Thumb name={project.name} picture={project.picture} size="tile" />
        </span>
      </DetailHead>
      <DetailSection id="lines" title="What happened" count={lines.length}>
        {lines.length === 0 ? (
          <Empty size="sm" title="Nothing shown yet." />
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
