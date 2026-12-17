"use client";

import {
  HANDOFF_STATE_WORDS,
  type HandoffOutsideMove,
  type HandoffState,
} from "@buffalo/schema";
import { useCallback, useEffect, useState } from "react";

import { capital, doneWhenShort, SHORT_DAY } from "./handoffWords";
import { LinkBrand } from "./LinkBrand";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils";
import type { OutsideLinkRead } from "@/projectRecord/handoffStore";

/*
 * What someone outside a project was asked, opened from the private link
 * the asker passed on (12/17). No sign-in and nothing of the project: the
 * ask, its detail and address, what closes it, and its moves. One action
 * at a time: on it, a question, done with a link, or decline.
 */

type View =
  | { readonly status: "loading" }
  | { readonly status: "gone" }
  | { readonly status: "ready"; readonly handoff: OutsideLinkRead };

type Mode = "done" | "question" | "decline" | null;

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

const BY = { you: "You", source: "A source", asker: "" } as const;

export function OutsideHandoffScreen({ token }: { token: string }) {
  const [view, setView] = useState<View>({ status: "loading" });
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const path = `/api/handoffs/link/${encodeURIComponent(token)}`;

  const load = useCallback(async () => {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) {
      setView({ status: "gone" });
      return;
    }
    // SAFETY: our own route returns this shape.
    const body = (await response.json()) as { handoff: OutsideLinkRead };
    setView({ status: "ready", handoff: body.handoff });
  }, [path]);

  useEffect(() => {
    void load().catch(() => setView({ status: "gone" }));
  }, [load]);

  async function move(body: HandoffOutsideMove, done: string) {
    setBusy(true);
    setFailed(null);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      // SAFETY: our own route answers { handoff } or { error }; a body that
      // isn't JSON becomes {} and reads as a failure below.
      const answer = (await response.json().catch(() => ({}))) as {
        handoff?: OutsideLinkRead;
        error?: string;
      };
      if (!response.ok || !answer.handoff) {
        throw new Error(answer.error ?? "That didn’t go through.");
      }
      setView({ status: "ready", handoff: answer.handoff });
      setSaid(done);
      setMode(null);
      setText("");
      setLink("");
    } catch (error) {
      setFailed(
        error instanceof Error ? error.message : "That didn’t go through.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (view.status === "loading") {
    return (
      <div>
        <LinkBrand />
        <p className="text-body text-ink-2">Opening…</p>
      </div>
    );
  }
  if (view.status === "gone") {
    return (
      <div>
        <LinkBrand />
        <h1 className="text-page text-ink">This link isn’t open</h1>
        <p className="mt-3 text-read text-ink-2">
          It was mistyped, or whoever asked took it back.
        </p>
      </div>
    );
  }

  const { handoff } = view;
  const byName = (by: keyof typeof BY) =>
    by === "asker" ? handoff.askedBy : BY[by];

  return (
    <article>
      <LinkBrand />
      <p className="text-meta text-ink-2">
        <StatusWord status={TONE[handoff.state]}>
          {HANDOFF_STATE_WORDS[handoff.state]}
        </StatusWord>
      </p>
      <h1 className="mt-2 text-page text-ink">{handoff.ask}</h1>
      <dl className="mt-6 grid grid-cols-[7rem_minmax(0,1fr)] border-t border-line text-body">
        <dt className="border-b border-line py-2 pr-4 text-ink-3">Asked by</dt>
        <dd className="border-b border-line py-2 text-ink">
          {handoff.askedBy}
          <span className="text-ink-3">
            {" "}
            · {SHORT_DAY.format(new Date(handoff.createdAt))}
          </span>
        </dd>
        <dt className="border-b border-line py-2 pr-4 text-ink-3">For</dt>
        <dd className="border-b border-line py-2 text-ink">{handoff.name}</dd>
        <dt className="border-b border-line py-2 pr-4 text-ink-3">Done when</dt>
        <dd className="border-b border-line py-2 text-ink">
          {handoff.state === "completed"
            ? handoff.closedBy === "evidence"
              ? "A source showed it done"
              : "Marked done with a link"
            : handoff.closesWhen
              ? `${capital(doneWhenShort(handoff.closesWhen))}, or you mark it done with a link`
              : "You mark it done with a link"}
        </dd>
      </dl>
      {handoff.detail ? (
        <p className="mt-6 text-read whitespace-pre-line text-ink">
          {handoff.detail}
        </p>
      ) : null}
      {handoff.url ? (
        <p className="mt-2 text-body break-all">
          <a className="text-link" href={handoff.url} rel="noreferrer">
            {handoff.url}
          </a>
        </p>
      ) : null}

      {handoff.yours ? (
        <section aria-labelledby="act" className="mt-8">
          <h2 id="act" className="font-sans text-body font-medium text-ink">
            Your answer
          </h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {handoff.state === "submitted" ? (
              <Button
                disabled={busy}
                status={busy && mode === null ? "pending" : undefined}
                onClick={() =>
                  void move(
                    { state: "working" },
                    `${handoff.askedBy} sees you’re on it.`,
                  )
                }
              >
                I’m on it
              </Button>
            ) : null}
            <Button
              variant={handoff.state === "submitted" ? "outline" : undefined}
              disabled={busy}
              onClick={() => setMode("done")}
            >
              Mark done
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setMode("question")}
            >
              Ask a question
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setMode("decline")}
            >
              Decline
            </Button>
          </div>

          {mode === "done" ? (
            <form
              className="mt-6"
              onSubmit={(event) => {
                event.preventDefault();
                void move(
                  {
                    state: "completed",
                    artifacts: [{ url: link.trim() }],
                    message: text.trim() || undefined,
                  },
                  `Done. ${handoff.askedBy} sees it with your link.`,
                );
              }}
            >
              <Field.Root>
                <Field.Label>Link to what you did</Field.Label>
                <Input
                  type="url"
                  required
                  placeholder="https://"
                  value={link}
                  onChange={(event) => setLink(event.target.value)}
                />
              </Field.Root>
              <Field.Root className="mt-4">
                <Field.Label>Note (optional)</Field.Label>
                <Textarea
                  rows={2}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </Field.Root>
              <Button
                className="mt-4"
                type="submit"
                disabled={busy || !link.trim()}
                status={busy ? "pending" : undefined}
              >
                Mark done
              </Button>
            </form>
          ) : null}

          {mode === "question" || mode === "decline" ? (
            <form
              className="mt-6"
              onSubmit={(event) => {
                event.preventDefault();
                void move(
                  mode === "question"
                    ? { state: "input-required", message: text.trim() }
                    : {
                        state: "failed",
                        message: text.trim() || undefined,
                      },
                  mode === "question"
                    ? `Asked. Come back to this link for the answer.`
                    : "Declined.",
                );
              }}
            >
              <Field.Root>
                <Field.Label>
                  {mode === "question" ? "Your question" : "Why (optional)"}
                </Field.Label>
                <Textarea
                  rows={3}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </Field.Root>
              <Button
                className="mt-4"
                type="submit"
                variant={mode === "decline" ? "outline" : undefined}
                disabled={busy || (mode === "question" && !text.trim())}
                status={busy ? "pending" : undefined}
              >
                {mode === "question" ? "Send question" : "Decline"}
              </Button>
            </form>
          ) : null}
        </section>
      ) : null}

      {handoff.state === "input-required" ? (
        <p className="mt-6 text-body text-ink-2">
          Waiting on {handoff.askedBy} to answer. Come back to this link.
        </p>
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
            Links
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
          {[...handoff.history].reverse().map((step, index) => (
            <li
              key={`${step.at}-${index}`}
              className="border-t border-line py-3 text-body"
            >
              <p className="text-ink">
                {HANDOFF_STATE_WORDS[step.state]} · {byName(step.by)}
              </p>
              {step.message ? (
                <p className="mt-1 whitespace-pre-line text-ink-2">
                  {step.message}
                </p>
              ) : null}
              <p className="mt-1 text-meta text-ink-3">
                {WHEN.format(new Date(step.at))}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <p className="mt-8 border-t border-line pt-4 text-meta text-ink-2">
        Only you and whoever asked see this page. Nothing here is public, and
        you need no account.
      </p>
    </article>
  );
}
