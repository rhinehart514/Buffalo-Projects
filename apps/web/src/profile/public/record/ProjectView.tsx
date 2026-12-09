"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { OwnerControls } from "./BuilderView";
import { CompanyFacts } from "./CompanyFacts";
import {
  projectShareLink,
  relinkSource,
  setProjectShareLink,
  unlinkSource,
} from "./ownerActions";
import { deleteProjectLater, ownerToken, publishLines } from "./ownerClient";
import { JoinFromLink, ProjectPeople } from "./People";
import styles from "./Record.module.css";
import { factLabel, NEXT_STEP, sourceWord, STAGE } from "./words";

import { Link } from "@/components/common/Link";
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
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { StatusWord } from "@/components/ui/StatusWord";
import { Switch } from "@/components/ui/Switch";
import { Thumb } from "@/components/ui/Thumb";
import { getIdToken } from "@/lib/http/getIdToken";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import type {
  ProjectPage,
  PublicLine,
  PublicSource,
} from "@/projectRecord/publicRead";
import { formatBuffaloDate } from "@/time/buffaloDate";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

function day(iso: string): string {
  return formatBuffaloDate(iso, { month: "short", year: undefined });
}

/** How long a shared project must be on screen before it counts as opened. */
const SEEN_AFTER_MS = 3000;

/**
 * One project: what its sources said, newest first, each line with where it
 * came from and when it was checked. The owner reads the same page with a
 * show or hide on every line, the sources to unlink, and the project to
 * delete, each with an Undo.
 */
