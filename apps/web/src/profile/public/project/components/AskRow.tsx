"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import styles from "../ProjectPage.module.css";

import { valueOf } from "@/building/ui/Fields";
import { Link } from "@/components/common/Link";
import { DetailRow, DetailWord } from "@/components/patterns/Detail";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import type { ResponseView } from "@/exchanges/projectContracts";
import { readMyResponse, runResponse } from "@/exchanges/ui/responseClient";
import type { PublicAsk } from "@/projectAsks/core";
import { publicAskState } from "@/projectAsks/ui/askWords";
import { AskTakePartForm } from "@/projectEngagements/ui/AskTakePartForm";
import { useAuthStore } from "@/stores/authStore";

/**
 * One ask as a row of the project's asks: a mark for where it stands, its
 * title, and whether it needs or offers and until when. Pressing it opens
 * the owner's words and the way to answer in place under it. An ask that
 * ended stays, saying how.
 */
export function AskRow({
  ask,
  makerName,
  focused = false,
}: {
  ask: PublicAsk;
  /** Who reads an answer: the project's maker. */
  makerName: string;
  /** The page was opened for this ask: it starts open. */
  focused?: boolean;
}) {
  const open = ask.status === "open";
  const [expanded, setExpanded] = useState(focused);
  // Opened by a press, focus follows into the answer; opened by the page's
  // address, it waits for the reader, unless the address ends in #respond
  // (the Respond button, an email, an agent's link), which asked for the answer.
  const [pressed, setPressed] = useState(
    () =>
      focused &&
      typeof window !== "undefined" &&
      window.location.hash === "#respond",
  );
  const { word, tone } = publicAskState(ask);
  const bodyId = useId();

  return (
    <DetailRow
      id={`ask-${ask.id}`}
      state={open ? "open" : ask.status === "resolved" ? "done" : "ended"}
      title={ask.title}
      open={expanded}
      controls={bodyId}
      onToggle={() => {
        setPressed(!expanded);
        setExpanded(!expanded);
      }}
      meta={
        <>
          <span>{ask.kind === "need" ? "Needs" : "Offers"}</span>
          <DetailWord
            tone={tone === "open" ? "live" : tone === "good" ? "good" : "quiet"}
          >
            {word}
          </DetailWord>
        </>
      }
    >
      {expanded ? (
        <div className={styles["askBody"]}>
          <p className={styles["askText"]}>{ask.text}</p>
          <p className={styles["askFacts"]}>
            <span>For {ask.reach ?? "anyone"}</span>
            <Link href={`/asks/${ask.id}`}>Its own link</Link>
          </p>
          {ask.resolution ? (
            <p className={styles["askText"]}>How it ended: {ask.resolution}</p>
          ) : null}
          {open ? (
            <AskAnswer
              askId={ask.id}
              makerName={makerName}
              takeFocus={pressed}
              anchor={focused}
            />
          ) : null}
        </div>
      ) : null}
    </DetailRow>
  );
}

const SAID: Record<ResponseView["status"], string> = {
  sent: "Sent. Their reply shows here.",
  replied: "They replied.",
  closed: "Closed without a reply.",
  withdrawn: "You took this back.",
};

/**
 * Answering an ask: a private note to the people who run the project. It
 * grants nothing and credits nobody; asking to be credited is its own step.
 */
