"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { EditAsk, NewAskSheet } from "./AskEditor";
import styles from "./Instrument.module.css";
import local from "./ProjectAsks.module.css";

import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Textarea } from "@/components/ui/Textarea";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import { MAX_OPEN_ASKS, type ProjectAsk } from "@/projectAsks/contracts";
import { askIsLive, projectIsOpen } from "@/projectAsks/lifecycle";
import { listProjectAsks, runAsk } from "@/projectAsks/ui/askClient";
import { askState, dayWords } from "@/projectAsks/ui/askWords";

type Doing = {
  readonly id: string;
  readonly what: "edit" | "publish" | "resolve";
};

/** What an owner reads of an ask: its words, not a label standing in for them. */
function Words({ ask }: { ask: ProjectAsk }) {
  return (
    <>
      <p className={local["text"]}>{ask.text}</p>
      {ask.reach ? <p className={local["reach"]}>For {ask.reach}</p> : null}
    </>
  );
}

/**
 * A project's asks, kept where its owner already looks at it. An ask is a
 * private draft until the owner approves its exact words; a published one
 * that ends stays on the project's page as ended, with how it ended. With
 * none, it is one line.
 */
export function ProjectAsksSection({
  projectId,
  isPublic,
  draft = null,
  onDraftSaved,
  onDraftClosed,
}: {
  /** The Work Project the asks belong to. */
  projectId: string;
  /** Only a public project can publish an ask. */
  isPublic: boolean;
  /** Words the owner wrote elsewhere on the page: the new-ask sheet opens with them. */
  draft?: string | null;
  onDraftSaved?: () => void;
  onDraftClosed?: () => void;
}) {
  const [asks, setAsks] = useState<ProjectAsk[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [doing, setDoing] = useState<Doing | null>(null);
  const [now] = useState(() => new Date());

  useEffect(() => {
    let live = true;
    listProjectAsks(projectId).then(
      (found) => live && setAsks(found),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [projectId]);

  const shown = useMemo(
    () =>
      (asks ?? [])
        .filter((ask) => ask.publication !== "withdrawn")
        .sort(
          (a, b) =>
            Number(askIsLive(b, now)) - Number(askIsLive(a, now)) ||
            a.expiresOn.localeCompare(b.expiresOn),
        ),
    [asks, now],
  );
  const live = shown.filter((ask) => askIsLive(ask, now)).length;

  function put(saved: ProjectAsk) {
    setAsks((current) => [
      ...(current ?? []).filter((ask) => ask.id !== saved.id),
      saved,
    ]);
  }

  if (failed) {
    return (
      <p className={styles["muted"]} role="status">
        Couldn’t load your asks. Reload to try again.
      </p>
    );
  }
  if (!asks) {
    return null;
  }
  const full = live >= MAX_OPEN_ASKS;
  const sheet =
    adding || draft !== null ? (
      <NewAskSheet
        projectId={projectId}
        initialText={adding ? undefined : (draft ?? undefined)}
        onSaved={(saved) => {
          put(saved);
          say({
            text: "Saved as a draft. Only you can see it.",
            irreversible: true,
          });
          if (!adding) {
            onDraftSaved?.();
          }
        }}
        onClose={() => {
          if (!adding) {
            onDraftClosed?.();
          }
          setAdding(false);
        }}
      />
    ) : null;
  if (shown.length === 0) {
    return (
      <section className={local["oneLine"]} aria-label="Asks">
        <h2 className={local["title"]}>Asks</h2>
        <span className={styles["label"]}>Nothing asked yet.</span>
        <Button variant="move-quiet" size="sm" onClick={() => setAdding(true)}>
          Add an ask
        </Button>
        {sheet}
      </section>
    );
  }
  return (
    <section className={styles["section"]} aria-label="Asks">
      <div className={styles["sectionHead"]}>
        <h2 className={local["title"]}>Asks</h2>
        <span className={styles["label"]}>
          {projectIsOpen(asks, now) ? "Open to others" : "Closed to others"}
        </span>
      </div>
      <ul className={local["list"]}>
        {shown.map((ask) => (
          <AskRow
            key={ask.id}
            ask={ask}
            now={now}
            projectId={projectId}
            isPublic={isPublic}
            doing={doing?.id === ask.id ? doing.what : null}
            onDo={(what) => setDoing(what ? { id: ask.id, what } : null)}
            onChanged={put}
          />
        ))}
      </ul>
      <div className={local["moves"]}>
        <Button
          variant="move-quiet"
          disabled={full}
          onClick={() => setAdding(true)}
        >
          Add an ask
        </Button>
        {full ? (
          <span className={styles["label"]}>
            {MAX_OPEN_ASKS} open already. Resolve or withdraw one first.
          </span>
        ) : null}
      </div>
      {sheet}
    </section>
  );
}

function AskRow({
  ask,
  now,
  projectId,
  isPublic,
  doing,
  onDo,
  onChanged,
}: {
  ask: ProjectAsk;
  now: Date;
  projectId: string;
  isPublic: boolean;
  doing: Doing["what"] | null;
  onDo: (what: Doing["what"] | null) => void;
  onChanged: (ask: ProjectAsk) => void;
}) {
  const state = askState(ask, now);
  const published = ask.publication === "published";
  const ended = ask.lifecycle === "resolved";
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [resolution, setResolution] = useState("");
  const close = () => {
    setProblem(null);
    onDo(null);
  };

  async function act(
    command:
      | { action: "publish"; approveExactContent: true }
      | { action: "resolve"; resolution: string }
      | { action: "withdraw" },
    said: string,
  ) {
    setBusy(true);
    setProblem(null);
    try {
      onChanged(
        await runAsk(
          { ...command, id: ask.id, expectedRevision: ask.revision },
          "That didn’t go through. Nothing changed.",
        ),
      );
      say({ text: said, irreversible: true });
      onDo(null);
    } catch (failure) {
      setProblem(
        failure instanceof ClientRequestError
          ? failure.message
          : "That didn’t go through. Nothing changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={local["ask"]}>
      <div className={local["head"]}>
        <span className={local["name"]}>
          <span className={local["kind"]}>
            {ask.kind === "need" ? "Needs" : "Offers"}
          </span>
          {ask.title}
        </span>
        <span className={local["state"]} data-tone={state.tone}>
          {state.word}
        </span>
      </div>
      <Words ask={ask} />
      {ask.resolution ? (
        <p className={local["resolution"]}>How it ended: {ask.resolution}</p>
      ) : null}
      <div className={local["moves"]}>
        {ended ? null : (
          <Button variant="move-quiet" size="sm" onClick={() => onDo("edit")}>
            Edit
          </Button>
        )}
        {!published && !ended ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => onDo("publish")}
          >
            Publish
          </Button>
        ) : null}
        {published && !ended ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => onDo("resolve")}
          >
            Mark resolved
          </Button>
        ) : null}
        {published ? (
          <Link
            href={`/asks/${ask.id}`}
            className={styles["quiet"]}
            data-size="small"
          >
            See it as visitors do
          </Link>
        ) : null}
        <ConfirmButton
          label={published ? "Withdraw" : "Discard"}
          confirm={published ? "Take it off the page" : "Discard this draft"}
          keep={published ? "Keep it up" : "Keep it"}
          busy={busy}
          onConfirm={() =>
            void act(
              { action: "withdraw" },
              published ? "Withdrawn. It is off the page." : "Draft discarded.",
            )
          }
        />
      </div>
      {doing === "edit" ? (
        <Panel
          aria-label={`Edit ${ask.title}`}
          onEscape={close}
          className={local["panel"]}
          {...FLOAT}
        >
          <EditAsk
            projectId={projectId}
            ask={ask}
            onSaved={(saved) => {
              onChanged(saved);
              say({
                text: "Saved as a draft. Only you can see it.",
                irreversible: true,
              });
            }}
            onClose={close}
          />
        </Panel>
      ) : null}
      {doing === "publish" ? (
        <Panel
          aria-label={`Publish ${ask.title}`}
          onEscape={close}
          className={local["panel"]}
          {...FLOAT}
        >
          <p className={local["panelWords"]}>
            Visitors will read exactly this, and nothing else from this
            project’s ask. Publishing approves these words.
          </p>
          <div className={local["exact"]}>
            <span className={local["name"]}>
              <span className={local["kind"]}>
                {ask.kind === "need" ? "Needs" : "Offers"}
              </span>
              {ask.title}
            </span>
            <Words ask={ask} />
            <span className={local["reach"]}>
              Open until {dayWords(ask.expiresOn)}
            </span>
          </div>
          {isPublic ? null : (
            <p className={local["problem"]}>
              This project isn’t public yet. Set who can see it to Public, then
              publish.
            </p>
          )}
          {problem ? (
            <p role="alert" className={local["problem"]}>
              {problem}
            </p>
          ) : null}
          <div className={local["panelFoot"]}>
            <Button variant="move-quiet" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button
              variant="move"
              disabled={!isPublic}
              working={busy ? "Publishing" : undefined}
              onClick={() =>
                void act(
                  { action: "publish", approveExactContent: true },
                  "Published. Visitors read it now.",
                )
              }
            >
              Publish these exact words
            </Button>
          </div>
        </Panel>
      ) : null}
      {doing === "resolve" ? (
        <Panel
          aria-label={`Resolve ${ask.title}`}
          onEscape={close}
          className={local["panel"]}
          {...FLOAT}
        >
          <p className={local["panelWords"]}>
            It stays on the page as resolved, with whatever you say here.
          </p>
          <Textarea
            className={cn(local["field"], local["tall"])}
            aria-label="How it ended"
            rows={2}
            maxLength={1000}
            placeholder="How it ended (optional)"
            value={resolution}
            onChange={(event) => setResolution(event.target.value)}
          />
          {problem ? (
            <p role="alert" className={local["problem"]}>
              {problem}
            </p>
          ) : null}
          <div className={local["panelFoot"]}>
            <Button variant="move-quiet" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button
              variant="move"
              working={busy ? "Saving" : undefined}
              onClick={() =>
                void act(
                  { action: "resolve", resolution: resolution.trim() },
                  "Resolved. The page says so.",
                )
              }
            >
              Mark resolved
            </Button>
          </div>
        </Panel>
      ) : null}
    </li>
  );
}
