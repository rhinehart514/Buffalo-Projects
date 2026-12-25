"use client";

import type { DoneWhen, HandoffCreate } from "@buffalo/schema";
import { useMemo, useState } from "react";

import styles from "./HandOffSheet.module.css";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Bot, Copy, Link2, UserRound } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import type { HandoffsRead } from "@/profile/ownerData";
import { capital, doneWhenShort } from "@/profile/public/record/handoffWords";
import type { Closer } from "@/projectRecord/doneWhen";
import type {
  ClosedHistory,
  CreatedHandoff,
  HandoffTarget,
} from "@/projectRecord/handoffStore";
import { newIssueLink, numberedClosers } from "@/projectRecord/waitingOn";
import { clientRequest } from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";

/*
 * Hand work off from a project: who takes it (your own agent with
 * what it has closed here, anyone by a private link, someone else on the
 * project, or a Buffalo handle), the ask in a line, and what closes it: evidence one of the
 * project's own sources can show, or the asker's own word. Nothing is sent.
 */

type Who =
  | { readonly kind: "target"; readonly index: number }
  | { readonly kind: "handle" }
  | { readonly kind: "link" };

const ACCEPT = "accept";

function closedWords(closed: ClosedHistory): string {
  if (!closed.total) {
    return "nothing closed here yet";
  }
  const byEvidence = Object.values(closed.byEvidence).reduce(
    (sum, n) => sum + (n ?? 0),
    0,
  );
  return `closed ${closed.total} here${byEvidence ? `, ${byEvidence} by evidence` : ""}`;
}

function targetNote(target: HandoffTarget, yours: boolean): string {
  if ("holder" in target) {
    return `${yours ? "Your" : `${target.holder}’s`} agent · ${closedWords(target.closed)}`;
  }
  return `${target.role === "owner" ? "Owner" : "On it"} · ${closedWords(target.closed)}`;
}

/** The done-when to send, from the chosen closer and what the asker typed. */
function doneWhenOf(
  closer: Closer | undefined,
  extra: string,
): DoneWhen | undefined {
  if (!closer) {
    return undefined;
  }
  const doneWhen = closer.doneWhen;
  const typed = extra.trim();
  switch (doneWhen.kind) {
    case "ship":
    case "commit":
      return typed ? { ...doneWhen, match: typed } : doneWhen;
    case "page":
      return typed ? { ...doneWhen, url: typed } : doneWhen;
    case "measure": {
      const value = Number(typed);
      return typed && Number.isFinite(value)
        ? { ...doneWhen, atLeast: value }
        : doneWhen;
    }
    case "issue":
    case "merge":
      return { ...doneWhen, number: numberIn(typed) ?? doneWhen.number };
    case "check":
      return doneWhen;
  }
}

/** The number in "#12" or "12"; null for anything else. */
function numberIn(typed: string): number | null {
  const digits = /^#?([1-9]\d{0,8})$/u.exec(typed.trim())?.[1];
  return digits ? Number(digits) : null;
}

function extraOf(closer: Closer | undefined): string {
  if (closer?.doneWhen.kind === "page") {
    return closer.doneWhen.url;
  }
  if (closer?.doneWhen.kind === "measure") {
    return String(closer.doneWhen.atLeast);
  }
  return "";
}

