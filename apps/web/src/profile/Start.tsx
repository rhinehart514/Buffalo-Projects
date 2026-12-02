"use client";

import Link from "next/link";
import { useState } from "react";

import { AddProject, type Way } from "./AddProject";
import styles from "./Instrument.module.css";
import { useNewJobs, type NewJob } from "./jobsFeed";
import { DAY, KIND_WORD } from "./listsModel";
import start from "./Start.module.css";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { kindOrder } from "@/calls/model";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import type { WantKind } from "@/wants/contracts";

/**
 * Where a Profile starts for someone with nothing on it yet: their first
 * project. The record comes before anything else (docs/product.md, 11/29), so
 * the one move is adding what they make, by its address, from GitHub, or as
 * an idea. What is live in Buffalo shows beside it, ordered by anything they
 * said they were after before.
 */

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
  const [open, setOpen] = useState<Way | null>(null);
  // A stored answer still orders what is live beside it; nothing asks for one.
  const want = model.wants.wants[0] ?? null;

  return (
    <div className={start["start"]}>
      <div className={start["ask"]}>
        <div className={start["question"]}>
          <h1 className={styles["display"]}>Add your first project</h1>
          <p className={start["lede"]}>
            Paste its address: a site, a shop, a page about it. We read its name
            and picture from the page. Only you see it until you publish.
          </p>
        </div>
        <div className={start["next"]}>
          <Button variant="move" onClick={() => setOpen("address")}>
            <Icon name="plus" />
            Paste a link
          </Button>
          <div className={start["ways"]}>
            <Link href="/app/import" className={styles["quiet"]}>
              Connect GitHub
            </Link>
            <Button variant="move-quiet" onClick={() => setOpen("name")}>
              It’s still an idea
            </Button>
          </div>
        </div>
      </div>

      <BuffaloNow calls={model.calls} want={want} />

      {open ? (
        <AddProject
          actions={actions}
          rows={model.rows}
          start={open}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}
