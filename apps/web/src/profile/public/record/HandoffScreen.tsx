"use client";

import {
  HANDOFF_STATE_WORDS,
  type Actor,
  type HandoffPartyView,
  type HandoffState,
} from "@buffalo/schema";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { Textarea } from "@/components/ui/Textarea";
import {
  authorizedRequest,
  ClientRequestError,
} from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import type { People } from "@/projectRecord/contracts";
import type { HandoffRead } from "@/projectRecord/handoffStore";
import { useAuthStore } from "@/stores/authStore";

/*
 * One handoff, as a person opens it from the link an agent gave them: what
 * is asked, the one step waiting on their approval or answer, and every move.
 * Approving is one tap and is recorded as the signed-in person.
 */

type Loaded = HandoffRead & {
  readonly canApprove: boolean;
  readonly people: People;
};

type View =
  | { readonly status: "loading" }
  | { readonly status: "signed-out" }
  | { readonly status: "gone" }
  | { readonly status: "ready"; readonly handoff: Loaded; readonly at: Date };

const TONE: Readonly<Record<HandoffState, TelemetryTone>> = {
  submitted: "queued",
  working: "building",
  "input-required": "building",
  completed: "done",
  failed: "failed",
  canceled: "idle",
};

function partyName(party: HandoffPartyView, people: People): string {
  if (party.kind === "outside") {
    return `${party.name} (outside the team)`;
  }
  if (party.kind === "person") {
    return people[party.id]?.name ?? "Someone";
  }
  return `${party.label}, ${people[party.holderId]?.name ?? "someone"}’s agent`;
}

function actorName(actor: Actor, people: People): string {
  if (actor.kind === "person") {
    return people[actor.id]?.name ?? "Someone";
  }
  if (actor.kind === "agent") {
    return `${actor.label} (agent)`;
  }
  return "Buffalo Projects";
}

const WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function HandoffScreen({ handoffId }: { handoffId: string }) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  const [view, setView] = useState<View>({ status: "loading" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await authorizedRequest(
        `/api/handoffs/${encodeURIComponent(handoffId)}`,
      );
      // SAFETY: our own route returns this shape.
      const body = (await response.json()) as { handoff: Loaded };
      setView({ status: "ready", handoff: body.handoff, at: new Date() });
    } catch (error) {
      setView(
        error instanceof ClientRequestError && error.status === 401
          ? { status: "signed-out" }
          : { status: "gone" },
      );
    }
  }, [handoffId]);

  // A link page carries no site shell, so nothing else starts sign-in.
  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!initialized) {
      return;
    }
    if (!user) {
      setView({ status: "signed-out" });
      return;
    }
    void load();
  }, [initialized, user, load]);

  async function send(path: string, init: RequestInit, done: string) {
    setBusy(true);
    setFailed(null);
    try {
      await authorizedRequest(path, {
        ...init,
        headers: { "content-type": "application/json" },
      });
      setSaid(done);
      setNote("");
      await load();
    } catch (error) {
      setFailed(
        error instanceof Error ? error.message : "That didn’t go through.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (view.status === "loading") {
    return <p className="text-body text-ink-2">Opening the handoff…</p>;
  }
  if (view.status === "signed-out") {
    return (
      <div>
        <h1 className="text-title text-ink">Sign in to see this handoff</h1>
        <p className="mt-3 text-body text-ink-2">
          Only the people on its project can read it, and only you can approve
          what it asks of you.
        </p>
        <a
          className="mt-6 inline-block text-body font-medium text-link"
          href={`/signin?redirect=${encodeURIComponent(`/h/${handoffId}`)}`}
        >
          Sign in
        </a>
      </div>
    );
  }
  if (view.status === "gone") {
    return (
      <div>
        <h1 className="text-title text-ink">This handoff isn’t open to you</h1>
        <p className="mt-3 text-body text-ink-2">
          It was deleted, or you are no longer on its project.
        </p>
      </div>
    );
  }

  const { handoff, at } = view;
  const people = handoff.people;
  const consent = handoff.consent;
  const last = handoff.history.at(-1);
  const answersQuestion =
    handoff.turn === "yours" &&
    handoff.state === "input-required" &&
    consent?.status !== "pending";
  const agent = handoff.to.kind === "agent" ? handoff.to.label : "The agent";

  return (
    <article>
      <p className="text-meta text-ink-2">
        {handoff.projectName} ·{" "}
        <StatusWord status={TONE[handoff.state]}>
          {HANDOFF_STATE_WORDS[handoff.state]}
        </StatusWord>
      </p>
      <h1 className="mt-2 text-title text-ink">{handoff.ask}</h1>
      <p className="mt-2 text-body text-ink-2">
        {partyName(handoff.from, people)} handed this to{" "}
        {partyName(handoff.to, people)}.
      </p>
      {handoff.detail ? (
        <p className="mt-4 text-body whitespace-pre-line text-ink">
          {handoff.detail}
        </p>
      ) : null}
      {handoff.url ? (
        <p className="mt-2 text-body">
          <a className="text-link" href={handoff.url} rel="noreferrer">
            {handoff.url}
          </a>
        </p>
      ) : null}

      {handoff.canApprove && consent ? (
        <section
          aria-labelledby="approve"
          className="mt-8 border-t border-line pt-6"
        >
          <h2 id="approve" className="font-sans text-body font-medium text-ink">
            {agent} asks your approval to
          </h2>
          <p className="mt-2 text-lede text-ink">{consent.ask}</p>
          <Field.Root className="mt-4">
            <Field.Label>Note for the agent (optional)</Field.Label>
            <Input
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field.Root>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              disabled={busy}
              status={busy ? "pending" : undefined}
              onClick={() =>
                void send(
                  `/api/handoffs/${encodeURIComponent(handoff.id)}/consent`,
                  {
                    method: "POST",
                    body: JSON.stringify({
                      approve: true,
                      note: note.trim() || undefined,
                    }),
                  },
                  `Approved. ${agent} sees it the next time it checks.`,
                )
              }
            >
              Approve
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void send(
                  `/api/handoffs/${encodeURIComponent(handoff.id)}/consent`,
                  {
                    method: "POST",
                    body: JSON.stringify({
                      approve: false,
                      note: note.trim() || undefined,
                    }),
                  },
                  `Declined. ${agent} sees it the next time it checks.`,
                )
              }
            >
              Decline
            </Button>
          </div>
        </section>
      ) : null}

      {answersQuestion ? (
        <section
          aria-labelledby="answer"
          className="mt-8 border-t border-line pt-6"
        >
          <h2 id="answer" className="font-sans text-body font-medium text-ink">
            It asks
          </h2>
          <p className="mt-2 text-lede text-ink">
            {last?.message ?? "A question for you"}
          </p>
          <Field.Root className="mt-4">
            <Field.Label>Your answer</Field.Label>
            <Textarea
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field.Root>
          <Button
            className="mt-4"
            disabled={busy || !note.trim()}
            status={busy ? "pending" : undefined}
            onClick={() =>
              void send(
                `/api/projects/${encodeURIComponent(handoff.projectId)}/handoffs/${encodeURIComponent(handoff.id)}`,
                {
                  method: "PATCH",
                  body: JSON.stringify({
                    state: "working",
                    message: note.trim(),
                  }),
                },
                "Answered.",
              )
            }
          >
            Send answer
          </Button>
        </section>
      ) : null}

      {said || failed ? (
        <p
          role={failed ? "alert" : "status"}
          className={cn(
            "mt-4 text-body",
            failed ? "text-error-ink" : "text-ink",
          )}
        >
          {failed ?? said}
        </p>
      ) : null}

      {handoff.artifacts.length ? (
        <section aria-labelledby="made" className="mt-8">
          <h2 id="made" className="font-sans text-body font-medium text-ink">
            What’s ready
          </h2>
          <ul className="mt-2">
            {handoff.artifacts.map((artifact) => (
              <li key={artifact.url} className="mt-1 text-body break-all">
                <a className="text-link" href={artifact.url} rel="noreferrer">
                  {artifact.name ?? artifact.url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="moves" className="mt-8">
        <h2 id="moves" className="font-sans text-body font-medium text-ink">
          Every move
        </h2>
        <ol className="mt-2">
          {[...handoff.history].reverse().map((move, index) => (
            <li
              key={`${move.at}-${index}`}
              className="border-t border-line py-3 text-body"
            >
              <p className="text-ink">
                {HANDOFF_STATE_WORDS[move.state]} · {actorName(move.by, people)}
              </p>
              {move.message ? (
                <p className="mt-1 whitespace-pre-line text-ink-2">
                  {move.message}
                </p>
              ) : null}
              <p className="mt-1 text-meta text-ink-3">
                {WHEN.format(new Date(move.at))}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <p className="mt-6 text-meta text-ink-3">
        From this handoff’s history · checked {WHEN.format(at)}
      </p>
    </article>
  );
}
