"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  agentState,
  failed,
  host,
  PROOF,
  shortAgo,
  shortDate,
  type Draft,
  type FrameModel,
} from "./frame";
import { markKeepHandoff } from "./keepHandoff";
import styles from "./projects.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { initials } from "@/components/ui/initials";
import { Input } from "@/components/ui/Input";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { Bot, Github, Globe, PenLine } from "@/icons";
import { cn } from "@/lib/utils";
import { ConnectAgent } from "@/profile/public/record/ConnectAgent";
import {
  attachToProject,
  repositoryCandidates,
  type YourProject,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { STAGE, STAGE_ORDER } from "@/profile/public/record/words";
import type { RepoCandidate } from "@/projectRecord/store";

/*
 * The inspector's panes: a kept project's, a draft's, and the ways a new
 * project comes in.
 */

/**
 * The ways a project arrives, each backed by a real read: a repository from
 * the builder's own GitHub, a site's address, an agent through the MCP
 * address, or a sentence. Nothing here is a promise the record can't keep.
 */
export type Way = "github" | "site" | "agent" | "idea";
export const WAYS: readonly {
  readonly way: Way;
  readonly label: string;
  readonly short: string;
  readonly icon: ReactNode;
}[] = [
  {
    way: "github",
    label: "Import from GitHub",
    short: "GitHub",
    icon: <Github aria-hidden="true" />,
  },
  {
    way: "site",
    label: "Add a site",
    short: "Site",
    icon: <Globe aria-hidden="true" />,
  },
  {
    way: "agent",
    label: "Bring your agent",
    short: "Agent",
    icon: <Bot aria-hidden="true" />,
  },
  {
    way: "idea",
    label: "Start from an idea",
    short: "Idea",
    icon: <PenLine aria-hidden="true" />,
  },
];

export type Candidates =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly list: readonly RepoCandidate[] };

const SEEN_STAGE = "buffalo:seen-stage:";

/**
 * Whether this project reached a higher Stage since this browser last showed
 * it, so its new rung can fill once where you're looking. Remembered only in
 * this browser; with nothing remembered yet, nothing rises.
 */
function useRose(projectId: string | null, at: number): boolean {
  const [rose, setRose] = useState(false);
  // Decided once per project and Stage, so running the effect twice never
  // reads back the value it just wrote.
  const decided = useRef<string | null>(null);
  useEffect(() => {
    if (!projectId || at < 0) {
      return;
    }
    const key = `${SEEN_STAGE}${projectId}`;
    if (decided.current === `${key}:${at}`) {
      return;
    }
    decided.current = `${key}:${at}`;
    try {
      const seen = window.localStorage.getItem(key);
      const before = seen === null ? Number.NaN : Number(seen);
      setRose(Number.isFinite(before) && at > before);
      window.localStorage.setItem(key, String(at));
    } catch {
      setRose(false);
    }
  }, [projectId, at]);
  return rose;
}

/**
 * A kept project's panes: who and what is on it, its sources with a way to
 * add one, and the proof each Stage asks for. `invite` replaces the link to
 * the project's own page when the panes are already on it.
 */
