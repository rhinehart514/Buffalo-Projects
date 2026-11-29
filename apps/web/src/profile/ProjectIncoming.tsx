"use client";

import { useEffect, useState } from "react";

import styles from "./Instrument.module.css";
import local from "./ProjectAsks.module.css";

import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Textarea } from "@/components/ui/Textarea";
import type {
  PendingInviteView,
  ProjectIncoming,
  ResponseView,
} from "@/exchanges/projectContracts";
import { readIncoming, runResponse } from "@/exchanges/ui/responseClient";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import { dayWords } from "@/projectAsks/ui/askWords";

const STATE: Record<
  ResponseView["status"],
  { word: string; tone: "good" | "quiet" }
> = {
  sent: { word: "Waiting for a reply", tone: "good" },
  replied: { word: "Replied", tone: "quiet" },
  closed: { word: "Closed", tone: "quiet" },
  withdrawn: { word: "Taken back", tone: "quiet" },
};

const day = (iso: string) => dayWords(iso.slice(0, 10));

/**
 * What came in on a project, kept where its owner already looks at it: the
 * responses people sent to its asks, and the invites still waiting. Every
 * owner and co-owner reads the same list. A reply or a close is the owner's
 * word; it grants nothing on the project. Invites are listed, not handled
 * here: each stays a single-use link of its own.
 */
export function ProjectIncomingSection({
  projectId,
  ownerId,
}: {
  projectId: string;
  /** Whose collection holds the project, when the reader co-owns it. */
  ownerId?: string;
}) {
  const [incoming, setIncoming] = useState<ProjectIncoming | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    readIncoming(projectId, ownerId).then(
      (found) => live && setIncoming(found),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [projectId, ownerId]);

  function put(saved: ResponseView) {
    setIncoming((current) =>
      current
        ? {
            ...current,
            responses: current.responses.map((response) =>
              response.id === saved.id ? saved : response,
            ),
          }
        : current,
    );
  }

  if (failed) {
    return (
      <p className={styles["muted"]} role="status">
        Couldn’t load what came in. Reload to try again.
      </p>
    );
  }
  if (!incoming || (!incoming.responses.length && !incoming.invites.length)) {
    return null;
  }
  const waiting = incoming.responses.filter(
    (response) => response.status === "sent",
  ).length;
  return (
    <section className={styles["section"]} aria-label="Coming in">
      <div className={styles["sectionHead"]}>
        <h2 className={local["title"]}>Coming in</h2>
        <span className={styles["label"]}>
          {waiting > 0 ? `${waiting} waiting for a reply` : "Nothing waiting"}
        </span>
      </div>
      <ul className={local["list"]}>
        {incoming.responses.map((response) => (
          <ResponseRow key={response.id} response={response} onChanged={put} />
        ))}
        {incoming.invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} />
        ))}
      </ul>
    </section>
  );
}

function ResponseRow({
  response,
  onChanged,
}: {
  response: ResponseView;
  onChanged: (response: ResponseView) => void;
}) {
  const state = STATE[response.status];
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function act(
    command: { action: "reply"; message: string } | { action: "close" },
    said: string,
  ) {
    setBusy(true);
    setProblem(null);
    try {
      onChanged(
        await runResponse(
          { ...command, id: response.id },
          "That didn’t go through. Nothing changed.",
        ),
      );
      say({ text: said, irreversible: true });
      setReplying(false);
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
          <span className={local["kind"]}>Responded to {response.subject}</span>
          {response.senderName}
        </span>
        <span className={local["state"]} data-tone={state.tone}>
          {state.word}
        </span>
      </div>
      <p className={local["text"]}>{response.message}</p>
      {response.reply ? (
        <p className={local["resolution"]}>You replied: {response.reply}</p>
      ) : null}
      {response.status === "sent" ? (
        <div className={local["moves"]}>
          <Button
            variant="move-quiet"
            size="sm"
            onClick={() => setReplying(true)}
          >
            Reply
          </Button>
          <ConfirmButton
            label="Close"
            confirm="Close without replying"
            keep="Keep it open"
            busy={busy}
            onConfirm={() =>
              void act({ action: "close" }, "Closed. They are told.")
            }
          />
        </div>
      ) : null}
      {replying ? (
        <Panel
          aria-label={`Reply to ${response.senderName}`}
          onEscape={() => setReplying(false)}
          className={local["panel"]}
          {...FLOAT}
        >
          <p className={local["panelWords"]}>
            Only {response.senderName} reads this. Replying grants nothing on
            the project and closes the conversation.
          </p>
          <Textarea
            className={cn(local["field"], local["tall"])}
            aria-label="Your reply"
            rows={3}
            maxLength={2000}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
          />
          {problem ? (
            <p role="alert" className={local["problem"]}>
              {problem}
            </p>
          ) : null}
          <div className={local["panelFoot"]}>
            <Button
              variant="move-quiet"
              disabled={busy}
              onClick={() => setReplying(false)}
            >
              Cancel
            </Button>
            <Button
              variant="move"
              disabled={reply.trim() === ""}
              working={busy ? "Sending" : undefined}
              onClick={() =>
                void act(
                  { action: "reply", message: reply.trim() },
                  "Sent. They are told.",
                )
              }
            >
              Send reply
            </Button>
          </div>
        </Panel>
      ) : null}
      {!replying && problem ? (
        <p role="alert" className={local["problem"]}>
          {problem}
        </p>
      ) : null}
    </li>
  );
}

function InviteRow({ invite }: { invite: PendingInviteView }) {
  return (
    <li className={local["ask"]}>
      <div className={local["head"]}>
        <span className={local["name"]}>
          <span className={local["kind"]}>
            Invited as{" "}
            {invite.kind === "co_owner" ? "co-owner" : "collaborator"}
          </span>
          {invite.inviteeEmail ?? "Anyone with the link"}
        </span>
        <span className={local["state"]} data-tone="quiet">
          Waiting until {day(invite.expiresAt)}
        </span>
      </div>
    </li>
  );
}
