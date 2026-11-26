"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

import { AddProject } from "./AddProject";
import styles from "./Instrument.module.css";
import { useNewJobs, type NewJob } from "./jobsFeed";
import { DAY, KIND_WORD } from "./listsModel";
import { Line } from "./OfferingComposer";
import { useOwnPageHref } from "./PublicPageLink";
import start from "./Start.module.css";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { kindOrder } from "@/calls/model";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import { WANT_WORDS, type WantKind } from "@/wants/contracts";

/**
 * Where a Profile starts for someone with nothing on it yet. It asks what they
 * are after first, then offers the one thing that answer needs, on a sheet:
 * their resume for a job, their shop for clients, their idea for anything
 * they want to make. What fits shows beside it as soon as there is
 * something to fit.
 */

const ORDER: readonly WantKind[] = [
  "job",
  "internship",
  "clients",
  "collaborator",
  "money",
  "users",
  "skill",
];

/** What answering each one gets them, in a line. */
const GETS: Record<WantKind, string> = {
  job: "Roles in Buffalo that fit what you’ve done",
  internship: "Internships open now, and the ones that fit you",
  clients: "Ways to sell to the county, UB and the state, and markets",
  collaborator: "Build nights and people making things",
  money: "Grants, pitch nights and ways in",
  users: "Places to show it to people",
  skill: "Classes, workshops and free ways in",
};

type Step = "past" | "shop" | "idea";

/** The one thing each answer needs next. */
function stepFor(want: WantKind): Step {
  return want === "job" || want === "internship"
    ? "past"
    : want === "clients" || want === "users"
      ? "shop"
      : "idea";
}

/** What each step asks for, and the move that opens it. */
const STEP: Record<Step, { line: string; move: string }> = {
  past: {
    line: "Paste your resume, or a few lines about work you’ve done, and roles that fit come first.",
    move: "Paste your resume",
  },
  shop: {
    line: "Add what you sell, with its web address if it has one, and ways to sell it here come first.",
    move: "Add your shop or service",
  },
  idea: {
    line: "Name what you want to make. Only you see it until you share it.",
    move: "Add your idea",
  },
};

const PROBLEM = "That didn’t save. Try again.";

function failureText(failure: Error): string {
  return failure instanceof ClientRequestError ? failure.message : PROBLEM;
}