export function HandOffSheet({
  projectId,
  read,
  onClose,
  onMade,
}: {
  projectId: string;
  read: HandoffsRead;
  onClose: () => void;
  onMade: () => void;
}) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  // Your own agents, then everyone else on it. Never you: it is already yours.
  const targets = useMemo(
    () =>
      read.canHandTo.flatMap((target, index) =>
        target.you
          ? []
          : [
              {
                target,
                index,
                yours: "holderId" in target && target.holderId === uid,
              },
            ],
      ),
    [read.canHandTo, uid],
  );
  const repos = useMemo(
    () => read.waitingOn?.repos ?? [],
    [read.waitingOn?.repos],
  );
  // A person types which issue or pull request; the numbered ones are for agents.
  const closers = useMemo(
    () => [
      ...read.closers.filter(
        ({ doneWhen }) =>
          doneWhen.kind !== "issue" && doneWhen.kind !== "merge",
      ),
      ...numberedClosers(repos),
    ],
    [read.closers, repos],
  );
  const [who, setWho] = useState<Who | null>(null);
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [ask, setAsk] = useState("");
  const [detail, setDetail] = useState("");
  // A commit is the evidence most asks end in; without a repo, the first closer.
  const [closerKey, setCloserKey] = useState(() => {
    const commit = closers.findIndex((c) => c.doneWhen.kind === "commit");
    return closers.length ? String(Math.max(commit, 0)) : ACCEPT;
  });
  const closer = closerKey === ACCEPT ? undefined : closers[Number(closerKey)];
  const [extra, setExtra] = useState(() => extraOf(closer));
  const [needsPerson, setNeedsPerson] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [made, setMade] = useState<{ link: string; name: string } | null>(null);
  const [clientId] = useState(() => globalThis.crypto.randomUUID());

  const to = ((): HandoffCreate["to"] | null => {
    if (!who) {
      return null;
    }
    if (who.kind === "handle") {
      return handle.trim() ? { kind: "handle", handle: handle.trim() } : null;
    }
    if (who.kind === "link") {
      return name.trim() ? { kind: "link", name: name.trim() } : null;
    }
    return read.canHandTo[who.index]?.to ?? null;
  })();
  const numbered =
    closer?.doneWhen.kind === "issue" || closer?.doneWhen.kind === "merge"
      ? closer.doneWhen
      : null;
  // Pressed by a person, on GitHub's own page: nothing here opens an issue.
  const newIssueRepo =
    numbered?.kind === "issue"
      ? repos.find(
          (repo) => repo.sourceId === numbered.sourceId && repo.newIssue,
        )
      : undefined;
  const ready = Boolean(
    to && ask.trim() && (!numbered || numberIn(extra) !== null),
  );

  async function submit() {
    if (!to || !ready) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const body: HandoffCreate = {
      clientId,
      ask: ask.trim(),
      to,
      needsPerson,
      detail: detail.trim() || undefined,
      doneWhen: closer ? doneWhenOf(closer, extra) : undefined,
    };
    try {
      const answer = await clientRequest<{ handoff: CreatedHandoff }>(
        `/api/projects/${encodeURIComponent(projectId)}/handoffs`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
        "Couldn’t hand it off. Try again.",
      );
      onMade();
      if (answer.handoff.outsideLink) {
        setMade({ link: answer.handoff.outsideLink, name: name.trim() });
        return;
      }
      say({
        look: "toast",
        tone: "done",
        text: "Handed off",
        irreversible: true,
      });
      onClose();
    } catch (error) {
      setProblem(
        error instanceof Error
          ? whyFailed(error.message)
          : "Couldn’t hand it off.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    return (
      <Sheet title="Send this link" onClose={onClose}>
        <div className={sheet["body"]}>
          <p className={styles["lead"]}>
            Send {made.name} this link yourself. It’s shown once.
          </p>
          <div className={styles["copy"]}>
            <Input readOnly value={made.link} aria-label="Private link" />
            <Button
              variant="secondary"
              onClick={() =>
                void navigator.clipboard.writeText(made.link).then(
                  () =>
                    say({
                      look: "toast",
                      text: "Link copied",
                      irreversible: true,
                    }),
                  () =>
                    say({
                      look: "toast",
                      tone: "failed",
                      text: "Select it and copy instead",
                      irreversible: true,
                    }),
                )
              }
            >
              <Copy size={16} aria-hidden="true" />
              Copy
            </Button>
          </div>
          <p className={styles["quiet"]}>
            Only the ask is shared: its words, detail and what closes it.
            Nothing else of the project. They need no account.
          </p>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]} />
          <Button onClick={onClose}>Done</Button>
        </div>
      </Sheet>
    );
  }

  const targetRow = ({ target, index, yours }: (typeof targets)[number]) => {
    const on = who?.kind === "target" && who.index === index;
    return (
      <li key={`${target.to.kind}-${index}`}>
        <Button
          variant="surface"
          className={styles["pick"]}
          role="radio"
          aria-checked={on}
          onClick={() => setWho({ kind: "target", index })}
        >
          <span className={styles["glyph"]} aria-hidden="true">
            {target.to.kind === "agent" ? (
              <Bot size={16} />
            ) : (
              <UserRound size={16} />
            )}
          </span>
          <span className={styles["name"]}>{target.name}</span>
          <span className={styles["note"]}>{targetNote(target, yours)}</span>
        </Button>
      </li>
    );
  };

  return (
    <Sheet title="Hand off" onClose={onClose} locked={busy}>
      <form
        className={sheet["composer"]}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className={sheet["body"]}>
          <Field.Root>
            <Field.Label>The ask</Field.Label>
            <Input
              value={ask}
              maxLength={200}
              placeholder="What needs doing, in a line"
              onChange={(event) => setAsk(event.target.value)}
            />
          </Field.Root>

          <div className={styles["line"]} role="radiogroup" aria-label="Who">
            <span className={styles["label"]}>Who</span>
            <ul className={styles["who"]}>
              {targets.filter((each) => each.yours).map(targetRow)}
              <li>
                <Button
                  variant="surface"
                  className={styles["pick"]}
                  role="radio"
                  aria-checked={who?.kind === "link"}
                  onClick={() => setWho({ kind: "link" })}
                >
                  <span className={styles["glyph"]} aria-hidden="true">
                    <Link2 size={16} />
                  </span>
                  <span className={styles["name"]}>Anyone, by link</span>
                  <span className={styles["note"]}>
                    A private link you send yourself
                  </span>
                </Button>
                {who?.kind === "link" ? (
                  <Input
                    className={styles["under"]}
                    aria-label="Their name"
                    placeholder="Their name, as you’ll see it"
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                ) : null}
              </li>
              {targets.filter((each) => !each.yours).map(targetRow)}
              <li>
                <Button
                  variant="surface"
                  className={styles["pick"]}
                  role="radio"
                  aria-checked={who?.kind === "handle"}
                  onClick={() => setWho({ kind: "handle" })}
                >
                  <span className={styles["glyph"]} aria-hidden="true">
                    @
                  </span>
                  <span className={styles["name"]}>A Buffalo handle</span>
                  <span className={styles["note"]}>
                    Someone outside this project
                  </span>
                </Button>
                {who?.kind === "handle" ? (
                  <Input
                    className={styles["under"]}
                    aria-label="Handle"
                    placeholder="@ana-ruiz"
                    value={handle}
                    onChange={(event) => setHandle(event.target.value)}
                  />
                ) : null}
              </li>
            </ul>
          </div>

          <Field.Root>
            <Field.Label>Done when</Field.Label>
            <NativeSelect
              value={closerKey}
              onChange={(event) => {
                const key = event.target.value;
                setCloserKey(key);
                setExtra(
                  extraOf(key === ACCEPT ? undefined : closers[Number(key)]),
                );
              }}
            >
              {closers.map((each, index) => (
                <option key={`${each.doneWhen.kind}-${index}`} value={index}>
                  {capital(doneWhenShort(each.words))}
                </option>
              ))}
              <option value={ACCEPT}>I’ll accept it myself</option>
            </NativeSelect>
            <Field.Description>
              {numbered?.kind === "merge"
                ? "It closes itself when it merges after now. Closed without merging doesn’t count."
                : closer
                  ? "It closes itself when this shows up after now."
                  : closers.length
                    ? "It stays open until you or they mark it done."
                    : "Connect a repo or site to let evidence close it."}
            </Field.Description>
          </Field.Root>
          {closer &&
          (closer.doneWhen.kind === "ship" ||
            closer.doneWhen.kind === "commit") ? (
            <Field.Root>
              <Field.Label>Its title contains (optional)</Field.Label>
              <Input
                value={extra}
                maxLength={120}
                placeholder="login"
                onChange={(event) => setExtra(event.target.value)}
              />
            </Field.Root>
          ) : numbered ? (
            <Field.Root>
              <Field.Label>
                {numbered.kind === "issue"
                  ? "The issue’s number"
                  : "The pull request’s number"}
              </Field.Label>
              <Input
                inputMode="numeric"
                value={extra}
                maxLength={10}
                placeholder="12"
                onChange={(event) => setExtra(event.target.value)}
              />
              {newIssueRepo ? (
                <Field.Description>
                  None yet?{" "}
                  <a
                    href={newIssueLink(
                      newIssueRepo.repo,
                      ask.trim(),
                      detail.trim(),
                    )}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open a new issue on GitHub
                  </a>
                  , then type its number here.
                </Field.Description>
              ) : null}
            </Field.Root>
          ) : closer?.doneWhen.kind === "page" ? (
            <Field.Root>
              <Field.Label>The page’s address</Field.Label>
              <Input
                type="url"
                value={extra}
                onChange={(event) => setExtra(event.target.value)}
              />
            </Field.Root>
          ) : closer?.doneWhen.kind === "measure" ? (
            <Field.Root>
              <Field.Label>Reaches at least</Field.Label>
              <Input
                inputMode="decimal"
                value={extra}
                onChange={(event) => setExtra(event.target.value)}
              />
            </Field.Root>
          ) : null}

          <Field.Root>
            <Field.Label>Detail (optional)</Field.Label>
            <Textarea
              rows={3}
              maxLength={2000}
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
            />
          </Field.Root>

          <Checkbox
            checked={needsPerson}
            onCheckedChange={(next) => setNeedsPerson(next)}
            label="A person finishes it"
            description="Publishing, sending or applying: an agent asks a person before it’s done."
          />
          {problem ? (
            <p className={sheet["failed"]} role="alert">
              {problem}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Nothing is sent. It waits where they work.
          </p>
          <Button
            type="submit"
            disabled={!ready || busy}
            status={busy ? "pending" : undefined}
          >
            Hand off
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
