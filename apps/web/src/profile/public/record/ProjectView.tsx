"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { OwnerControls } from "./BuilderView";
import { relinkSource, setProjectPublic, unlinkSource } from "./ownerActions";
import { deleteProjectLater, ownerToken, publishLines } from "./ownerClient";
import styles from "./Record.module.css";
import { badgeMarkdown, sourceWord, STAGE } from "./words";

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
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import type {
  ProjectPage,
  PublicLine,
  PublicSource,
} from "@/projectRecord/publicRead";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

function day(iso: string): string {
  return formatBuffaloDate(iso, { month: "short", year: undefined });
}

/**
 * One project: what its sources said, newest first, each line with where it
 * came from and when it was checked. The owner reads the same page with a
 * show or hide on every line, the sources to unlink, and the project to
 * delete, each with an Undo.
 */
export function ProjectView({
  page,
  owner = null,
}: {
  page: ProjectPage;
  owner?: OwnerControls | null;
}) {
  const router = useRouter();
  const { builder } = page;
  const [project, setProject] = useState(page.project);
  useEffect(() => setProject(page.project), [page.project]);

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

  async function flip(makePublic: boolean) {
    const before = project.visibility;
    setProject((current) => ({
      ...current,
      visibility: makePublic ? "public" : "private",
    }));
    const result = await setProjectPublic(
      await ownerToken(),
      project.id,
      makePublic,
    ).catch(() => ({ ok: false as const, error: "Couldn’t change that." }));
    if (!result.ok) {
      setProject((current) => ({ ...current, visibility: before }));
      failed(result.error);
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

  const badge = badgeMarkdown(SITE_URL, project.path);
  const stage = STAGE[project.stage];

  return (
    <DetailPage
      trail={[
        { label: "Builders", href: "/builders" },
        { label: builder.name, href: builder.path },
        { label: project.name },
      ]}
      side={
        <>
          <DetailProperties>
            <DetailProperty label="Stage">
              <StatusWord status={stage.tone}>{stage.word}</StatusWord>
            </DetailProperty>
            <DetailProperty label="Last change">
              {checkedAgo(project.lastSourcedAt)}
            </DetailProperty>
            {owner ? (
              <DetailProperty label="Public">
                <Switch
                  checked={project.visibility === "public"}
                  label={`Show ${project.name} to everyone`}
                  onChange={(next) => void flip(next)}
                />
              </DetailProperty>
            ) : null}
          </DetailProperties>
          {project.facts.length > 0 ? (
            <DetailProperties title="Facts">
              {project.facts.map((fact) => (
                <DetailProperty key={fact.id} label={fact.name}>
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
          {owner && project.visibility === "public" ? (
            <DetailProperties title="README badge">
              <BadgeCopy markdown={badge} path={project.path} />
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

function BadgeCopy({ markdown, path }: { markdown: string; path: string }) {
  return (
    <div className={styles["badge"]}>
      <img
        src={`${path}/badge.svg`}
        alt="Stage badge"
        className={styles["badgeImage"]}
      />
      <code className={styles["code"]}>{markdown}</code>
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          void navigator.clipboard.writeText(markdown).then(
            () =>
              say({ look: "toast", text: "Badge copied", irreversible: true }),
            () => failed("Select it and copy instead"),
          )
        }
      >
        Copy for your README
      </Button>
    </div>
  );
}
