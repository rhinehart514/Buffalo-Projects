"use client";

import { useId, useState, type FormEvent } from "react";
import { z } from "zod";

import styles from "./Workspace.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { OpenExchange } from "@/exchanges/contracts";
import { parseServices } from "@/exchanges/services";
import { cn } from "@/lib/utils";

type Kind = "ask" | "agreement";

/** The form's text fields. The agreement's three are absent on an ask. */
const fieldsSchema = z.object({
  to: z.string(),
  subject: z.string(),
  about: z.string().optional(),
  work: z.string().optional(),
  amount: z.string().optional(),
  days: z.string().optional(),
  services: z.string().optional(),
  rate: z.string().optional(),
  payBy: z.string().optional(),
  submitBy: z.string().optional(),
  address: z.string().optional(),
});

const WORDS: Record<
  Kind,
  { open: string; subject: string; send: string; after: string }
> = {
  ask: {
    open: "Ask someone a question",
    subject: "Your question",
    send: "Get a link to send",
    after:
      "Send them this link. They answer on one screen, with no account, and the answer lands here.",
  },
  agreement: {
    open: "Start an agreement",
    subject: "The work, in one line",
    send: "Get a link to sign",
    after:
      "Send them this link. They sign on one screen, with no account. The payment date starts when you mark the work delivered.",
  },
};

/**
 * Open an ask or an agreement with someone, and get the link to hand them.
 * Buffalo Projects sends nothing: the person passes the link on themselves.
 */
