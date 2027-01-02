"use client";

import { RECORD_LIMITS } from "@buffalo/schema";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { Clash } from "./Clash";
import { readWhatItShows, setProjectWords } from "./ownerActions";
import { ownerToken } from "./ownerClient";
import styles from "./Share.module.css";
import { ledeOf, nothingShownLine, type SharedProject } from "./sharedProject";
import { factLabel, saidBy, STAGE } from "./words";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { Thumb } from "@/components/ui/Thumb";
import { authorizedRequest } from "@/services/http/clientRequest";

/*
 * What a project's link shows, read the way the link's own page reads it, so
 * its owner sees what a reader gets before sending it. The words under the
 * name are changed or taken off here: nowhere else shows them.
 */

const NEVER = "Never your name, email, company facts or funding.";

type Read =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly error: string }
  | {
      readonly status: "ready";
      readonly value: SharedProject;
      /** The last read failed, so this is what it showed before. */
      readonly stale?: string;
    };

/** The reader's view, read again whenever `of` says the project moved. */
export function useWhatItShows(projectId: string, of: string) {
  const [read, setRead] = useState<Read>({ status: "loading" });
  const asked = useRef(0);
  const again = useCallback(async () => {
    const turn = (asked.current += 1);
    const result = await ownerToken()
      .then((token) => readWhatItShows(token, projectId))
      .catch(() => ({
        ok: false as const,
        error: "Couldn’t read what the link shows.",
      }));
    // A newer read answers instead.
    if (turn === asked.current) {
      setRead((before) =>
        result.ok
          ? { status: "ready", value: result.value }
          : // What is being typed sits in what was read: it stays.
            before.status === "ready"
            ? { ...before, stale: result.error }
            : { status: "failed", error: result.error },
      );
    }
  }, [projectId]);
  useEffect(() => {
    void again();
    return () => {
      asked.current += 1;
    };
  }, [again, of]);
  return { read, again };
}

export function WhatTheySee({
  projectId,
  on,
  shows: { read, again },
  onChanged,
}: {
  projectId: string;
  /** The link is on now. */
  on: boolean;
  shows: ReturnType<typeof useWhatItShows>;
  /** The words changed: the rest of the page reads the project again. */
  onChanged: () => void;
}) {
  const error =
    read.status === "failed"
      ? read.error
      : read.status === "ready"
        ? read.stale
        : undefined;
  return (
    <section className={styles["shows"]} aria-label="What the link shows">
      <p className={styles["note"]}>
        {on
          ? "Anyone with the link sees this:"
          : "Anyone you send the link to will see this:"}
      </p>
      {read.status === "loading" ? (
        <Skeleton variant="block" className={styles["showsLoading"]} />
      ) : read.status === "ready" ? (
        <Shown
          project={read.value}
          words={
            <Words
              projectId={projectId}
              project={read.value}
              onChanged={() => {
                void again();
                onChanged();
              }}
            />
          }
        />
      ) : null}
      {error ? (
        <p className={styles["state"]} role="status">
          {error}{" "}
          <Button variant="link" size="xs" onClick={() => void again()}>
            Try again
          </Button>
        </p>
      ) : null}
      <p className={styles["note"]}>{NEVER}</p>
    </section>
  );
}

