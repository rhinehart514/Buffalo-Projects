"use client";

import { useState, type ReactNode } from "react";

import type { EngagementMove } from "./engagementClient";
import local from "./Engagements.module.css";
import { initials } from "./modelShared";

import { Link } from "@/components/common/Link";
import { FLOAT } from "@/components/motion/float";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Face } from "@/components/ui/Face";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
import { Textarea } from "@/components/ui/Textarea";
import { Thumb } from "@/components/ui/Thumb";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import type { EngagementView } from "@/projectEngagements/contracts";
import {
  allowedEngagementActions,
  isCreditedState,
} from "@/projectEngagements/core";
import {
  creditWords,
  engagementHeadline,
  engagementState,
} from "@/projectEngagements/ui/engagementWords";

type Doing = "confirm" | "update" | "deliver" | "accept" | "changes";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});
const day = (iso: string) => DAY.format(new Date(iso));

/** What the field in an open panel holds, and what the button says. */
const PANEL: Record<
  Doing,
  { words: string; field: string; submit: string; said: string }
> = {
  confirm: {
    words: "Confirming makes it real for both of you. A note is optional.",
    field: "A note (optional)",
    submit: "Confirm",
    said: "Confirmed.",
  },
  update: {
    words:
      "An update is a note the two sides share. Nobody else reads it, and it never shows on a page.",
    field: "What happened",
    submit: "Post the update",
    said: "Update posted.",
  },
  deliver: {
    words:
      "Say what is ready. They decide whether it meets what they asked for.",
    field: "What is ready",
    submit: "Send it as delivered",
    said: "Delivered. It waits for their decision.",
  },
  accept: {
    words:
      "Accepting says the delivery meets what was asked. It does not certify anything else.",
    field: "A note (optional)",
    submit: "Accept the work",
    said: "Accepted.",
  },
  changes: {
    words: "Say what should change. It goes back to active work.",
    field: "What should change",
    submit: "Send it back",
    said: "Sent back with your note.",
  },
};

/**
 * Engagements as one side reads them, with every move that side may make,
 * opened in place under the row. Which moves show comes from the same rules
 * the server enforces; the server still checks each one.
 */
export function EngagementRows({
  views,
  send,
  onChanged,
  empty,
}: {
  views: readonly EngagementView[];
  /** Posts one move to whichever route the host page's side uses. */
  send: (command: EngagementMove) => Promise<void>;
  onChanged: () => void;
  empty?: ReactNode;
}) {
  if (views.length === 0) {
    return empty ? <p className={local["empty"]}>{empty}</p> : null;
  }
  // The pages that host these (an Organization's, a connect screen) sit
  // outside the surface providers, and a Panel never arrives without them.
  return (
    <MotionProvider>
      <ul className={local["list"]}>
        {views.map((view) => (
          <EngagementRow
            key={view.id}
            view={view}
            send={send}
            onChanged={onChanged}
          />
        ))}
      </ul>
    </MotionProvider>
  );
}

/**
 * Who or what the row names, as its picture: an Organization's mark, a
 * person's face, or, read from the party's side, the project's letter.
 */
function Picture({ view }: { view: EngagementView }) {
  if (view.viewer === "party") {
    return <Thumb name={view.projectTitle} size="cover" />;
  }
  const name = view.counterpart.name;
  return view.partyKind === "organization" ? (
    <Mark name={name} size="sm" />
  ) : (
    <Face person={{ name, initials: initials(name), photo: null }} size={22} />
  );
}