export function ProjectInspector({
  item,
  frame,
  mcpUrl,
  attaching = false,
  onAdded,
  people,
  extra,
  titled = true,
  onUnlink,
}: {
  item: YourProject | null;
  frame: FrameModel;
  mcpUrl: string;
  /** Open on Add a source, its field focused: the frame's Next was tapped. */
  attaching?: boolean;
  onAdded: () => void;
  /** The People pane's body, when the page has its own. */
  people?: ReactNode;
  /** More panes, last. */
  extra?: ReactNode;
  /** Off where the frame above already says its name and Stage. */
  titled?: boolean;
  /** Where the page can take a source off, each source gets an Unlink. */
  onUnlink?: (source: YourProject["project"]["sources"][number]) => void;
}) {
  const at = STAGE_ORDER.indexOf(frame.stage);
  const rose = useRose(item?.project.id ?? null, at);
  if (!item) {
    return null;
  }
  const copy = () =>
    void navigator.clipboard.writeText(mcpUrl).then(
      () =>
        say({
          look: "toast",
          text: "Agent address copied. Add it in Claude or ChatGPT.",
          irreversible: true,
        }),
      () => failed("Select it and copy instead"),
    );
  return (
    <>
      {titled ? (
        <section className={styles["pane"]}>
          <h2 className={styles["paneTitle"]}>
            {frame.number} · {frame.name}
          </h2>
          <dl className={styles["facts"]}>
            <dt>Stage</dt>
            <dd>{STAGE[frame.stage].word}</dd>
            <dt>Kept</dt>
            <dd>{item.since ? shortDate(item.since) : "—"}</dd>
            <dt>Seen by</dt>
            <dd>Only you</dd>
          </dl>
        </section>
      ) : null}
      <section
        className={styles["pane"]}
        id="sources"
        data-focus={attaching ? "" : undefined}
      >
        <h3 className={styles["paneHead"]}>Sources</h3>
        {item.project.sources.length > 0 ? (
          <ul className={styles["list"]}>
            {item.project.sources.map((source) => (
              <li key={`${source.kind}:${source.label}`}>
                {source.kind === "repo" ? (
                  <Github aria-hidden="true" />
                ) : (
                  <Globe aria-hidden="true" />
                )}
                <span className={styles["sourceLabel"]} title={source.label}>
                  {source.label}
                </span>
                {onUnlink ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    aria-label={`Unlink ${source.label}`}
                    onClick={() => onUnlink(source)}
                  >
                    Unlink
                  </Button>
                ) : (
                  <span className={styles["figure"]}>{source.kind}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles["quiet"]}>
            None yet. A repository or a site is what moves its Stage.
          </p>
        )}
        <SourceAdder
          projectId={item.project.id}
          focus={attaching}
          onAdded={onAdded}
        />
      </section>
      <section className={styles["pane"]} id="people">
        <h3 className={styles["paneHead"]}>People</h3>
        {people ?? (
          <>
            <ul className={styles["list"]}>
              {item.people.map((person) => (
                <li key={person.uid}>
                  <Face
                    size={18}
                    person={{
                      name: person.name,
                      initials: initials(person.name),
                      photo: person.photo,
                    }}
                  />
                  <span>{person.name}</span>
                  <span className={styles["figure"]}>
                    {person.name === "You" ? "Owner" : "Member"}
                  </span>
                </li>
              ))}
            </ul>
            <ButtonLink
              href={item.project.path}
              variant="secondary"
              size="sm"
              className={styles["wide"]}
            >
              Invite by link
            </ButtonLink>
          </>
        )}
      </section>
      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>Agents on it</h3>
        {item.agents.length === 0 ? (
          <p className={styles["quiet"]}>
            None yet. Any agent you bring reads and writes this project with
            you.
          </p>
        ) : (
          <ul className={styles["list"]}>
            {item.agents.slice(0, 6).map((agent) => (
              <li key={agent.id} data-state={agentState(agent)}>
                <i className={styles["dot"]} />
                <span>
                  {agent.whose === "you"
                    ? agent.label
                    : `${agent.whose}’s ${agent.label}`}
                  <small>
                    {agent.here ? agent.here.did : "Not on this one yet"}
                  </small>
                </span>
                <span className={styles["figure"]}>
                  {shortAgo(agent.here?.at ?? agent.lastUsedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Button
          variant="secondary"
          size="sm"
          className={styles["wide"]}
          onClick={copy}
        >
          {item.agents.length === 0
            ? "Bring your agent"
            : "Bring another agent"}
        </Button>
      </section>
      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>Proof</h3>
        <ol className={styles["ladder"]}>
          {STAGE_ORDER.map((step, index) => (
            <li
              key={step}
              data-state={
                index < at ? "reached" : index === at ? "current" : "ahead"
              }
              data-rose={rose && index === at ? "" : undefined}
            >
              <span>{PROOF[step]}</span>
              <span className={styles["figure"]}>
                {index === at
                  ? frame.stage === "idea" && item.since
                    ? shortDate(item.since)
                    : "Now"
                  : index < at
                    ? "Read"
                    : "—"}
              </span>
            </li>
          ))}
        </ol>
      </section>
      {extra}
    </>
  );
}

/**
 * Add a repository or site to one project: one of your busiest repositories
 * with a tap, or any address. Read right away; the Stage moves only on what
 * that read shows.
 */
export function SourceAdder({
  projectId,
  focus,
  onAdded,
}: {
  projectId: string;
  focus: boolean;
  onAdded: () => void;
}) {
  const [candidates, setCandidates] = useState<Candidates>({
    status: "loading",
  });
  const [address, setAddress] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus) {
      field.current?.focus();
    }
  }, [focus]);

  useEffect(() => {
    let live = true;
    void ownerToken()
      .then(repositoryCandidates)
      .then((result) => {
        if (live) {
          setCandidates({
            status: "ready",
            list: result.ok ? result.value.slice(0, 3) : [],
          });
        }
      })
      .catch(() => live && setCandidates({ status: "ready", list: [] }));
    return () => {
      live = false;
    };
  }, []);

  const take = async (what: string) => {
    setWorking(what);
    try {
      const added = await attachToProject(
        await ownerToken(),
        projectId,
        what,
      ).catch(() => ({ ok: false as const, error: "Couldn’t add it." }));
      if (!added.ok) {
        failed(added.error);
        return;
      }
      setAddress("");
      setCandidates((now) =>
        now.status === "ready"
          ? {
              status: "ready",
              list: now.list.filter((item) => item.fullName !== what),
            }
          : now,
      );
      say({
        look: "toast",
        text: `${added.value.label} added and read.`,
        irreversible: true,
      });
      onAdded();
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className={styles["adder"]}>
      {candidates.status === "ready" && candidates.list.length > 0 ? (
        <ul
          className={cn(styles["list"], styles["repos"])}
          aria-label="Your repositories"
        >
          {candidates.list.map((repo) => (
            <li key={repo.fullName}>
              <span>
                {repo.name}
                <small>
                  {repo.commits30d
                    ? `${repo.commits30d} commits this month`
                    : "Quiet this month"}
                </small>
              </span>
              <Button
                variant="outline"
                size="xs"
                disabled={working !== null}
                status={working === repo.fullName ? "pending" : "idle"}
                working="Reading"
                onClick={() => void take(repo.fullName)}
              >
                Add
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className={styles["inline"]}
        onSubmit={(event) => {
          event.preventDefault();
          if (address.trim()) {
            void take(address.trim());
          }
        }}
      >
        <Input
          ref={field}
          aria-label="A repository or site for this project"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="github.com/you/repo or yoursite.com"
          maxLength={500}
          disabled={working !== null}
        />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={!address.trim() || working !== null}
          status={working === address.trim() && working ? "pending" : "idle"}
          working="Reading"
        >
          Add
        </Button>
      </form>
    </div>
  );
}

export function DraftInspector({
  draft,
  onClear,
}: {
  draft: Draft;
  onClear: () => void;
}) {
  const read = draft.kind === "address" ? draft.check : null;
  const githubKeep = `/api/auth/github?redirect=${encodeURIComponent(
    `/projects?keep=${encodeURIComponent(draft.said)}`,
  )}${draft.kind === "address" ? `&address=${encodeURIComponent(draft.said)}` : ""}`;
  return (
    <>
      <section className={styles["pane"]}>
        <h2 className={styles["paneTitle"]}>Draft · not kept yet</h2>
        <p className={styles["quiet"]}>
          Keep it with your email or GitHub and it’s yours. Only you see it, and
          nobody else does unless you send them a link.
        </p>
      </section>
      {read?.status === "checked" && read.lines.length > 0 ? (
        <section className={styles["pane"]}>
          <h3 className={styles["paneHead"]}>Read from {host(draft.said)}</h3>
          <ul className={styles["list"]}>
            {read.lines.map((line) => (
              <li key={`${line.tone}:${line.text}`} data-tone={line.tone}>
                <span>{line.text}</span>
                <a
                  href={line.source}
                  rel="nofollow noopener noreferrer"
                  target="_blank"
                  className={styles["figure"]}
                >
                  {host(line.source)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>Keep it</h3>
        <div className={styles["keep"]}>
          <EmailDoorField
            intent={{ kind: "keepProject", payload: { said: draft.said } }}
            returnTo="/projects"
            actionLabel="Keep with email"
            submitLabel="Keep"
            sentNote="Open the link and this project is yours."
            startOpen
          />
          <ButtonLink
            href={githubKeep}
            onClick={() => markKeepHandoff(draft.said)}
            variant="secondary"
            size="sm"
            className={styles["wide"]}
          >
            <Github aria-hidden="true" />
            Keep with GitHub
          </ButtonLink>
          <Button variant="link" size="xs" onClick={onClear}>
            Clear the draft
          </Button>
        </div>
      </section>
    </>
  );
}

/**
 * Every way a project comes in, in one panel. GitHub lists the builder's own
 * repositories not yet on a project; a site or repo address is read right
 * away; an agent joins through the MCP address; an idea is a sentence in the
 * bar. Signed out, an address becomes a draft to keep.
 */
export function ImportPanel({
  signedIn,
  ready,
  focus,
  onAddress,
  bare = false,
  onClose,
}: {
  signedIn: boolean;
  /** The builder exists: a new account's is made on the first read. */
  ready: boolean;
  focus: Way | null;
  onAddress: (address: string) => Promise<void>;
  /** Drawn inside the empty canvas's frame, which already says what this is. */
  bare?: boolean;
  onClose: (() => void) | null;
}) {
  const [candidates, setCandidates] = useState<Candidates>({
    status: "loading",
  });
  const [address, setAddress] = useState("");
  const [working, setWorking] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn || !ready) {
      return;
    }
    let live = true;
    void ownerToken()
      .then(repositoryCandidates)
      .then((result) => {
        if (live) {
          setCandidates({
            status: "ready",
            list: result.ok ? result.value.slice(0, 5) : [],
          });
        }
      })
      .catch(() => live && setCandidates({ status: "ready", list: [] }));
    return () => {
      live = false;
    };
  }, [signedIn, ready]);

  const take = async (what: string) => {
    setWorking(what);
    try {
      await onAddress(what);
      setAddress("");
      setCandidates((now) =>
        now.status === "ready"
          ? {
              status: "ready",
              list: now.list.filter((item) => item.fullName !== what),
            }
          : now,
      );
    } finally {
      setWorking(null);
    }
  };
  const github = `/api/auth/github?redirect=${encodeURIComponent("/projects?add=github")}`;
  return (
    <>
      {bare ? null : (
        <section className={styles["pane"]}>
          <div className={styles["paneRow"]}>
            <h2 className={styles["paneTitle"]}>Add a project</h2>
            {onClose ? (
              <Button variant="ghost" size="xs" onClick={onClose}>
                Close
              </Button>
            ) : null}
          </div>
          <p className={styles["quiet"]}>
            {signedIn
              ? "Private to you. Its Stage moves only on what its own sources show."
              : "Only you will see it."}
          </p>
        </section>
      )}

      <section
        className={styles["pane"]}
        data-focus={focus === "github" ? "" : undefined}
      >
        <h3 className={styles["paneHead"]}>
          <Github aria-hidden="true" /> From GitHub
        </h3>
        {signedIn &&
        candidates.status === "ready" &&
        candidates.list.length > 0 ? (
          <ul
            className={cn(styles["list"], styles["repos"])}
            aria-label="Your repositories"
          >
            {candidates.list.map((repo) => (
              <li key={repo.fullName}>
                <span>
                  {repo.name}
                  <small>
                    {repo.commits30d
                      ? `${repo.commits30d} commits this month`
                      : "Quiet this month"}
                    {repo.pushedAt ? ` · ${pushed(repo.pushedAt)}` : ""}
                  </small>
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={working !== null}
                  status={working === repo.fullName ? "pending" : "idle"}
                  working="Reading"
                  onClick={() => void take(repo.fullName)}
                >
                  Import
                </Button>
              </li>
            ))}
          </ul>
        ) : signedIn && candidates.status === "loading" ? (
          <p className={styles["quiet"]}>Reading your repositories…</p>
        ) : (
          <>
            <p className={styles["quiet"]}>
              {signedIn
                ? "Connect GitHub and your repositories line up here, busiest first."
                : "Code on GitHub? Sign in and pick a repository."}
            </p>
            <ButtonLink
              href={github}
              variant="secondary"
              size="sm"
              className={styles["wide"]}
            >
              <Github aria-hidden="true" />
              Continue with GitHub
            </ButtonLink>
          </>
        )}
      </section>

      <section
        className={styles["pane"]}
        data-focus={focus === "site" ? "" : undefined}
      >
        <h3 className={styles["paneHead"]}>
          <Globe aria-hidden="true" /> A site or a repo link
        </h3>
        <form
          className={styles["inline"]}
          onSubmit={(event) => {
            event.preventDefault();
            if (address.trim()) {
              void take(address.trim());
            }
          }}
        >
          <Input
            aria-label="A site or repository address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="yoursite.com or github.com/you/repo"
            maxLength={500}
            autoFocus={focus === "site"}
            disabled={working !== null}
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={!address.trim() || working !== null}
            status={working === address.trim() && working ? "pending" : "idle"}
            working="Reading"
          >
            Read it
          </Button>
        </form>
        <p className={styles["quiet"]}>
          {signedIn
            ? "A site that passes its check counts as Live."
            : "Paste your website or GitHub link. We’ll show what we find there."}
        </p>
      </section>

      <section
        className={styles["pane"]}
        data-focus={focus === "agent" ? "" : undefined}
      >
        <h3 className={styles["paneHead"]}>
          <Bot aria-hidden="true" /> Your agent
        </h3>
        {signedIn ? (
          <ConnectAgent showConnected={ready} folded />
        ) : (
          <p className={styles["quiet"]}>
            Use Claude, ChatGPT or Cursor? Once you keep a project, you can
            connect it so your assistant works on it with you.
          </p>
        )}
      </section>

      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>
          <PenLine aria-hidden="true" /> Just an idea
        </h3>
        <p className={styles["quiet"]}>
          {signedIn ? (
            <>
              Type it in the bar below <kbd className={styles["kbd"]}>/</kbd>. A
              sentence is enough; it stays an Idea until a source shows more.
            </>
          ) : (
            <>
              Type it in the bar below. One sentence is enough, and you can add
              a link later.
            </>
          )}
        </p>
      </section>
    </>
  );
}

/** "5h ago" while it's recent, the date once it's older. */
function pushed(iso: string): string {
  const when = shortAgo(iso);
  return /\d[mhd]$/.test(when) ? `${when} ago` : when;
}
