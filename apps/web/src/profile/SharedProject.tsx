"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";

import styles from "./Instrument.module.css";
import { initials } from "./modelShared";
import { Line } from "./OfferingComposer";
import local from "./SharedProject.module.css";
import { addressLabel, firstOf, sentOn } from "./sharedProjectWords";

import { FormPage } from "@/components/patterns/FormPage";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import type { LinkView } from "@/exchanges/contracts";
import { cn } from "@/lib/utils";

const askedSchema = z.object({ url: z.string().url() });
const refusalSchema = z.object({ error: z.string() });

/** How long the page must be in front of someone before it counts as opened. */
const SEEN_AFTER_MS = 3000;

/**
 * What someone opens when a project is shared with them. No account and no
 * app around it. Read top to bottom: who sent it and what they said, the
 * project and the one move that opens it, what stands behind it, then a way
 * to answer the sender. It shows nothing else of the sender's.
 */
export function SharedProject({
  view,
  token,
}: {
  view: LinkView;
  token: string;
}) {
  const base = `/api/exchanges/${encodeURIComponent(token)}`;
  const sent = view.moves.find((move) => move.did === "sent");
  const project = view.project;
  const first = firstOf(view.from) || view.from;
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

  function sayWouldUse() {
    setWouldUse(true);
    void fetch(`${base}/would-use`, { method: "POST" }).then(
      (response) => setWouldUse(response.ok),
      () => setWouldUse(false),
    );
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim()) {
      setProblem(`Write what you’d like to ask ${first}.`);
      return;
    }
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
      <FormPage variant="band" align="top" maxWidth={600}>
        <div
          className={cn(styles["screen"], local["screen"])}
          data-instrument=""
        >
          <div className={cn(local["page"], local["ended"])}>
            <h1 className={local["endedTitle"]}>
              {view.from} stopped sharing this.
            </h1>
            <p className={local["sub"]}>
              {view.ended === "expired"
                ? "The link ran out. Ask them for a new one if you still want to see it."
                : "Ask them for a new link if you still want to see it."}
            </p>
          </div>
        </div>
      </FormPage>
    );
  }

  const where = project?.openUrl ? addressLabel(project.openUrl) : null;
  const opens = Boolean(project?.openUrl && where);
  const showForm = view.canAsk && (!asked || askingMore);

  return (
    <FormPage variant="band" align="top" maxWidth={600}>
      <div className={cn(styles["screen"], local["screen"])} data-instrument="">
        <div className={local["page"]}>
          <div className={local["message"]}>
            <div className={local["from"]}>
              <Face
                person={{
                  name: view.from,
                  initials: initials(view.from),
                  photo: null,
                }}
                size={44}
              />
              <p className={local["fromWords"]}>
                <span className={local["sender"]}>{view.from}</span> sent you a
                project
                {sent ? (
                  <span className={local["when"]}>
                    <time dateTime={sent.at}>{sentOn(sent.at)}</time>
                  </span>
                ) : null}
              </p>
            </div>

            {view.note ? (
              <blockquote className={local["note"]}>
                <p>{view.note}</p>
              </blockquote>
            ) : null}
          </div>

          <article className={local["project"]}>
            <header className={local["head"]}>
              <h1 className={local["name"]}>{project?.name ?? view.subject}</h1>
              {project?.sub ? (
                <p className={local["sub"]}>{project.sub}</p>
              ) : null}
            </header>
            {project?.picture ? (
              <ProjectPicture src={`${base}/picture`} name={project.name} />
            ) : null}
            {opens && project?.openUrl ? (
              <div className={local["open"]}>
                <a
                  href={project.openUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(styles["primary"], local["openMove"])}
                >
                  Open {project.name}
                  <Icon name="external" size={14} />
                  <span className={styles["srOnly"]}> in a new tab</span>
                </a>
                <span className={local["where"]}>{where}</span>
              </div>
            ) : null}
          </article>

          {project && project.facts.length > 0 ? (
            <section className={local["part"]}>
              <h2 className={local["label"]}>What stands behind it</h2>
              <ul className={local["facts"]}>
                {project.facts.map((fact) => (
                  <li key={fact.says}>
                    <span>{fact.says}</span>
                    <span className={local["behind"]}>{fact.behind}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {view.canAsk ? (
            <section className={local["part"]}>
              <h2 className={local["label"]}>Reply to {first}</h2>
              {asked && !askingMore ? (
                <div className={local["asked"]}>
                  <p className={local["question"]}>{asked.question}</p>
                  <p className={local["quiet"]}>
                    {first} has your question. Keep this link: the answer
                    appears there.
                  </p>
                  <Input
                    variant="surface"
                    readOnly
                    value={asked.url}
                    aria-label="Your link to the answer"
                    className={cn(sheet["text"], local["linkText"])}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button
                    type="button"
                    className={local["textMove"]}
                    onClick={() => setAskingMore(true)}
                  >
                    Ask something else
                  </button>
                </div>
              ) : null}
              {showForm ? (
                <form
                  className={local["askForm"]}
                  noValidate
                  onSubmit={(event) => void ask(event)}
                >
                  <div className={local["askRow"]}>
                    <Input
                      variant="surface"
                      className={sheet["text"]}
                      maxLength={300}
                      autoComplete="off"
                      placeholder={`Ask ${first} a question`}
                      aria-label={`Ask ${first} a question`}
                      aria-invalid={Boolean(problem)}
                      value={question}
                      onChange={(event) => {
                        setQuestion(event.target.value);
                        setProblem(null);
                      }}
                    />
                    <Button
                      variant={opens ? "move-quiet" : "move"}
                      type="submit"
                      working={busy ? "Sending" : undefined}
                    >
                      Ask
                    </Button>
                  </div>
                  {problem ? (
                    <p className={local["problem"]} role="alert">
                      {problem}
                    </p>
                  ) : null}
                </form>
              ) : null}
              <div className={local["moves"]}>
                {wouldUse ? (
                  <span className={local["said"]}>
                    <Icon name="check" size={14} />
                    {first} knows you’d use this
                  </span>
                ) : (
                  <Button variant="move-quiet" size="sm" onClick={sayWouldUse}>
                    I’d use this
                  </Button>
                )}
                {view.canPassOn ? (
                  <Button
                    variant="move-quiet"
                    size="sm"
                    onClick={() => setPassing(true)}
                  >
                    Pass it on
                  </Button>
                ) : null}
              </div>
            </section>
          ) : null}

          <p className={local["foot"]}>
            Shared through <a href="/">Buffalo Projects</a>. No account needed.{" "}
            {first} sees when you open this page.
          </p>
        </div>
        {passing ? (
          <PassOn
            base={base}
            first={first}
            name={project?.name ?? view.subject}
            onClose={() => setPassing(false)}
          />
        ) : null}
      </div>
    </FormPage>
  );
}

/** Pass the project to someone else: they get their own link, made here. */
function PassOn({
  base,
  first,
  name,
  onClose,
}: {
  base: string;
  first: string;
  name: string;
  onClose: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const linkField = useRef<HTMLInputElement>(null);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [passed, setPassed] = useState<{ to: string; url: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  async function copy(url: string) {
    await navigator.clipboard.writeText(url).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  }

  async function pass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!to.trim()) {
      setProblem("Write their name.");
      field.current?.focus();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`${base}/pass-on`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: to.trim() }),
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
      setPassed({ to: to.trim(), url });
      await copy(url);
    } catch {
      setProblem("Couldn’t make their link. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (passed) {
    return (
      <Sheet
        title={`${passed.to}’s link is ${copied ? "copied" : "ready"}`}
        initialFocus={linkField}
        onClose={onClose}
      >
        <div className={sheet["composer"]}>
          <div className={sheet["body"]}>
            <Line label="Their link">
              <div className={local["linkRow"]}>
                <Input
                  variant="surface"
                  ref={linkField}
                  readOnly
                  value={passed.url}
                  aria-label={`Link for ${passed.to}`}
                  className={cn(sheet["text"], local["linkText"])}
                  onFocus={(event) => event.currentTarget.select()}
                />
                <Button
                  variant="move-quiet"
                  onClick={() => void copy(passed.url)}
                >
                  <Icon name={copied ? "check" : "link"} size={14} />
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </Line>
            <p className={local["quiet"]}>
              Paste it to {firstOf(passed.to)} in a text, an email or a message.{" "}
              {first} sees that you passed it on.
            </p>
          </div>
          <div className={sheet["foot"]}>
            <span className={sheet["promise"]} />
            <Button variant="move" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title={`Pass ${name} on`}
      locked={busy}
      initialFocus={field}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => void pass(event)}
      >
        <div className={sheet["body"]}>
          <Line label="Who should see it" problem={problem}>
            <Input
              variant="surface"
              ref={field}
              className={sheet["text"]}
              maxLength={160}
              autoComplete="off"
              placeholder="Their name"
              aria-label="Who should see it"
              aria-invalid={Boolean(problem)}
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setProblem(null);
              }}
            />
          </Line>
          <p className={local["quiet"]}>
            They get their own link, and {first} sees that you passed it on.
          </p>
        </div>
        <div className={sheet["foot"]}>
          <span className={sheet["promise"]} />
          <Button variant="move-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="move"
            type="submit"
            hint="↵"
            working={busy ? "Making the link" : undefined}
          >
            Copy their link
          </Button>
        </div>
      </form>
    </Sheet>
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
