"use client";

import { useEffect, useState } from "react";

import { initials } from "./modelShared";
import local from "./ProjectAsks.module.css";
import bold from "./ProjectBold.module.css";

import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Face } from "@/components/ui/Face";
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
  sent: { word: "Waiting for you", tone: "good" },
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
      <p className={bold["problem"]} role="status">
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
    <section className={bold["section"]} aria-label="Coming in">
      <div className={bold["sectionHead"]}>
        <h2 className={bold["sectionLabel"]}>Coming in</h2>
        <span className={bold["sectionCount"]}>
          {waiting > 0 ? `${waiting} waiting` : null}
        </span>
      </div>
      <ul className={bold["rows"]}>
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
  const [closing, setClosing] = useState(false);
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
    <li>
      <div className={bold["row"]}>
        <span className={bold["rowKind"]}>Response</span>
        <Face
          person={{
            name: response.senderName,
            initials: initials(response.senderName),
            photo: null,
          }}
          size={22}
        />
        <span className={bold["rowName"]}>{response.senderName}</span>
        <span className={bold["rowMeta"]} title={response.subject}>
          to {response.subject}
        </span>
        <span className={bold["rowStatus"]} data-tone={state.tone}>
          {state.word}
        </span>
        {response.status === "sent" ? (
          <span className={bold["rowMoves"]}>
            <Button variant="ghost" size="xs" onClick={() => setReplying(true)}>
              Reply
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    className={bold["rowMore"]}
                    aria-label={`More for ${response.senderName}’s response`}
                  />
                }
              >
                ···
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  destructive
                  disabled={busy}
                  onClick={() => setClosing(true)}
                >
                  Close without replying
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {/* They are told it closed, which can't be taken back: asked twice. */}
            <ConfirmDialog
              open={closing}
              onOpenChange={(open) => {
                if (!busy) {
                  setClosing(open);
                }
              }}
              title="Close without replying?"
              description={`${response.senderName} is told it closed.`}
              confirmLabel="Close it"
              cancelLabel="Keep it open"
              destructive
              loading={busy}
              onConfirm={() =>
                void act({ action: "close" }, "Closed. They are told.").then(
                  () => setClosing(false),
                )
              }
            />
          </span>
        ) : (
          <span className={bold["rowMoves"]} aria-hidden />
        )}
      </div>
      <p className={bold["rowNote"]}>{response.message}</p>
      {response.reply ? (
        <p className={bold["rowNote"]}>You replied: {response.reply}</p>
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
    <li className={bold["row"]}>
      <span className={bold["rowKind"]}>
        {invite.kind === "co_owner" ? "Co-owner" : "Collaborator"}
      </span>
      <Face
        person={
          invite.inviteeEmail
            ? {
                name: invite.inviteeEmail,
                initials: invite.inviteeEmail.slice(0, 1).toUpperCase(),
                photo: null,
              }
            : {
                name: "Anyone with the link",
                initials: "",
                photo: null,
                anyone: true,
              }
        }
        size={22}
      />
      <span className={bold["rowName"]}>
        {invite.inviteeEmail ?? "Anyone with the link"}
      </span>
      <span className={bold["rowStatus"]}>
        Invited, until {day(invite.expiresAt)}
      </span>
      <span className={bold["rowMoves"]} aria-hidden />
    </li>
  );
}
