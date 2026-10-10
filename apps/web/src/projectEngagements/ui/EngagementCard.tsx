"use client";

import { useState } from "react";

import {
  engagementRoleLabels,
  engagementRoleOrganizationLabels,
  type EngagementSide,
  type EngagementState,
  type ExistingEngagementCommand,
  type ProjectEngagement,
} from "../contracts";
import { allowedEngagementActions, isCreditedState } from "../core";

import styles from "./Engagements.module.css";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

const stateLabels: Record<EngagementState, string> = {
  proposed: "Waiting for a reply",
  active: "In progress",
  delivered: "Delivered for review",
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
  ended: "Ended",
};

const stateVariants: Record<
  EngagementState,
  "primary" | "success" | "warning" | "destructive" | "secondary"
> = {
  proposed: "warning",
  active: "primary",
  delivered: "warning",
  accepted: "success",
  declined: "secondary",
  withdrawn: "secondary",
  ended: "secondary",
};

function formatDate(value: string | null): string {
  if (!value) {
    return "";
  }
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export type EngagementRequest = (
  command: ExistingEngagementCommand,
) => Promise<void>;

type DistributiveOmit<T, K extends PropertyKey> = T extends T
  ? Omit<T, K>
  : never;
/** A command before the card adds the record identity and revision it saw. */
type CommandDraft = DistributiveOmit<
  ExistingEngagementCommand,
  "id" | "expectedRevision"
>;

type Composer = "update" | "deliver" | "request_changes" | null;

/** One engagement as either side sees it, with only the actions that side may take. */
export function EngagementCard({
  engagement,
  side,
  onCommand,
}: {
  engagement: ProjectEngagement;
  side: EngagementSide;
  onCommand: EngagementRequest;
}) {
  const [composer, setComposer] = useState<Composer>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const actions = allowedEngagementActions(engagement, side);
  const awaitingMe =
    engagement.state === "proposed" && engagement.proposal.side !== side;
  const title =
    side === "builder" ? engagement.organizationName : engagement.projectTitle;
  const roleLine =
    side === "builder"
      ? `${engagementRoleLabels[engagement.role]} ${engagement.organizationName}`
      : engagementRoleOrganizationLabels[engagement.role];
  const myCredit = engagement.credit[side];
  const theirCredit =
    engagement.credit[side === "builder" ? "organization" : "builder"];

  async function send(draft: CommandDraft) {
    setBusy(true);
    setError("");
    try {
      await onCommand({
        ...draft,
        id: engagement.id,
        expectedRevision: engagement.revision,
      });
      setComposer(null);
      setText("");
      setLink("");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn’t save this change.",
      );
    } finally {
      setBusy(false);
    }
  }

  function submitComposer() {
    const trimmed = text.trim();
    const url = link.trim() || null;
    if (composer === "request_changes") {
      void send({ action: "request_changes", note: trimmed });
    } else if (composer === "deliver") {
      void send({ action: "deliver", text: trimmed, url });
    } else {
      void send({ action: "update", text: trimmed, url });
    }
  }

  return (
    <article className={styles["card"]} aria-label={title}>
      <div className={styles["cardHeader"]}>
        <div>
          <h3>{title}</h3>
          <p className={styles["role"]}>{roleLine}</p>
        </div>
        <Badge variant={stateVariants[engagement.state]}>
          {stateLabels[engagement.state]}
        </Badge>
      </div>

      {engagement.brief ? (
        <div className={styles["brief"]}>
          <strong>Brief: {engagement.brief.title}</strong>
          <span>{engagement.brief.description}</span>
          {engagement.brief.deadline ? (
            <span className={styles["muted"]}>
              Due {formatDate(engagement.brief.deadline)}
            </span>
          ) : null}
        </div>
      ) : null}

      {engagement.proposal.message ? (
        <p className={styles["muted"]}>
          {engagement.proposal.side === side ? "You wrote" : "They wrote"}: “
          {engagement.proposal.message}”
        </p>
      ) : null}

      {engagement.decision?.note ? (
        <p className={styles["muted"]}>
          {engagement.decision.kind === "changes_requested"
            ? "Changes requested"
            : "Note"}
          : “{engagement.decision.note}”
        </p>
      ) : null}

      {engagement.delivery ? (
        <div className={styles["brief"]}>
          <strong>Delivered {formatDate(engagement.delivery.at)}</strong>
          <span>{engagement.delivery.text}</span>
          {engagement.delivery.url ? (
            <a href={engagement.delivery.url} target="_blank" rel="noreferrer">
              {engagement.delivery.url}
            </a>
          ) : null}
        </div>
      ) : null}

      {engagement.updates.length > 0 ? (
        <ul className={styles["notes"]} aria-label="Updates">
          {engagement.updates
            .slice(-5)
            .reverse()
            .map((update) => (
              <li key={`${update.at}-${update.actorId}`}>
                <span className={styles["noteMeta"]}>
                  {update.side === "builder" ? "Builder" : "Organization"} ·{" "}
                  {formatDate(update.at)}
                </span>
                <span>{update.text}</span>
                {update.url ? (
                  <a href={update.url} target="_blank" rel="noreferrer">
                    {update.url}
                  </a>
                ) : null}
              </li>
            ))}
        </ul>
      ) : null}

      <p className={styles["muted"]}>
        Public credit:{" "}
        {myCredit && theirCredit
          ? isCreditedState(engagement)
            ? "shown on both public pages."
            : engagement.role === "requester"
              ? "both sides agreed; it appears once the work is accepted."
              : "both sides agreed; it appears once this is confirmed."
          : myCredit
            ? "you agreed; waiting on the other side."
            : "you haven’t agreed to show it."}
      </p>

      {error ? (
        <p role="alert" className={`${styles["notice"]} ${styles["error"]}`}>
          {error}
        </p>
      ) : null}

      {composer ? (
        <form
          className={styles["form"]}
          onSubmit={(event) => {
            event.preventDefault();
            submitComposer();
          }}
        >
          <label>
            {composer === "deliver"
              ? "What are you delivering?"
              : composer === "request_changes"
                ? "What should change?"
                : "Update"}
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1000}
              rows={3}
              required
            />
          </label>
          {composer !== "request_changes" ? (
            <label>
              Link (optional)
              <Input
                type="url"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="https://"
              />
            </label>
          ) : null}
          <div className={styles["actions"]}>
            <Button type="submit" size="sm" disabled={busy || !text.trim()}>
              {composer === "deliver"
                ? "Deliver for review"
                : composer === "request_changes"
                  ? "Send back"
                  : "Share update"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => setComposer(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles["actions"]}>
          {awaitingMe ? (
            <>
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  void send({ action: "confirm", note: "", showCredit: true })
                }
              >
                Confirm and allow public credit
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  void send({ action: "confirm", note: "", showCredit: false })
                }
              >
                Confirm privately
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void send({ action: "decline", note: "" })}
              >
                Decline
              </Button>
            </>
          ) : null}
          {actions.includes("withdraw") ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void send({ action: "withdraw", note: "" })}
            >
              Withdraw
            </Button>
          ) : null}
          {actions.includes("deliver") ? (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => setComposer("deliver")}
            >
              Deliver for review
            </Button>
          ) : null}
          {actions.includes("accept") ? (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void send({ action: "accept", note: "" })}
            >
              Accept the work
            </Button>
          ) : null}
          {actions.includes("request_changes") ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => setComposer("request_changes")}
            >
              Ask for changes
            </Button>
          ) : null}
          {actions.includes("update") ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => setComposer("update")}
            >
              Share an update
            </Button>
          ) : null}
          {engagement.state !== "proposed" ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void send({ action: "credit", show: !myCredit })}
            >
              {myCredit ? "Hide public credit" : "Allow public credit"}
            </Button>
          ) : null}
          {actions.includes("end") ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void send({ action: "end", note: "" })}
            >
              End
            </Button>
          ) : null}
        </div>
      )}
    </article>
  );
}
