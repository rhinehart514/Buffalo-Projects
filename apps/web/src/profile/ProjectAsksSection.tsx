"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import { EditAsk, NewAskSheet } from "./AskEditor";
import local from "./ProjectAsks.module.css";
import bold from "./ProjectBold.module.css";

import { Link } from "@/components/common/Link";
import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import { MAX_OPEN_ASKS, type ProjectAsk } from "@/projectAsks/contracts";
import { askIsLive } from "@/projectAsks/lifecycle";
import { listProjectAsks, runAsk } from "@/projectAsks/ui/askClient";
import { askState, dayWords } from "@/projectAsks/ui/askWords";

type Doing = {
  readonly id: string;
  readonly what: "edit" | "publish" | "resolve" | "withdraw";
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
 * A project's asks, kept where its owner already looks at it: one row each,
 * its kind, its title and its state beside it, the move that matters now and
 * the rest in a menu. An ask is a private draft until the owner approves its
 * exact words; a published one that ends stays on the project's page as
 * ended, with how it ended. With none, it is its label and Add an ask.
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

  const head = (count: string | null, action: ReactNode) => (
    <div className={bold["sectionHead"]}>
      <h2 className={bold["sectionLabel"]}>Asks</h2>
      {count ? <span className={bold["sectionCount"]}>{count}</span> : null}
      {action ? <span className={bold["sectionAction"]}>{action}</span> : null}
    </div>
  );
  if (failed) {
    return (
      <section className={bold["section"]} aria-label="Asks">
        {head(null, null)}
        <p className={bold["problem"]} role="status">
          Couldn’t load your asks. Reload to try again.
        </p>
      </section>
    );
  }
  if (!asks) {
    return (
      <section className={bold["section"]} aria-label="Asks" aria-busy>
        {head(null, null)}
        <div className={bold["loading"]} aria-hidden>
          <Skeleton className="w-1/2" />
          <Skeleton className="w-1/3" />
        </div>
      </section>
    );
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
  const addAsk = (
    <Button
      variant="ghost"
      size="xs"
      disabled={full}
      onClick={() => setAdding(true)}
    >
      <Icon name="plus" size={12} />
      Add an ask
    </Button>
  );
  if (shown.length === 0) {
    return (
      <section className={bold["section"]} aria-label="Asks">
        {head("none yet", addAsk)}
        {sheet}
      </section>
    );
  }
  const drafts = shown.filter((ask) => ask.publication !== "published").length;
  // `live` counts drafts too (they hold a place under the open limit); what
  // the label calls live is only what others can see.
  const published = shown.filter(
    (ask) => ask.publication === "published" && askIsLive(ask, now),
  ).length;
  const count = [
    published > 0 ? `${published} live` : null,
    drafts > 0 ? `${drafts} ${drafts === 1 ? "draft" : "drafts"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section className={bold["section"]} aria-label="Asks">
      {head(count || null, null)}
      <ul className={bold["rows"]}>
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
      <div className={bold["after"]}>
        {addAsk}
        {full ? (
          <span className={bold["sectionCount"]}>
            {MAX_OPEN_ASKS} open already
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

  // A draft says so in one word; the rest read as the page says them.
  const word =
    !published && !ended && state.tone !== "bad" ? "Draft" : state.word;
  return (
    <li>
      <div className={bold["row"]}>
        <span className={bold["rowKind"]}>
          {ask.kind === "need" ? "Need" : "Offer"}
        </span>
        <span className={bold["rowName"]}>{ask.title}</span>
        <span className={bold["rowStatus"]} data-tone={state.tone}>
          {word}
        </span>
        <span className={bold["rowMoves"]}>
          {!published && !ended ? (
            <Button variant="ghost" size="xs" onClick={() => onDo("publish")}>
              Publish
            </Button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="xs"
                  className={bold["rowMore"]}
                  aria-label={`More for ${ask.title}`}
                />
              }
            >
              ···
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ended ? null : (
                <DropdownMenuItem onClick={() => onDo("edit")}>
                  Edit
                </DropdownMenuItem>
              )}
              {published && !ended ? (
                <DropdownMenuItem onClick={() => onDo("resolve")}>
                  Mark resolved
                </DropdownMenuItem>
              ) : null}
              {published ? (
                <DropdownMenuItem render={<Link href={`/asks/${ask.id}`} />}>
                  See it as visitors do
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem destructive onClick={() => onDo("withdraw")}>
                {published ? "Withdraw" : "Discard"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </div>
      {ask.resolution ? (
        <p className={bold["rowNote"]}>How it ended: {ask.resolution}</p>
      ) : null}
      {doing === "withdraw" ? (
        <Panel
          aria-label={published ? "Withdraw this ask" : "Discard this draft"}
          onEscape={close}
          className={local["panel"]}
          {...FLOAT}
        >
          {problem ? (
            <p role="alert" className={local["problem"]}>
              {problem}
            </p>
          ) : null}
          <div className={local["panelFoot"]}>
            <Button variant="move-quiet" disabled={busy} onClick={close}>
              {published ? "Keep it up" : "Keep it"}
            </Button>
            <Button
              variant="move-quiet"
              data-tone="bad"
              working={busy ? "Working" : undefined}
              onClick={() =>
                void act(
                  { action: "withdraw" },
                  published
                    ? "Withdrawn. It is off the page."
                    : "Draft discarded.",
                )
              }
            >
              {published ? "Take it off the page" : "Discard this draft"}
            </Button>
          </div>
        </Panel>
      ) : null}
      {doing === "edit" ? (
        <Panel
          aria-label="Edit this ask"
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
          aria-label="Publish this ask"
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
          aria-label="Resolve this ask"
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
