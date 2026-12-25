"use client";

import {
  HANDOFF_LIMITS,
  HANDOFF_STATE_WORDS,
  handoffStateWords,
  type HandoffState,
  type HandoffUpdate,
} from "@buffalo/schema";
import { useCallback, useEffect, useState } from "react";

import {
  actorName,
  capital,
  closedOf,
  daysSince,
  doneWhenShort,
  moveNote,
  partyName,
  partyNote,
  ruleLine,
  SHORT_DAY,
  useReadWhileOpen,
  waitedWords,
  whoseMove,
} from "./handoffWords";
import { LinkBrand } from "./LinkBrand";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { Textarea } from "@/components/ui/Textarea";
import { CheckCircle, UserCheck } from "@/icons";
import { cn } from "@/lib/utils";
import type { People } from "@/projectRecord/contracts";
import type { HandoffRead } from "@/projectRecord/handoffStore";
import {
  authorizedRequest,
  ClientRequestError,
} from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { dayWords } from "@/time/buffaloDate";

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

  // A source can close it while it's on screen: read again now and then.
  useReadWhileOpen(
    load,
    view.status === "ready" &&
      view.handoff.turn !== "done" &&
      Boolean(view.handoff.closesWhen),
  );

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

  const uid = user?.uid ?? null;
  const closed = closedOf(handoff, people);
  const open = handoff.turn !== "done";
  const asker = handoff.from.kind === "person" && handoff.from.id === uid;
  const doer = handoff.to.kind === "person" && handoff.to.id === uid;
  const { checkIn } = handoff;
  const suggested = checkIn?.accepted === false;
  const own = asker && doer;
  const toNote = partyNote(handoff.to, people);
  const rule = ruleLine(handoff);
  const patch = (update: HandoffUpdate, done: string) =>
    void send(
      `/api/projects/${encodeURIComponent(handoff.projectId)}/handoffs/${encodeURIComponent(handoff.id)}`,
      { method: "PATCH", body: JSON.stringify(update) },
      done,
    );

  return (
    <article>
      <LinkBrand />
      <p className="text-meta text-ink-2">
        {handoff.projectName} ·{" "}
        <StatusWord status={TONE[handoff.state]}>
          {handoffStateWords(handoff)}
        </StatusWord>
      </p>
      <h1 className="mt-2 text-page text-ink">{handoff.ask}</h1>
      {rule ? <p className="mt-2 text-body text-ink-2">{rule}</p> : null}
      {checkIn ? (
        <p className="mt-2 text-body text-ink-2">
          {suggested && open
            ? `Suggested from the ${dayWords(checkIn.on)} check-in. Nobody else on the project sees it unless it’s accepted.`
            : `From the ${dayWords(checkIn.on)} check-in.`}
        </p>
      ) : null}
      <dl className="mt-6 grid grid-cols-[7rem_minmax(0,1fr)] border-t border-line text-body">
        <dt className="border-b border-line py-2 pr-4 text-ink-3">
          Whose move
        </dt>
        <dd className="border-b border-line py-2 text-ink">
          <span className="font-medium">{whoseMove(handoff, people)}</span>
          {open ? (
            <span className="text-ink-3">
              {" "}
              · waited {waitedWords(daysSince(handoff.updatedAt, at))}
            </span>
          ) : null}
        </dd>
        <dt className="border-b border-line py-2 pr-4 text-ink-3">
          {own ? "For" : "Handed"}
        </dt>
        <dd className="border-b border-line py-2 text-ink">
          {own ? "You" : handedWords(handoff, people)}
          {toNote ? <span className="text-ink-3"> ({toNote})</span> : null}
          <span className="text-ink-3">
            {" "}
            · {SHORT_DAY.format(new Date(handoff.createdAt))}
          </span>
        </dd>
        {checkIn?.by ? (
          <>
            <dt className="border-b border-line py-2 pr-4 text-ink-3">By</dt>
            <dd className="border-b border-line py-2 text-ink">
              {dayWords(checkIn.by)}
            </dd>
          </>
        ) : null}
        <dt className="border-b border-line py-2 pr-4 text-ink-3">Done when</dt>
        <dd className="border-b border-line py-2 text-ink">
          {handoff.closesWhen
            ? capital(doneWhenShort(handoff.closesWhen))
            : !checkIn
              ? "Who asked accepts it"
              : doer
                ? "You mark it done"
                : "Whoever has it marks it done"}
        </dd>
      </dl>
      {closed?.by === "evidence" ? (
        <p className="mt-4 flex items-start gap-2 text-body text-ink">
          <CheckCircle
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>
            Closed by{" "}
            {closed.url ? (
              <a className="text-link" href={closed.url} rel="noreferrer">
                {closed.title}
              </a>
            ) : (
              <span className="font-medium">{closed.title}</span>
            )}{" "}
            <span className="text-ink-3">
              · {SHORT_DAY.format(new Date(closed.at))} · from the project’s own
              source
            </span>
          </span>
        </p>
      ) : closed ? (
        <p className="mt-4 flex items-start gap-2 text-body text-ink-2">
          <UserCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            {closed.verb} {closed.who}
            <span className="text-ink-3">
              {" "}
              · {SHORT_DAY.format(new Date(closed.at))}
            </span>
          </span>
        </p>
      ) : null}
      {handoff.detail ? (
        <p className="mt-6 text-read whitespace-pre-line text-ink">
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

      {suggested && doer && open ? (
        <Suggested
          key={handoff.updatedAt}
          ask={handoff.ask}
          busy={busy}
          onMove={patch}
        />
      ) : null}
      {suggested && !doer && open && sentBy(handoff, uid) ? (
        <Button
          className="mt-6"
          variant="outline"
          disabled={busy}
          onClick={() => patch({ state: "canceled" }, "Taken back.")}
        >
          Take it back
        </Button>
      ) : null}
      {!suggested &&
      open &&
      (asker || doer) &&
      consent?.status !== "pending" ? (
        <div className="mt-6 flex flex-wrap gap-3">
          {doer && handoff.state === "submitted" ? (
            <Button
              disabled={busy}
              onClick={() => patch({ state: "working" }, "You’re on it.")}
            >
              I’m on it
            </Button>
          ) : null}
          {doer && handoff.state !== "input-required" ? (
            <Button
              variant={handoff.state === "submitted" ? "outline" : undefined}
              disabled={busy}
              onClick={() => patch({ state: "completed" }, "Marked done.")}
            >
              Mark done
            </Button>
          ) : null}
          {asker && !doer ? (
            <Button
              variant={handoff.closesWhen ? "outline" : undefined}
              disabled={busy}
              onClick={() => patch({ state: "completed" }, "Accepted.")}
            >
              Accept as done
            </Button>
          ) : null}
          {asker ? (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => patch({ state: "canceled" }, "Canceled.")}
            >
              Cancel it
            </Button>
          ) : null}
        </div>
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
              <MoveNote note={moveNote(move, handoff)} />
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

type Update = Pick<HandoffUpdate, "state" | "ask">;

/** Whether this person, or an agent of theirs, handed it over. */
function sentBy({ from }: Pick<HandoffRead, "from">, uid: string | null) {
  return (
    (from.kind === "person" && from.id === uid) ||
    (from.kind === "agent" && from.holderId === uid)
  );
}

function handedWords(
  { from, to }: Pick<HandoffRead, "from" | "to">,
  people: People,
) {
  return `${partyName(from, people)} to ${partyName(to, people)}`;
}

/** A next step from a check-in, for you to accept in your own words or drop. */
function Suggested({
  ask,
  busy,
  onMove,
}: {
  ask: string;
  busy: boolean;
  onMove: (update: Update, done: string) => void;
}) {
  const [words, setWords] = useState(ask);
  const yours = words.trim();
  const accept = (state: "working" | "completed", done: string) =>
    onMove({ state, ...(yours !== ask && { ask: yours }) }, done);
  return (
    <form
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        accept("working", "Accepted. It’s in your open work.");
      }}
    >
      <Field.Root>
        <Field.Label>Next step, in your words</Field.Label>
        <Input
          value={words}
          maxLength={HANDOFF_LIMITS.ask}
          onChange={(event) => setWords(event.target.value)}
        />
      </Field.Root>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" disabled={busy || !yours}>
          Accept
        </Button>
        <Button
          variant="outline"
          disabled={busy || !yours}
          onClick={() => accept("completed", "Marked done.")}
        >
          Already done
        </Button>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => onMove({ state: "failed" }, "Dropped.")}
        >
          Drop it
        </Button>
      </div>
    </form>
  );
}

function MoveNote({ note }: { note: ReturnType<typeof moveNote> }) {
  if (!note) {
    return null;
  }
  if (note.kind === "words") {
    return <p className="mt-1 whitespace-pre-line text-ink-2">{note.words}</p>;
  }
  return (
    <p className="mt-1 text-ink-2">
      Closed by{" "}
      {note.url ? (
        <a className="text-link" href={note.url} rel="noreferrer">
          {note.title}
        </a>
      ) : (
        <span className="text-ink">{note.title}</span>
      )}
    </p>
  );
}