function AskAnswer({
  askId,
  makerName,
  takeFocus,
  anchor,
}: {
  askId: string;
  makerName: string;
  /** Move focus into the answer once it can be typed in. */
  takeFocus: boolean;
  /** The ask this page was opened for: its answer is what #respond names. */
  anchor: boolean;
}) {
  const initialize = useAuthStore((state) => state.initialize);
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const [mine, setMine] = useState<ResponseView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crediting, setCrediting] = useState(false);
  const nameId = useId();
  const messageId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const uid = user?.uid ?? null;
  const load = useCallback(async () => {
    if (!uid) {
      return;
    }
    try {
      const found = await readMyResponse(askId);
      setMine(found);
      if (found?.news) {
        // Looking at a reply is what makes it no longer news.
        await runResponse(
          { action: "seen", id: found.id },
          "Couldn’t mark it read.",
        ).catch(() => undefined);
      }
    } catch {
      setError("Couldn’t load what you sent. Reload to try again.");
    }
  }, [askId, uid]);
  useEffect(() => {
    void load();
  }, [load]);

  async function act(run: () => Promise<ResponseView>) {
    setBusy(true);
    setError(null);
    try {
      setMine(await run());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "That didn’t go through. Nothing changed.",
      );
    } finally {
      setBusy(false);
    }
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void act(() =>
      runResponse(
        {
          action: "respond",
          askId,
          senderName: valueOf(form, "name"),
          message: valueOf(form, "message"),
          shareWithProjectOwner: true,
        },
        "Your answer could not be sent",
      ),
    );
  }

  // The button that opened the answer is gone; focus goes to the first
  // thing to type in, or the answer itself until sign-in is known.
  useEffect(() => {
    if (!takeFocus || !panel.current) {
      return;
    }
    const field = panel.current.querySelector<HTMLElement>(
      "textarea, input:not([type=hidden])",
    );
    (field ?? panel.current).focus();
  }, [takeFocus, initialized, user]);

  const firstName = makerName.split(/\s+/u)[0] ?? makerName;
  const live = mine && mine.status !== "withdrawn" ? mine : null;

  return (
    <div
      className={styles["answer"]}
      ref={panel}
      tabIndex={-1}
      id={anchor ? "respond" : undefined}
    >
      <p className={styles["answerTo"]}>
        To <strong>{makerName}</strong> and the people who run this project
      </p>

      {!initialized ? (
        <p className={styles["said"]} role="status">
          Checking whether you’re signed in
        </p>
      ) : !user ? (
        <>
          <p className={styles["said"]}>
            Answers come from a signed-in account, so {firstName} knows who is
            offering.
          </p>
          <EmailDoorField
            startOpen
            actionLabel="Sign in to answer"
            returnTo={`/asks/${askId}`}
            sentNote="Open the link and you land back on this ask, ready to answer."
          />
        </>
      ) : live ? (
        <div role="status" className={styles["form"]}>
          <p className={styles["said"]}>{SAID[live.status]}</p>
          <p className={styles["said"]}>
            <strong>You:</strong> {live.message}
          </p>
          {live.reply ? (
            <p className={styles["said"]}>
              <strong>{firstName}:</strong> {live.reply}
            </p>
          ) : null}
          {live.status === "sent" ? (
            <div className={styles["actions"]}>
              <Button
                variant="secondary"
                size="sm"
                status={busy ? "pending" : "idle"}
                onClick={() =>
                  void act(() =>
                    runResponse(
                      { action: "withdraw", id: live.id },
                      "That didn’t go through. Nothing changed.",
                    ),
                  )
                }
              >
                Take it back
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <form className={styles["form"]} onSubmit={send}>
          <div>
            <label className={styles["fieldLabel"]} htmlFor={nameId}>
              Your name
            </label>
            <Input
              id={nameId}
              name="name"
              required
              maxLength={100}
              defaultValue={user.displayName ?? ""}
              autoComplete="name"
            />
          </div>
          <div>
            <label className={styles["fieldLabel"]} htmlFor={messageId}>
              How you can help
            </label>
            <Textarea
              id={messageId}
              name="message"
              required
              rows={4}
              maxLength={2000}
            />
          </div>
          <div className={styles["actions"]}>
            <p className={styles["fine"]}>
              Only {firstName} and the people who run this project read it. It
              grants no access and sends no email.
            </p>
            <Button type="submit" status={busy ? "pending" : "idle"}>
              Send to {firstName}
            </Button>
          </div>
        </form>
      )}
      {error ? (
        <p className={styles["alert"]} role="alert">
          {error}
        </p>
      ) : null}
      {user ? (
        crediting ? (
          <AskTakePartForm askId={askId} />
        ) : (
          <p className={styles["said"]}>
            Already took part?{" "}
            <Button variant="link" size="sm" onClick={() => setCrediting(true)}>
              Ask {firstName} to credit you
            </Button>
          </p>
        )
      ) : null}
    </div>
  );
}