function EngagementRow({
  view,
  send,
  onChanged,
}: {
  view: EngagementView;
  send: (command: EngagementMove) => Promise<void>;
  onChanged: () => void;
}) {
  const [doing, setDoing] = useState<Doing | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [show, setShow] = useState(true);
  const allowed = allowedEngagementActions(view, view.viewer);
  const can = (action: (typeof allowed)[number]) => allowed.includes(action);
  const { part, subject } = engagementHeadline(view);
  const state = engagementState(view);
  const credit = creditWords(view);
  const them = view.counterpart.name;

  const close = () => {
    setDoing(null);
    setProblem(null);
    setText("");
    setLink("");
  };

  async function run(move: EngagementMove, said: string) {
    setBusy(true);
    setProblem(null);
    try {
      await send(move);
      say({ text: said, irreversible: true });
      close();
      onChanged();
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

  const base = { id: view.id, expectedRevision: view.revision };
  const submit = (doingNow: Doing) => {
    const note = text.trim();
    const url = link.trim() || null;
    switch (doingNow) {
      case "confirm":
        return run(
          { action: "confirm", ...base, note, showCredit: show },
          PANEL.confirm.said,
        );
      case "accept":
        return run(
          { action: "accept", ...base, note, showCredit: show },
          PANEL.accept.said,
        );
      case "changes":
        return run(
          { action: "request_changes", ...base, note },
          PANEL.changes.said,
        );
      case "update":
        return run(
          { action: "update", ...base, text: note, url },
          PANEL.update.said,
        );
      case "deliver":
        return run(
          { action: "deliver", ...base, text: note, url },
          PANEL.deliver.said,
        );
    }
  };

  const needsText =
    doing === "update" || doing === "deliver" || doing === "changes";
  const takesLink = doing === "update" || doing === "deliver";
  const takesCredit = doing === "confirm" || doing === "accept";
  const open = doing ? PANEL[doing] : null;

  return (
    <li className={local["row"]}>
      <div className={local["head"]}>
        <span className={local["name"]}>
          <span className={local["part"]}>{part}</span>
          <span className={local["picture"]}>
            <Picture view={view} />
          </span>
          {view.viewer === "project" && view.counterpart.path ? (
            <Link href={view.counterpart.path}>{subject}</Link>
          ) : view.viewer === "party" && view.projectPath ? (
            <Link href={view.projectPath}>{subject}</Link>
          ) : (
            subject
          )}
        </span>
        <span className={local["state"]} data-tone={state.tone}>
          {state.word}
        </span>
      </div>
      {view.viewer === "party" ? (
        <p className={local["facts"]}>
          {view.counterpart.path ? (
            <Link href={view.counterpart.path}>{them}</Link>
          ) : (
            them
          )}
          ’s project
        </p>
      ) : null}
      {view.proposal.message ? (
        <p className={local["text"]}>
          “{view.proposal.message}”
          <span className={local["facts"]}>
            {" "}
            {view.proposal.side === view.viewer ? "You" : them},{" "}
            {day(view.proposal.at)}
          </span>
        </p>
      ) : null}
      {view.brief ? (
        <p className={local["facts"]}>Answers: {view.brief.title}</p>
      ) : null}
      {view.delivery ? (
        <p className={local["text"]}>
          Delivered {day(view.delivery.at)}: {view.delivery.text}
          {view.delivery.url ? (
            <>
              {" "}
              <a href={view.delivery.url} rel="noopener noreferrer">
                See it
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {view.decision?.kind === "changes_requested" &&
      view.state === "active" ? (
        <p className={local["facts"]}>
          Changes asked for: {view.decision.note}
        </p>
      ) : null}
      {view.updates.length > 0 ? (
        <ul className={local["updates"]}>
          {view.updates.slice(-3).map((note) => (
            <li key={`${note.at}-${note.actorId}`} className={local["facts"]}>
              {day(note.at)} · {note.side === view.viewer ? "You" : them}:{" "}
              {note.text}
              {note.url ? (
                <>
                  {" "}
                  <a href={note.url} rel="noopener noreferrer">
                    Link
                  </a>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {credit ? <p className={local["facts"]}>{credit}</p> : null}
      <div className={local["moves"]}>
        {can("confirm") ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => setDoing("confirm")}
          >
            Confirm
          </Button>
        ) : null}
        {can("decline") ? (
          <ConfirmButton
            label="Decline"
            confirm="Decline it, with nothing shown"
            keep="Keep it"
            busy={busy}
            onConfirm={() =>
              void run({ action: "decline", ...base, note: "" }, "Declined.")
            }
          />
        ) : null}
        {can("withdraw") ? (
          <ConfirmButton
            label="Withdraw"
            confirm="Take the proposal back"
            keep="Keep it"
            busy={busy}
            onConfirm={() =>
              void run({ action: "withdraw", ...base, note: "" }, "Withdrawn.")
            }
          />
        ) : null}
        {can("deliver") ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => setDoing("deliver")}
          >
            Deliver
          </Button>
        ) : null}
        {can("accept") ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => setDoing("accept")}
          >
            Accept
          </Button>
        ) : null}
        {can("request_changes") ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => setDoing("changes")}
          >
            Ask for changes
          </Button>
        ) : null}
        {can("update") ? (
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => setDoing("update")}
          >
            Post an update
          </Button>
        ) : null}
        {can("credit") && isCreditedState(view) ? (
          <Button
            variant="move-quiet"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(
                {
                  action: "credit",
                  ...base,
                  show: !view.credit[view.viewer],
                },
                view.credit[view.viewer]
                  ? "Taken back. It shows on neither page."
                  : "Shown. It appears on both pages once they show it too.",
              )
            }
          >
            {view.credit[view.viewer]
              ? "Take back the credit"
              : "Show the credit"}
          </Button>
        ) : null}
        {can("end") ? (
          <ConfirmButton
            label="End it"
            confirm="End this, and take it off both pages"
            keep="Keep going"
            busy={busy}
            onConfirm={() =>
              void run({ action: "end", ...base, note: "" }, "Ended.")
            }
          />
        ) : null}
      </div>
      {open && doing ? (
        <Panel
          aria-label={`${open.submit}: ${subject}`}
          onEscape={close}
          className={local["panel"]}
          {...FLOAT}
        >
          <form
            className={local["form"]}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (needsText && !text.trim()) {
                setProblem("Say a few words first.");
                return;
              }
              void submit(doing);
            }}
          >
            <p className={local["panelWords"]}>{open.words}</p>
            <Textarea
              className={cn(local["field"], local["tall"])}
              aria-label={open.field}
              rows={3}
              maxLength={1000}
              placeholder={open.field}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            {takesLink ? (
              <Input
                variant="surface"
                className={local["field"]}
                aria-label="A link (optional)"
                placeholder="A link (optional)"
                inputMode="url"
                autoComplete="off"
                value={link}
                onChange={(event) => setLink(event.target.value)}
              />
            ) : null}
            {takesCredit ? (
              <Checkbox
                checked={show}
                onCheckedChange={setShow}
                label={`Show this on my page and ${view.viewer === "project" ? them : "the project’s"} once they agree`}
              />
            ) : null}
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
                type="submit"
                working={busy ? "Saving" : undefined}
              >
                {open.submit}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}
      {problem && !doing ? (
        <p role="alert" className={local["problem"]}>
          {problem}
        </p>
      ) : null}
    </li>
  );
}