export function ProjectView({
  page,
  owner = null,
  viaLink = false,
  link = null,
}: {
  page: ProjectPage;
  owner?: OwnerControls | null;
  /** Opened from a link its owner sent: the builder's page isn't reachable. */
  viaLink?: boolean;
  /** The link it was opened from, so someone who works on it can ask to join. */
  link?: string | null;
}) {
  const router = useRouter();
  const { builder } = page;
  const [project, setProject] = useState(page.project);
  useEffect(() => setProject(page.project), [page.project]);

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

  const lines = owner
    ? project.lines
    : project.lines.filter((line) => line.published);

  function setLine(id: string, published: boolean) {
    setProject((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.id === id ? { ...line, published } : line,
      ),
    }));
  }

  async function show(line: PublicLine, published: boolean) {
    setLine(line.id, published);
    try {
      await publishLines(project.id, [line.id], published);
    } catch (error) {
      setLine(line.id, !published);
      failed(error instanceof Error ? error.message : "Couldn’t change that.");
    }
  }

  async function unlink(source: PublicSource) {
    const token = await ownerToken();
    const result = await unlinkSource(token, project.id, source).catch(() => ({
      ok: false as const,
      error: "Couldn’t unlink it.",
    }));
    if (!result.ok) {
      failed(result.error);
      return;
    }
    setProject((current) => ({
      ...current,
      sources: current.sources.filter((s) => s !== source),
    }));
    say({
      look: "toast",
      tone: "done",
      text: `${source.label} unlinked`,
      undo: () =>
        void ownerToken()
          .then((again) => relinkSource(again, project.id, result.value))
          .then((back) => {
            if (!back.ok) {
              failed(back.error);
              return;
            }
            return owner?.reload();
          }),
    });
  }

  function remove() {
    const later = deleteProjectLater(project.id);
    say({
      look: "toast",
      tone: "done",
      text: `${project.name} deleted`,
      detail: "Its sources can be added again.",
      undo: () => {
        later.undo();
        router.push(project.path);
      },
    });
    later.done.catch(() => failed(`Couldn’t delete ${project.name}.`));
    router.push(builder.path);
  }

  const stage = STAGE[project.stage];
  const next = NEXT_STEP[project.stage];
  // Sharing is the next step at Live: the link is made there, not twice.
  const shareIsNext = next.act === "share";

  return (
    <DetailPage
      trail={
        viaLink
          ? [{ label: builder.name }, { label: project.name }]
          : owner
            ? [
                { label: "Your projects", href: builder.path },
                { label: project.name },
              ]
            : [
                { label: "Builders", href: "/builders" },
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
                  <span className={styles["source"]}>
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
                    {owner ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-label={`Unlink ${source.label}`}
                        onClick={() => void unlink(source)}
                      >
                        Unlink
                      </Button>
                    ) : null}
                  </span>
                </DetailProperty>
              ))}
            </DetailProperties>
          ) : null}
          {owner ? (
            <DetailProperties title="People">
              <ProjectPeople projectId={project.id} />
            </DetailProperties>
          ) : null}
          {owner ? (
            <DetailProperties title="Company facts">
              <CompanyFacts projectId={project.id} />
            </DetailProperties>
          ) : null}
          {link ? (
            <DetailProperties title="Work on this">
              <JoinFromLink link={link} />
            </DetailProperties>
          ) : null}
          {owner && !shareIsNext ? (
            <DetailProperties title="Share">
              <ShareLink projectId={project.id} name={project.name} />
            </DetailProperties>
          ) : null}
          {owner ? (
            <div>
              <Button variant="destructive" size="sm" onClick={remove}>
                Delete project
              </Button>
            </div>
          ) : null}
        </>
      }
    >
      <DetailHead title={project.name} lede={project.description || null}>
        <span className={styles["face"]}>
          <Thumb name={project.name} picture={project.picture} size="tile" />
        </span>
      </DetailHead>
      {owner ? (
        <DetailSection id="next" title="Next">
          <div className={styles["nextStep"]}>
            <p>{next.line}</p>
            {next.act === "share" && shareIsNext ? (
              <ShareLink projectId={project.id} name={project.name} />
            ) : next.act === "add-source" ? (
              <Link href={builder.path} className={styles["link"]}>
                Your projects
              </Link>
            ) : next.act === "agent" ? (
              <Link href={`${builder.path}#agent`} className={styles["link"]}>
                Connect your agent
              </Link>
            ) : null}
          </div>
        </DetailSection>
      ) : null}
      <DetailSection id="lines" title="What happened" count={lines.length}>
        {lines.length === 0 ? (
          <Empty
            size="sm"
            title={
              owner
                ? "Nothing read yet. The nightly check fills this in."
                : "Nothing shown yet."
            }
          />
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
                    {owner && line.publishable ? (
                      <Switch
                        checked={line.published}
                        label={`Show “${line.title}” to visitors`}
                        onChange={(next) => void show(line, next)}
                      />
                    ) : null}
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

/**
 * While pages aren't public, a project leaves only by a link its owner sends.
 * Turning it off takes the project back at once.
 */
function ShareLink({ projectId, name }: { projectId: string; name: string }) {
  const [link, setLink] = useState<string | null | undefined>(undefined);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => projectShareLink(token, projectId))
      .then((result) => {
        if (live) {
          setLink(result.ok ? result.value.link : null);
        }
      })
      .catch(() => {
        if (live) {
          setLink(null);
        }
      });
    return () => {
      live = false;
    };
  }, [projectId]);

  async function change(on: boolean) {
    setWorking(true);
    const result = await setProjectShareLink(
      await ownerToken(),
      projectId,
      on,
    ).catch(() => ({ ok: false as const, error: "Couldn’t change the link." }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    setLink(result.value.link);
    say({
      look: "toast",
      tone: "done",
      text: on
        ? "Link on. Anyone you send it to can read it."
        : `${name} is back to only you`,
      irreversible: true,
    });
  }

  const url = link ? `${window.location.origin}/s/${link}` : null;
  return (
    <div className={styles["badge"]}>
      <p className={styles["quiet"]}>
        Pages aren’t public right now. Share a project by its link.
      </p>
      {url ? (
        <>
          <code className={styles["code"]}>{url}</code>
          <span className={styles["ownerCell"]}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                void navigator.clipboard.writeText(url).then(
                  () =>
                    say({
                      look: "toast",
                      text: "Link copied",
                      irreversible: true,
                    }),
                  () => failed("Select it and copy instead"),
                )
              }
            >
              Copy link
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={working}
              onClick={() => void change(false)}
            >
              Turn off
            </Button>
          </span>
        </>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          disabled={working || link === undefined}
          onClick={() => void change(true)}
        >
          Make a link
        </Button>
      )}
    </div>
  );
}