function Shown({
  project,
  words,
}: {
  project: SharedProject;
  words: ReactNode;
}) {
  const stage =
    project.unconfirmed && !project.lastSourcedAt
      ? "Not confirmed yet"
      : STAGE[project.stage].word;
  return (
    <div className={styles["shown"]}>
      <div className={styles["shownHead"]}>
        {project.picture ? (
          <Thumb
            name={project.name}
            picture={project.picture}
            readPicture={authorizedRequest}
            size="row"
          />
        ) : null}
        <p className={styles["shownName"]}>{project.name}</p>
      </div>
      {words}
      <dl className={styles["shownFacts"]}>
        <div>
          <dt>Stage</dt>
          <dd>{stage}</dd>
        </div>
        {project.sources.length ? (
          <div>
            <dt>Sources</dt>
            <dd className={styles["shownSources"]}>
              {project.sources.map((source) => (
                <span key={`${source.kind}:${source.label}`}>
                  {source.label}
                  <Address url={source.url} said={source.label} />
                </span>
              ))}
            </dd>
          </div>
        ) : null}
        {project.facts.map((fact) => (
          <div key={fact.id}>
            <dt>{factLabel(fact.name)}</dt>
            <dd>
              {fact.value}
              {fact.unit ? ` ${fact.unit}` : ""}
            </dd>
          </div>
        ))}
      </dl>
      {project.lines.length ? (
        <ul className={styles["shownLines"]} aria-label="What happened">
          {project.lines.map((line) => (
            <li key={line.id}>
              {line.title}
              <span className={styles["note"]}>{saidBy(line)}</span>
              <Address url={line.url} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles["note"]}>{nothingShownLine(project)}</p>
      )}
    </div>
  );
}

/**
 * Where a line or source opens for the reader, written out: an address says
 * things its words don't. Left off when the words are the address.
 */
function Address({ url, said }: { url: string | null; said?: string }) {
  const bare = (text: string) =>
    text
      .replace(/^https?:\/\/(?:www\.)?/iu, "")
      .replace(/\/$/u, "")
      .toLowerCase();
  return url && bare(url) !== bare(said ?? "") ? (
    <a
      className={styles["shownAddress"]}
      href={url}
      rel="nofollow noopener noreferrer"
      target="_blank"
    >
      Opens {url.replace(/^https?:\/\//iu, "")}
    </a>
  ) : null;
}

/** The words under the name: shown, changed and taken off in place. */
function Words({
  projectId,
  project,
  onChanged,
}: {
  projectId: string;
  project: SharedProject;
  onChanged: () => void;
}) {
  const shown = ledeOf(project);
  const [typed, setTyped] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // What stood when they started; what stands instead, once it moved.
  const [seen, setSeen] = useState(project.description);
  const [now, setNow] = useState<string | null>(null);

  async function save(words: string, before: string): Promise<boolean> {
    setSaving(true);
    const result = await ownerToken()
      .then((token) => setProjectWords(token, projectId, words, before))
      .catch(() => ({
        ok: false as const,
        error: "Couldn’t save that.",
        conflict: undefined,
      }));
    setSaving(false);
    if (result.ok) {
      setTyped(null);
      setNow(null);
      onChanged();
      return true;
    }
    if (result.conflict) {
      setTyped(words);
      setNow(result.conflict.now ?? "");
      onChanged();
      return false;
    }
    say({
      look: "toast",
      tone: "failed",
      text: result.error,
      irreversible: true,
    });
    return false;
  }

  async function remove() {
    const before = project.description;
    if (await save("", before)) {
      say({
        look: "toast",
        tone: "done",
        text: "Description taken off",
        undo: () => void save(before, ""),
      });
    }
  }

  if (typed === null) {
    return (
      <div className={styles["words"]}>
        {shown ? <p className={styles["wordsText"]}>{shown}</p> : null}
        <span className={styles["row"]}>
          <Button
            variant="ghost"
            size="xs"
            disabled={saving}
            onClick={() => {
              setSeen(project.description);
              setTyped(shown ?? "");
            }}
          >
            {shown ? "Edit description" : "Add a description"}
          </Button>
          {shown ? (
            <Button
              variant="ghost"
              size="xs"
              aria-label="Remove description"
              disabled={saving}
              onClick={() => void remove()}
            >
              Remove
            </Button>
          ) : null}
        </span>
      </div>
    );
  }
  return (
    <div className={styles["words"]}>
      <Textarea
        aria-label="Description"
        value={typed}
        rows={3}
        maxLength={RECORD_LIMITS.lineLength}
        autoFocus
        readOnly={saving}
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            // Escape leaves the words, not the panel they sit in.
            event.stopPropagation();
            setTyped(null);
            setNow(null);
          }
        }}
      />
      {now === null ? (
        <span className={styles["row"]}>
          <Button
            size="xs"
            disabled={saving}
            onClick={() => void save(typed.trim(), seen)}
          >
            Save
          </Button>
          <Button
            variant="ghost"
            size="xs"
            disabled={saving}
            onClick={() => setTyped(null)}
          >
            Cancel
          </Button>
        </span>
      ) : (
        <Clash
          now={now}
          busy={saving}
          onYours={() => void save(typed.trim(), now)}
          onTheirs={() => {
            setTyped(null);
            setNow(null);
          }}
        />
      )}
    </div>
  );
}
