"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import styles from "./Instrument.module.css";
import { Key } from "./parts";
import local from "./SharedProject.module.css";
import { addressLabel, sentOn } from "./sharedProjectWords";

import type { LinkView } from "@/exchanges/contracts";
import { geist, geistMono } from "@/fonts/geist";
import { cn } from "@/lib/utils";

const askedSchema = z.object({ url: z.string().url() });
const refusalSchema = z.object({ error: z.string() });

/** How long the page must be in front of someone before it counts as opened. */
const SEEN_AFTER_MS = 3000;

/**
 * What someone opens when a project is shared with them. No account and no
 * app around it: the project, who stands behind each line, and one field to
 * ask the sender something. It shows nothing else of the sender's.
 */
export function SharedProject({
  view,
  token,
}: {
  view: LinkView;
  token: string;
}) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // What this reader asked: the question and the link its answer appears at.
  const [asked, setAsked] = useState<{ question: string; url: string } | null>(
    () => {
      const latest = view.asked.at(-1);
      return latest
        ? {
            question: latest.question,
            url: new URL(latest.path, window.location.origin).href,
          }
        : null;
    },
  );
  const [askingMore, setAskingMore] = useState(false);
  const [wouldUse, setWouldUse] = useState(view.saidWouldUse);
  const [passing, setPassing] = useState(false);
  const [passTo, setPassTo] = useState("");
  const [passed, setPassed] = useState<{ to: string; url: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  function sayWouldUse() {
    setWouldUse(true);
    void fetch(`${base}/would-use`, { method: "POST" }).then(
      (response) => setWouldUse(response.ok),
      () => setWouldUse(false),
    );
  }

  async function passOn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`${base}/pass-on`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: passTo.trim() }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const refused = refusalSchema.safeParse(body);
        setProblem(
          refused.success
            ? refused.data.error
            : "Couldn’t make their link. Try again.",
        );
        return;
      }
      const { url } = askedSchema.parse(body);
      setPassed({ to: passTo.trim(), url });
      setPassing(false);
      setPassTo("");
      await navigator.clipboard.writeText(url).then(
        () => setCopied(true),
        () => setCopied(false),
      );
    } catch {
      setProblem("Couldn’t make their link. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const base = `/api/exchanges/${encodeURIComponent(token)}`;
  const sent = view.moves.find((move) => move.did === "sent");
  const project = view.project;
  const first = view.from.split(" ")[0] ?? view.from;

  useEffect(() => {
    if (view.ended) {
      return;
    }
    // Counted only once the page has been on screen: a scanner that fetches
    // the address and leaves is not a person reading it.
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        void fetch(`${base}/open`, { method: "POST" }).catch(() => undefined);
      }
    }, SEEN_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [base, view.ended]);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`${base}/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const refused = refusalSchema.safeParse(body);
        setProblem(
          refused.success
            ? refused.data.error
            : "Couldn’t send your question. Try again.",
        );
        return;
      }
      setAsked({ question: question.trim(), url: askedSchema.parse(body).url });
      setAskingMore(false);
      setQuestion("");
    } catch {
      setProblem("Couldn’t send your question. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (view.ended) {
    return (
      <div className={cn(styles["screen"], geist.variable, geistMono.variable)}>
        <div className={cn(local["page"], local["ended"])}>
          <h1 className={styles["statement"]}>
            {view.from} stopped sharing this.
          </h1>
          <p className={styles["muted"]}>
            {view.ended === "expired"
              ? "The link ran out. Ask for a new one if you still want to see it."
              : "Ask them for a new link if you still want to see it."}
          </p>
        </div>
      </div>
    );
  }

  const where = project?.openUrl ? addressLabel(project.openUrl) : null;
  const showForm = view.canAsk && (!asked || askingMore);

  return (
    <div className={cn(styles["screen"], geist.variable, geistMono.variable)}>
      <div className={local["page"]}>
        <header className={local["head"]}>
          <p className={local["from"]}>
            {view.from} sent you this
            {sent ? (
              <>
                {" · "}
                <time dateTime={sent.at}>{sentOn(sent.at)}</time>
              </>
            ) : null}
          </p>
          <h1 className={local["name"]}>{project?.name ?? view.subject}</h1>
          {project?.sub ? (
            <p className={cn(styles["statement"], styles["muted"])}>
              {project.sub}
            </p>
          ) : null}
          {view.note ? (
            <p className={cn(styles["lead"], local["note"])}>“{view.note}”</p>
          ) : null}
        </header>

        {project?.picture ? (
          <ProjectPicture src={`${base}/picture`} name={project.name} />
        ) : null}

        {project?.openUrl && where ? (
          <div className={local["address"]}>
            <a
              href={project.openUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(styles["primary"], local["open"])}
            >
              Open
              <span className={styles["srOnly"]}> {where} in a new tab</span>
            </a>
            <span className={cn(styles["mono"], local["where"])}>{where}</span>
          </div>
        ) : null}

        {project && project.facts.length > 0 ? (
          <section className={local["part"]}>
            <h2 className={cn(styles["label"], styles["muted"])}>
              What stands behind it
            </h2>
            <ul className={local["evidence"]}>
              {project.facts.map((fact) => (
                <li key={fact.says}>
                  <span>{fact.says}</span>
                  <span className={styles["mono"]}>{fact.behind}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {asked && !askingMore ? (
          <section className={local["part"]}>
            <p className={styles["muted"]}>You asked {first}</p>
            <p className={cn(styles["lead"], local["question"])}>
              “{asked.question}”
            </p>
            <p className={styles["muted"]}>
              Keep this link. {first}’s answer appears there.
            </p>
            <span className={cn(styles["well"], local["copyField"])}>
              <input
                readOnly
                value={asked.url}
                aria-label="Your link to the answer"
                className={styles["linkField"]}
                onFocus={(event) => event.currentTarget.select()}
              />
            </span>
            {view.canAsk ? (
              <div className={styles["actions"]}>
                <button
                  type="button"
                  className={styles["quiet"]}
                  onClick={() => setAskingMore(true)}
                >
                  Ask something else
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {showForm ? (
          <form className={local["part"]} onSubmit={(event) => void ask(event)}>
            <label className={styles["field"]}>
              <input
                required
                maxLength={300}
                placeholder={`Ask ${first} something`}
                aria-label={`Ask ${first} something`}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <Key>↵</Key>
            </label>
            <div className={styles["actions"]}>
              <button
                type="submit"
                className={styles["quiet"]}
                disabled={busy || !question.trim()}
              >
                {busy ? "Asking" : "Ask"}
              </button>
              {problem ? (
                <span className={styles["mono"]} role="alert">
                  {problem}
                </span>
              ) : null}
            </div>
          </form>
        ) : null}

        {view.canAsk ? (
          <div className={local["part"]}>
            <div className={styles["actions"]}>
              {wouldUse ? (
                <span className={`${styles["done"]} ${styles["swap"]}`}>
                  {first} knows you’d use this
                </span>
              ) : (
                <button
                  type="button"
                  className={styles["quiet"]}
                  onClick={sayWouldUse}
                >
                  I’d use this
                </button>
              )}
              {view.canPassOn && !passing ? (
                <button
                  type="button"
                  className={styles["quiet"]}
                  onClick={() => setPassing(true)}
                >
                  Pass it on
                </button>
              ) : null}
            </div>
            {passing ? (
              <form
                className={`${local["part"]} ${styles["swap"]}`}
                onSubmit={(event) => void passOn(event)}
              >
                <label className={styles["field"]}>
                  <input
                    required
                    maxLength={160}
                    autoComplete="off"
                    placeholder="Who should see it? Their name"
                    aria-label="Who should see it"
                    value={passTo}
                    onChange={(event) => setPassTo(event.target.value)}
                  />
                  <Key>↵</Key>
                </label>
                <span className={styles["mono"]}>
                  they get their own link · {first} sees that you passed it on
                </span>
              </form>
            ) : null}
            {passed ? (
              <div className={`${local["part"]} ${styles["swap"]}`}>
                <p className={styles["lead"]}>
                  {copied ? "Copied. " : ""}Send {passed.to} this link.
                </p>
                <span className={cn(styles["well"], local["copyField"])}>
                  <input
                    readOnly
                    value={passed.url}
                    aria-label={`Link for ${passed.to}`}
                    className={styles["linkField"]}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        <p className={cn(styles["mono"], local["note"])}>
          No account needed · {first} sees when you open this
        </p>
      </div>
    </div>
  );
}

/** The project's picture; gone entirely if it won't load. */
function ProjectPicture({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : (
    <img
      className={local["picture"]}
      src={src}
      alt={`${name}, as its page shows it`}
      onError={() => setFailed(true)}
    />
  );
}