/** Paste a resume, or a few lines about the work they've done, on a sheet. */
function PastSheet({
  model,
  actions,
  onClose,
}: {
  model: TableModel;
  actions: ProfileActions;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const kept = model.background;

  async function keep(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      // Pressed with nothing to read: say what it needs, where to type it.
      setProblem(
        "Paste your resume, or a few lines about work you’ve done, then press the button.",
      );
      field.current?.focus();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await actions.saveBackground({ text });
      say({ text: "Kept. Only you can see it.", irreversible: true });
      onClose();
    } catch (failure) {
      setProblem(
        failureText(failure instanceof Error ? failure : new Error(PROBLEM)),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={kept.saidAt ? "Replace your work so far" : "Your work so far"}
      locked={busy}
      initialFocus={field}
      onClose={onClose}
    >
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => void keep(event)}
      >
        <div className={sheet["body"]}>
          <Line
            label="Your resume, or a few lines about work you’ve done"
            problem={problem}
          >
            <textarea
              ref={field}
              className={start["resume"]}
              aria-label="Your resume, or a few lines about work you’ve done"
              aria-invalid={Boolean(problem)}
              rows={8}
              maxLength={20_000}
              placeholder={
                "Office Assistant, Example Company\nJan 2019 to Oct 2026\nAnswered phones and kept the schedule"
              }
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setProblem(null);
              }}
            />
          </Line>
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Email, phone, address and links are left out. Only you see this.
          </p>
          <Button variant="move-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="move"
            type="submit"
            working={busy ? "Reading" : undefined}
          >
            {kept.saidAt ? "Replace" : "Find what fits"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** The roles read from what they pasted, and whether their page shows them. */
function KeptRoles({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const kept = model.background;
  if (kept.roles.length === 0) {
    return null;
  }
  return (
    <section className={start["kept"]} aria-label="What you’ve done">
      <h2 className={start["head"]}>What you’ve done</h2>
      <ol className={start["roles"]}>
        {kept.roles.map((role) => (
          <li key={`${role.title}\n${role.when ?? ""}`}>
            <span>{role.title}</span>
            <span className={start["quiet"]}>
              {[role.at, role.when].filter(Boolean).join(" · ")}
            </span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={cn(styles["choice"], start["choice"])}
        aria-pressed={kept.shown}
        onClick={() => {
          void actions.saveBackground({ shown: !kept.shown }).then(
            () =>
              say({
                text: kept.shown
                  ? "Your page no longer shows these."
                  : "Your page shows these roles. Never the rest of what you pasted.",
                irreversible: true,
              }),
            () => say({ text: PROBLEM, keep: true, irreversible: true }),
          );
        }}
      >
        <span>Show these roles on your page</span>
        <span className={start["gets"]}>
          {kept.shown ? "Shown" : "Only you see them"}
        </span>
      </button>
    </section>
  );
}

/** What each answer puts first, said above the preview. */
const SEES: Record<WantKind, string> = {
  job: "New roles in Buffalo",
  internship: "New roles in Buffalo",
  clients: "Ways to sell here first",
  collaborator: "Where people build next",
  money: "Money and ways in first",
  users: "Where to show it next",
  skill: "Where to learn next",
};

/**
 * The calls an answer would put first: ways to sell for clients, events for
 * most others. Nothing is invented; these are the person's own calls,
 * reordered.
 */
function callsFor(calls: readonly CallRow[], want: WantKind | null): CallRow[] {
  const order = kindOrder(want ? [want] : []);
  return [...calls]
    .sort(
      (a, b) =>
        order.indexOf(a.kind) - order.indexOf(b.kind) ||
        (a.closes ?? "9999").localeCompare(b.closes ?? "9999"),
    )
    .slice(0, 5);
}

/** A public role from the jobs index, in the same line as a call. */
function JobLine({ job }: { job: NewJob }) {
  return (
    <li>
      <a
        href={job.url}
        className={start["call"]}
        target="_blank"
        rel="noreferrer"
      >
        <span className={start["lead"]}>
          <Thumb name={job.employer || job.title} mark={job.mark} />
        </span>
        <span className={start["what"]}>
          <span>{job.title}</span>
          <span className={start["quiet"]}>
            {[job.employer, job.place, job.pay].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className={start["state"]}>
          Apply <Icon name="external" size={12} />
        </span>
      </a>
    </li>
  );
}

/** An event or a way in, with its own picture where it has one. */
function PreviewLine({ call }: { call: CallRow }) {
  const when = call.closes
    ? DAY.format(new Date(`${call.closes}T17:00:00Z`))
    : KIND_WORD[call.kind];
  const from = call.kind === "event" ? call.from.split(" · ")[0] : call.from;
  return (
    <li>
      <Link
        href={call.href}
        className={start["call"]}
        {...(call.external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        <span className={start["lead"]}>
          <Thumb name={call.name} picture={call.image} mark={call.mark} />
        </span>
        <span className={start["what"]}>
          <span>{call.name}</span>
          <span className={start["quiet"]}>
            {[from, call.place].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className={start["state"]}>{when}</span>
      </Link>
    </li>
  );
}

/**
 * What is live in Buffalo, for a screen with little of the person's own on
 * it: what's coming up, and the newest roles with pay as posted. An answer
 * to "what are you after" decides which leads. Beside a column it stacks;
 * across a page it sits in two columns.
 */
export function BuffaloNow({
  calls,
  want,
  across = false,
}: {
  calls: readonly CallRow[];
  want: WantKind | null;
  /** Two columns across the page, not a stack beside something. */
  across?: boolean;
}) {
  const jobs = useNewJobs(6);
  const roles = want === "job" || want === "internship";
  const preview = callsFor(calls, want);
  const seeing = want ? SEES[want] : "Coming up in Buffalo";
  const roleGroup = {
    key: "roles",
    title: "New roles in Buffalo",
    count: jobs ? `${jobs.total.toLocaleString()} open` : null,
    rows:
      jobs && jobs.jobs.length > 0
        ? jobs.jobs
            .slice(0, roles || across ? 5 : 3)
            .map((job) => <JobLine key={job.id} job={job} />)
        : null,
    all: {
      href: "/jobs",
      label: jobs
        ? `All ${jobs.total.toLocaleString()} jobs in Buffalo`
        : "All jobs in Buffalo",
    },
  };
  const callGroup = {
    key: "calls",
    title: roles ? "Coming up in Buffalo" : seeing,
    count: null,
    rows:
      preview.length > 0
        ? preview.map((call) => <PreviewLine key={call.id} call={call} />)
        : null,
    all: { href: "/events", label: "Everything coming up in Buffalo" },
  };
  return (
    <section
      className={start["preview"]}
      data-across={across ? "" : undefined}
      data-solo={
        Boolean(roleGroup.rows) !== Boolean(callGroup.rows) ? "" : undefined
      }
      aria-label={seeing}
    >
      {(roles ? [roleGroup, callGroup] : [callGroup, roleGroup]).map((group) =>
        group.rows ? (
          <div key={group.key} className={start["group"]}>
            <div className={start["previewHead"]}>
              <h2 className={start["head"]}>{group.title}</h2>
              {group.count ? (
                <span className={start["count"]}>{group.count}</span>
              ) : null}
            </div>
            <ol className={start["calls"]}>{group.rows}</ol>
            <Link href={group.all.href} className={start["all"]}>
              {group.all.label}
              <Icon name="chevronRight" size={14} />
            </Link>
          </div>
        ) : null,
      )}
      {!roleGroup.rows && !callGroup.rows ? (
        <p className={start["quiet"]}>
          Nothing is listed for this yet. Pick it anyway, and what turns up
          lands here first.
        </p>
      ) : null}
    </section>
  );
}

export function Start({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const first = model.wants.wants[0] ?? null;
  const [want, setWant] = useState<WantKind | null>(first);
  // Pointing at an answer shows what it brings before choosing it.
  const [peek, setPeek] = useState<WantKind | null>(null);
  // The sheet the next step opens, or someone who made something already.
  const [open, setOpen] = useState<Step | null>(null);
  const step = want ? stepFor(want) : null;
  const shown = peek ?? want;
  const kept = model.background;
  const page = useOwnPageHref();

  function choose(next: WantKind) {
    setWant(next);
    const rest = model.wants.wants.filter((item) => item !== next);
    void actions
      .saveWants({ wants: [next, ...rest], terms: model.wants.terms })
      .catch(() =>
        say({
          text: "Couldn’t save what you’re after. Nothing changed.",
          keep: true,
          irreversible: true,
        }),
      );
  }

  return (
    <div className={start["start"]}>
      <div className={start["ask"]}>
        <div className={start["question"]}>
          <h1 className={styles["display"]}>What are you after?</h1>
          <p className={start["lede"]}>
            Pick one. Buffalo’s roles, events and ways in line up behind it.
            Change it any time.
          </p>
        </div>
        <ul className={styles["choices"]} onPointerLeave={() => setPeek(null)}>
          {ORDER.map((kind) => (
            <li key={kind}>
              <button
                type="button"
                className={cn(styles["choice"], start["choice"])}
                aria-pressed={want === kind}
                onClick={() => choose(kind)}
                onPointerEnter={() => setPeek(kind)}
                onFocus={() => setPeek(kind)}
                onBlur={() => setPeek(null)}
              >
                <span>{WANT_WORDS[kind].choice}</span>
                <span className={start["gets"]}>{GETS[kind]}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className={start["next"]}>
          {step ? (
            <>
              <p>{STEP[step].line}</p>
              <Button variant="move" onClick={() => setOpen(step)}>
                {step === "past" && kept.saidAt
                  ? "Paste it again"
                  : STEP[step].move}
              </Button>
            </>
          ) : (
            <Button variant="move-quiet" onClick={() => setOpen("shop")}>
              <Icon name="plus" />
              Add something you’ve made
            </Button>
          )}
        </div>

        {step === "past" ? <KeptRoles model={model} actions={actions} /> : null}

        {page && (want || kept.saidAt) ? (
          <p className={start["lede"]}>
            What you&rsquo;re after and your past roles live on your page.
            Change them there any time, and choose what visitors see.{" "}
            <Link href={page}>Open your page</Link>
          </p>
        ) : null}
      </div>

      <BuffaloNow calls={model.calls} want={shown} />

      {open === "past" ? (
        <PastSheet
          model={model}
          actions={actions}
          onClose={() => setOpen(null)}
        />
      ) : open ? (
        <AddProject
          actions={actions}
          rows={model.rows}
          start={open === "idea" ? "name" : "address"}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}