export function OpenExchangeForm({
  onOpen,
  onAskLink,
  initialKind = null,
  projects = [],
  defaultProjectId,
  onClose,
}: {
  /** Start on one kind instead of offering the choice. */
  initialKind?: Kind | null;
  /** Projects this can be about. With any, the form asks which. */
  projects?: readonly { readonly id: string; readonly name: string }[];
  defaultProjectId?: string | undefined;
  /** Called when the person backs out or finishes. */
  onClose?: (() => void) | undefined;
  onOpen: (input: OpenExchange) => Promise<{ url: string | null }>;
  /** Make or fetch the link other people put questions to this person through. */
  onAskLink?: (() => Promise<string>) | undefined;
}) {
  const id = useId();
  const [kind, setKindState] = useState<Kind | null>(initialKind);
  const setKind = (next: Kind | null) => {
    setKindState(next);
    if (next === null) {
      onClose?.();
    }
  };
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [askLink, setAskLink] = useState<string | null>(null);

  if (kind === null) {
    return (
      <div className={styles["stack"]}>
        {(["ask", "agreement"] as const).map((option) => (
          <button
            key={option}
            type="button"
            className={cn(styles["noteLink"], styles["start"])}
            onClick={() => {
              setKind(option);
              setLink(null);
              setCopied(false);
            }}
          >
            {WORDS[option].open}
          </button>
        ))}
        {askLink ? (
          <>
            <p className={cn(styles["meta"], styles["muted"])}>
              Anyone with this link can ask you one question. You decide what to
              answer.
            </p>
            <Input
              readOnly
              value={askLink}
              aria-label="Your question link"
              onFocus={(event) => event.currentTarget.select()}
            />
          </>
        ) : onAskLink ? (
          <button
            type="button"
            className={cn(styles["noteLink"], styles["start"])}
            onClick={() => {
              void onAskLink().then(setAskLink, () => setAskLink(null));
            }}
          >
            Let people ask you a question
          </button>
        ) : null}
      </div>
    );
  }
  const words = WORDS[kind];

  if (link) {
    return (
      <div className={styles["stack"]}>
        <p className={styles["statement"]}>{words.after}</p>
        <Input readOnly value={link} aria-label="Link to send" />
        <div className={styles["actions"]}>
          <Button
            onClick={() => {
              void navigator.clipboard.writeText(link).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button variant="secondary" onClick={() => setKind(null)}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (kind === null) {
      return;
    }
    const fields = fieldsSchema.parse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    const text = (name: keyof typeof fields) => (fields[name] ?? "").trim();
    const days = Number(text("days"));
    const listed = parseServices(text("services"));
    if ("badLine" in listed) {
      setProblem(`Put an amount at the end of “${listed.badLine}”.`);
      return;
    }
    const typed = Math.round(
      Number(text("amount").replace(/[$,\s]/g, "")) * 100,
    );
    const amountCents = listed.services.length > 0 ? listed.totalCents : typed;
    const input: OpenExchange = {
      kind,
      subject: text("subject"),
      with: { kind: "person", name: text("to") },
      about: text("about") ? { projectId: text("about") } : undefined,
      terms:
        kind === "agreement"
          ? {
              work: text("work") || text("subject"),
              amountCents,
              payWithinDays: days,
              services:
                listed.services.length > 0 ? listed.services : undefined,
              rate: text("rate") || undefined,
              payBy: text("payBy") || undefined,
              submitBy: text("submitBy") || undefined,
              workerAddress: text("address") || undefined,
            }
          : undefined,
      sent: true,
    };
    setProblem(null);
    setBusy(true);
    setFailed(false);
    try {
      const opened = await onOpen(input);
      setLink(opened.url);
      if (!opened.url) {
        setKind(null);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles["stack"]} onSubmit={(event) => void submit(event)}>
      <label className={styles["field"]} htmlFor={`${id}-to`}>
        <span className={cn(styles["label"], styles["muted"])}>Who</span>
        <Input
          id={`${id}-to`}
          name="to"
          required
          maxLength={160}
          autoComplete="off"
          placeholder="A person or a company"
        />
      </label>
      <label className={styles["field"]} htmlFor={`${id}-subject`}>
        <span className={cn(styles["label"], styles["muted"])}>
          {words.subject}
        </span>
        <Input id={`${id}-subject`} name="subject" required maxLength={300} />
      </label>
      {projects.length > 0 ? (
        <label className={styles["field"]} htmlFor={`${id}-about`}>
          <span className={cn(styles["label"], styles["muted"])}>About</span>
          <select
            id={`${id}-about`}
            name="about"
            defaultValue={defaultProjectId ?? ""}
            className={styles["select"]}
          >
            <option value="">Not one project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {kind === "agreement" ? (
        <>
          <label className={styles["field"]} htmlFor={`${id}-work`}>
            <span className={cn(styles["label"], styles["muted"])}>
              What you’ll deliver
            </span>
            <Textarea id={`${id}-work`} name="work" rows={3} maxLength={2000} />
          </label>
          <div className={styles["pair"]}>
            <label className={styles["field"]} htmlFor={`${id}-amount`}>
              <span className={cn(styles["label"], styles["muted"])}>
                Amount, in dollars
              </span>
              <Input
                id={`${id}-amount`}
                name="amount"
                inputMode="decimal"
                pattern="\$?[\d,]+(\.\d{1,2})?"
              />
            </label>
            <label className={styles["field"]} htmlFor={`${id}-days`}>
              <span className={cn(styles["label"], styles["muted"])}>
                Paid within, in days
              </span>
              <Input
                id={`${id}-days`}
                name="days"
                type="number"
                required
                min={1}
                max={120}
                defaultValue={30}
              />
            </label>
          </div>
          <details className={styles["stack"]}>
            <summary className={styles["noteLink"]}>
              Add what New York’s law lists for a freelance contract
            </summary>
            <label className={styles["field"]} htmlFor={`${id}-services`}>
              <span className={cn(styles["label"], styles["muted"])}>
                Each service and its value, one per line. These replace the
                amount above.
              </span>
              <Textarea
                id={`${id}-services`}
                name="services"
                rows={3}
                placeholder={"Booking page $1,200\nTraining $300"}
              />
            </label>
            <label className={styles["field"]} htmlFor={`${id}-rate`}>
              <span className={cn(styles["label"], styles["muted"])}>
                The rate and how you’re paid
              </span>
              <Input
                id={`${id}-rate`}
                name="rate"
                maxLength={200}
                placeholder="Fixed fee, by bank transfer"
              />
            </label>
            <div className={styles["pair"]}>
              <label className={styles["field"]} htmlFor={`${id}-payBy`}>
                <span className={cn(styles["label"], styles["muted"])}>
                  Paid by this date, instead of days after delivery
                </span>
                <Input id={`${id}-payBy`} name="payBy" type="date" />
              </label>
              <label className={styles["field"]} htmlFor={`${id}-submitBy`}>
                <span className={cn(styles["label"], styles["muted"])}>
                  You send your list of completed work by
                </span>
                <Input id={`${id}-submitBy`} name="submitBy" type="date" />
              </label>
            </div>
            <label className={styles["field"]} htmlFor={`${id}-address`}>
              <span className={cn(styles["label"], styles["muted"])}>
                Your mailing address
              </span>
              <Input
                id={`${id}-address`}
                name="address"
                maxLength={300}
                autoComplete="street-address"
              />
            </label>
          </details>
        </>
      ) : null}
      {problem ? (
        <p className={styles["meta"]} role="alert">
          {problem}
        </p>
      ) : null}
      <div className={styles["actions"]}>
        <Button type="submit" disabled={busy}>
          {words.send}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setKind(null)}>
          Cancel
        </Button>
      </div>
      {failed ? (
        <p className={styles["meta"]} role="alert">
          That didn’t go through. Check the fields and try again.
        </p>
      ) : null}
    </form>
  );
}
