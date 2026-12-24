"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { exchangeSchema, type Exchange, type OpenExchange } from "../contracts";
import { isClosed } from "../core";

import styles from "./AskAboutJob.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import {
  ClientRequestError,
  clientRequest,
} from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

const listSchema = z.object({ exchanges: z.array(exchangeSchema) });
const openedSchema = z.object({
  exchange: exchangeSchema,
  /** Asked with everyone else who wondered: Buffalo Projects puts it to the employer. */
  pooled: z.boolean().optional(),
});
const linkSchema = z.object({ url: z.string().url() });

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: BUFFALO_TIME_ZONE,
});

/** What the person already has going with this employer about this job. */
function standing(exchange: Exchange, employer: string): string {
  const latest = exchange.moves.at(-1);
  const when = latest ? DAY.format(new Date(latest.at)) : "";
  if (exchange.kind === "application") {
    return isClosed(exchange)
      ? `You heard back ${when}.`
      : `You applied ${DAY.format(new Date(exchange.createdAt))}.`;
  }
  if (latest?.did === "answered") {
    return `${employer} answered ${when}${latest.note ? `: ${latest.note}` : "."}`;
  }
  return `You asked ${DAY.format(new Date(exchange.createdAt))}. No answer yet.`;
}

/**
 * On a job page, for someone signed in: ask the employer whether the role is
 * still open, and note that you applied. Both land on your profile. When the
 * employer has a page here, the question joins everyone else's and is put to
 * them; otherwise the person gets a link to pass on themselves.
 * A signed-out visitor makes no request: the ask is the front door. They type
 * their email where the button was, and opening the link signs them in and
 * puts the same ask: pooled to the employer when they have a page here,
 * otherwise saved, with a link to send them.
 */
export function AskAboutJob({
  jobId,
  title,
  employer,
  organizationSlug,
}: {
  jobId: string;
  title: string;
  employer: string;
  organizationSlug?: string | undefined;
}) {
  const signedIn = useAuthStore((state) => Boolean(state.user));
  const [mine, setMine] = useState<readonly Exchange[] | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [pooledAsk, setPooledAsk] = useState(false);

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    let live = true;
    clientRequest<unknown>("/api/builder/exchanges", {
      cache: "no-store",
    }).then(
      (raw) => {
        const parsed = listSchema.safeParse(raw);
        if (live && parsed.success) {
          setMine(
            parsed.data.exchanges.filter(
              (exchange) => exchange.about?.jobId === jobId,
            ),
          );
        }
      },
      () => live && setMine([]),
    );
    return () => {
      live = false;
    };
  }, [signedIn, jobId]);

  if (!signedIn) {
    return (
      <div className={styles["door"]}>
        <EmailDoorField
          quiet
          fill
          actionLabel="Ask if it’s still open"
          submitLabel="Email me a link"
          intent={{
            kind: "jobAsk",
            payload: { jobId, title, employer, organizationSlug },
          }}
          sentNote={
            organizationSlug
              ? `Open the link and we’ll ask ${employer}, along with everyone else who wondered. Their answer lands on your profile.`
              : `Open the link and we’ll save your question to ${employer}, with a link you can send them. They answer on one screen, with no account.`
          }
        />
      </div>
    );
  }
  if (mine === null) {
    return null;
  }

  const asked = mine.find((exchange) => exchange.kind === "question");
  const applied = mine.find((exchange) => exchange.kind === "application");

  async function makeLink(exchangeId: string): Promise<string> {
    const made = linkSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/exchanges/${encodeURIComponent(exchangeId)}/link`,
        { method: "POST" },
      ),
    );
    return made.url;
  }

  /** An ask made while signed out, about an employer with no page here, has no link yet. */
  async function getLink(exchangeId: string) {
    setBusy(true);
    setFailed(null);
    try {
      setLink(await makeLink(exchangeId));
    } catch {
      setFailed("That didn’t go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function open(kind: "question" | "application") {
    const input: OpenExchange = {
      kind,
      subject: kind === "question" ? `Is ${title} still open?` : title,
      with: { kind: "organization", name: employer, organizationSlug },
      about: { jobId },
      sent: true,
    };
    setBusy(true);
    setFailed(null);
    try {
      const { exchange, pooled } = openedSchema.parse(
        await clientRequest<unknown>("/api/builder/exchanges", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        }),
      );
      setMine((current) => [...(current ?? []), exchange]);
      if (kind === "question" && pooled) {
        setPooledAsk(true);
      } else if (kind === "question") {
        setLink(await makeLink(exchange.id));
      }
    } catch (error) {
      setFailed(
        error instanceof ClientRequestError && error.status === 409
          ? error.message
          : "That didn’t go through. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles["block"]} aria-live="polite">
      {asked ? (
        <p className={styles["line"]}>{standing(asked, employer)}</p>
      ) : (
        <Button
          variant="surface"
          className={styles["act"]}
          disabled={busy}
          onClick={() => void open("question")}
        >
          Ask {employer} if it’s still open
        </Button>
      )}
      {asked &&
      !link &&
      !asked.with.organizationSlug &&
      asked.moves.at(-1)?.did !== "answered" ? (
        <Button
          variant="surface"
          className={styles["act"]}
          disabled={busy}
          onClick={() => void getLink(asked.id)}
        >
          Get a link to send {employer}
        </Button>
      ) : null}
      {pooledAsk ? (
        <p className={styles["line"]}>
          We’ll put it to {employer} along with everyone else who asked. Their
          answer lands on your profile.
        </p>
      ) : null}
      {link ? (
        <p className={styles["line"]}>
          Send {employer} this link. They answer on one screen, with no account,
          and the answer lands on your profile.
          <Input
            readOnly
            value={link}
            aria-label="Link to send"
            className={styles["link"]}
            onFocus={(event) => event.currentTarget.select()}
          />
        </p>
      ) : null}
      {applied ? (
        <p className={styles["line"]}>{standing(applied, employer)}</p>
      ) : (
        <Button
          variant="surface"
          className={styles["act"]}
          disabled={busy}
          onClick={() => void open("application")}
        >
          I applied
        </Button>
      )}
      {asked || applied ? (
        <p className={styles["line"]}>
          <Link href="/app">On your profile</Link>
        </p>
      ) : null}
      {failed ? (
        <p className={styles["line"]} role="alert">
          {failed}
        </p>
      ) : null}
    </div>
  );
}
