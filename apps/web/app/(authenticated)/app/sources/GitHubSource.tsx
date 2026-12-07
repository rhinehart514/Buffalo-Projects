"use client";

import { type Handoff } from "@buffalo/schema";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { call, HandoffBox, ShareBar } from "./AgentPanels";
import { SourceRow } from "./SourceRow";
import rows from "./SourceRow.module.css";
import styles from "./Sources.module.css";

import type { PersonalAgent } from "@/agentDelegation/repositoryHandoffs";
import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import fi from "@/profile/Instrument.module.css";
import type { DeployMark, ImportedProject } from "@/projectImport/github";
import {
  choiceFor,
  type ImportState,
  needsYou,
  type NeedsYou,
  type ProjectChoice,
} from "@/projectImport/model";
import { importedStage, stageWords } from "@/projectImport/productState";

/** What /api/project-import answers with. */
export interface GitHubLoaded {
  connected: boolean;
  state: ImportState | null;
  checks: { repo: string }[];
  handoffs: Handoff[];
  agents: PersonalAgent[];
  shareUrl: string | null;
  /** False while public pages are closed: no shared link can be made. */
  shareOpen: boolean;
}

/** Where the results of the nightly checks are: Projects, laid out as Results. */
const RESULTS_HREF = "/app?display=results";

/** Repositories shown in "Not added" before "Show all". */
const FIRST = 8;

/** What a failed request says when it never reached us: never the browser's "Failed to fetch". */
const OFFLINE =
  "Couldn’t reach Buffalo Projects. Check your connection and try again.";

/**
 * The GitHub read behind Sources: whether it is connected, what it read, and
 * the moves on it. Coming back from GitHub with a fresh token, it reads at once.
 */
export function useGitHubSource() {
  const [data, setData] = useState<GitHubLoaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await call<GitHubLoaded>("/api/project-import"));
      setError(null);
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? OFFLINE
          : problem instanceof Error
            ? problem.message
            : "Couldn't load your repositories",
      );
    }
  }, []);

  const read = useCallback(async () => {
    setReading(true);
    try {
      await call("/api/project-import/run", { method: "POST" });
      await load();
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? OFFLINE
          : problem instanceof Error
            ? problem.message
            : "GitHub didn't answer",
      );
    } finally {
      setReading(false);
    }
  }, [load]);

  useEffect(() => {
    const back = new URLSearchParams(window.location.search).get("github");
    void load().then(() => {
      // Back from GitHub without a token: say so once the page is drawn.
      if (back === "error" || back === "not_enabled") {
        setError(
          back === "error"
            ? "GitHub didn’t connect. Try again."
            : "Reading GitHub isn’t open to this account yet.",
        );
      }
    });
  }, [load]);

  useEffect(() => {
    if (!data?.connected || reading) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected" && !data.state) {
      window.history.replaceState(null, "", "/app/sources");
      void read();
    }
  }, [data, read, reading]);

  const disconnect = async () => {
    try {
      await call("/api/project-import/github/connect", { method: "DELETE" });
      await load();
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? OFFLINE
          : problem instanceof Error
            ? problem.message
            : "Couldn't disconnect",
      );
    }
  };

  const connect = async () => {
    try {
      const { url } = await call<{ url: string }>(
        "/api/project-import/github/connect",
      );
      window.location.assign(url);
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? OFFLINE
          : problem instanceof Error
            ? problem.message
            : "GitHub isn't available",
      );
    }
  };

  const choose = async (repo: string, choice: ProjectChoice) => {
    if (!data?.state) {
      return;
    }
    // Two quick choices both land: each builds on the latest state.
    setData((current) =>
      current?.state
        ? {
            ...current,
            state: {
              ...current.state,
              choices: { ...current.state.choices, [repo]: choice },
            },
          }
        : current,
    );
    try {
      await call("/api/project-import", {
        method: "PATCH",
        body: JSON.stringify({ repo, choice }),
      });
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? OFFLINE
          : problem instanceof Error
            ? problem.message
            : "That change didn't save",
      );
      void load();
    }
  };

  return { data, error, reading, load, read, connect, disconnect, choose };
}

export type GitHubSourceState = ReturnType<typeof useGitHubSource>;

interface Extras {
  handoffs: Handoff[];
  agents: PersonalAgent[];
  reload: () => void;
}

function Sep() {
  return <span aria-hidden>·</span>;
}

/**
 * GitHub as one row (its state and its one move), then what it read: each
 * repository added to your record or not, and a read-only link to share.
 */
export function GitHubSource({
  source,
  data,
}: {
  source: GitHubSourceState;
  data: GitHubLoaded;
}) {
  // A read that found nothing is the same as not having read.
  const state =
    data.state && data.state.projects.length > 0 ? data.state : null;
  // One reading of where GitHub stands, from what the data holds: a sign-in
  // we can read with; a read kept from before with no sign-in to read again
  // (reads need the stored token); repositories pushed from your machine; or
  // nothing yet. Only the last asks for the page's one blue move.
  const github = githubState(data.connected, state);
  const action =
    github.kind === "connected" ? (
      <Button
        variant="move-quiet"
        working={source.reading ? "Reading" : undefined}
        onClick={() => void source.read()}
      >
        {state ? "Read again" : "Read my repositories"}
      </Button>
    ) : (
      <Button
        variant={github.kind === "none" ? "move" : "move-quiet"}
        onClick={() => void source.connect()}
      >
        {github.kind === "none"
          ? "Connect GitHub"
          : github.kind === "pushed"
            ? "Read on GitHub too"
            : "Sign in to read again"}
      </Button>
    );
  return (
    <>
      <SourceRow
        mark={{ logo: "github" }}
        name="GitHub"
        detail={state?.login ? `@${state.login}` : "Reads your repositories"}
        status={github.status}
        lastRead={
          data.connected || state ? (state?.importedAt ?? null) : undefined
        }
        action={action}
      />
      <div className={rows["inset"]}>
        {source.error ? (
          <p className={styles["problem"]} role="alert">
            {source.error}
          </p>
        ) : null}
        {state ? (
          <Repositories
            state={state}
            checks={data.checks}
            connected={data.connected}
            onDisconnect={() => void source.disconnect()}
            onChoose={(repo, choice) => void source.choose(repo, choice)}
            extras={{
              handoffs: data.handoffs,
              agents: data.agents,
              reload: () => void source.load(),
            }}
          />
        ) : null}
        {state && data.shareOpen ? (
          <ShareBar
            shareUrl={data.shareUrl}
            onChange={() => void source.load()}
          />
        ) : null}
      </div>
    </>
  );
}

/** Where GitHub stands, said as one word. */
function githubState(
  connected: boolean,
  state: ImportState | null,
): {
  kind: "connected" | "pushed" | "kept" | "none";
  status: { word: string; good?: boolean };
} {
  if (connected) {
    return { kind: "connected", status: { word: "Connected", good: true } };
  }
  if (state?.source === "push") {
    return { kind: "pushed", status: { word: "From your machine" } };
  }
  if (state) {
    return { kind: "kept", status: { word: "Signed out" } };
  }
  return { kind: "none", status: { word: "Not connected" } };
}

function Repositories(props: {
  state: ImportState;
  checks: { repo: string }[];
  connected: boolean;
  extras: Extras;
  onDisconnect: () => void;
  onChoose: (repo: string, choice: ProjectChoice) => void;
}) {
  const { state, extras } = props;
  const checked = useMemo(
    () => new Set(props.checks.map((check) => check.repo)),
    [props.checks],
  );
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const choice = useCallback(
    (project: ImportedProject) => choiceFor(state, project, checked),
    [state, checked],
  );
  const { added, rest } = useMemo(() => {
    const shown: ImportedProject[] = [];
    const hidden: ImportedProject[] = [];
    for (const project of state.projects) {
      (choice(project).show ? shown : hidden).push(project);
    }
    return { added: shown, rest: hidden };
  }, [state.projects, choice]);
  const attention = useMemo(() => {
    const map = new Map<string, NeedsYou>();
    for (const item of needsYou(state.projects, choice)) {
      if (!map.has(item.repo)) {
        map.set(item.repo, item);
      }
    }
    return map;
  }, [state.projects, choice]);

  const row = (project: ImportedProject) => (
    <Repo
      key={project.fullName}
      project={project}
      choice={choice(project)}
      attention={attention.get(project.fullName)}
      open={open === project.fullName}
      onOpen={() =>
        setOpen((now) => (now === project.fullName ? null : project.fullName))
      }
      onChoose={(next) => props.onChoose(project.fullName, next)}
      extras={extras}
    />
  );

  return (
    <>
      <p className={styles["readout"]}>
        <span>
          {added.length} of {state.projects.length} added
        </span>
        <Sep />
        <Link href={RESULTS_HREF}>See results</Link>
        {props.connected ? (
          <>
            <Sep />
            <button type="button" onClick={props.onDisconnect}>
              Disconnect
            </button>
          </>
        ) : null}
      </p>
      {added.length > 0 ? (
        <Group label="Added" count={added.length}>
          {added.map(row)}
        </Group>
      ) : null}
      {rest.length > 0 ? (
        <Group label="Not added" count={rest.length}>
          {(all ? rest : rest.slice(0, FIRST)).map(row)}
          {rest.length > FIRST && !all ? (
            <li>
              <Button
                variant="move-quiet"
                size="sm"
                className={styles["more"]}
                onClick={() => setAll(true)}
              >
                Show all {rest.length}
              </Button>
            </li>
          ) : null}
        </Group>
      ) : null}
    </>
  );
}

function Group({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className={styles["group"]} aria-label={label}>
      <h2 className={styles["groupLabel"]} aria-hidden>
        {label} <span className={fi["mono"]}>{count}</span>
      </h2>
      <ul className={styles["list"]}>{children}</ul>
    </section>
  );
}

/** What each read state is called, and the tone it is said in. */
function readState(
  project: ImportedProject,
  attention: NeedsYou | undefined,
): { text: string; tone: "good" | "bad" | "warn" | "quiet" | "ink" } {
  if (attention) {
    return { text: attention.label, tone: "bad" };
  }
  const stage = importedStage(project, Date.now());
  return {
    text: stageWords(stage),
    tone: stage.quiet
      ? "quiet"
      : stage.stage === "idea"
        ? "quiet"
        : stage.stage === "building"
          ? "ink"
          : "good",
  };
}

function Repo(props: {
  project: ImportedProject;
  choice: ProjectChoice;
  attention: NeedsYou | undefined;
  open: boolean;
  onOpen: () => void;
  onChoose: (choice: ProjectChoice) => void;
  extras: Extras;
}) {
  const { project, choice, attention, extras } = props;
  const name = choice.title ?? project.name;
  const state = readState(project, attention);
  const mark = useMemo(() => {
    try {
      return project.liveUrl
        ? `/api/project-import/icon?host=${encodeURIComponent(new URL(project.liveUrl).hostname)}`
        : null;
    } catch {
      return null;
    }
  }, [project.liveUrl]);
  return (
    <li className={styles["item"]}>
      <div className={styles["row"]}>
        <Thumb name={name} picture={project.pictureUrl} mark={mark} />
        <button
          type="button"
          className={styles["open"]}
          aria-expanded={props.open}
          onClick={props.onOpen}
        >
          <span className={styles["name"]}>{name}</span>
          <span className={styles["sub"]}>{project.fullName}</span>
          <span className={styles["sub"]} data-mobile-tone={state.tone}>
            {state.text}
          </span>
        </button>
        <span className={styles["state"]} data-tone={state.tone}>
          {state.text}
        </span>
        <button
          type="button"
          className={styles["add"]}
          aria-pressed={choice.show}
          aria-label={`${choice.show ? "Remove" : "Add"} ${name}`}
          onClick={() => props.onChoose({ ...choice, show: !choice.show })}
        >
          {choice.show ? (
            <>
              <Icon name="check" size={14} />
              <span data-when="rest">Added</span>
              <span data-when="hover">Remove</span>
            </>
          ) : (
            <>
              <Icon name="plus" size={14} />
              Add
            </>
          )}
        </button>
      </div>
      {props.open ? (
        <div className={styles["detail"]}>
          {project.description ? <p>{project.description}</p> : null}
          <span className={styles["facts"]}>
            {project.liveUrl ? (
              <a href={project.liveUrl} target="_blank" rel="noreferrer">
                {project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
            ) : (
              <span>No public address yet</span>
            )}
            <span aria-hidden>·</span>
            <span>
              {project.commits30d}
              {project.commitsCapped ? "+" : ""} commits in 30 days
              {project.agentCommits30d
                ? `, ${project.agentCommits30d} co-written by ${project.agents.join(" and ")}`
                : ""}
            </span>
            {project.lastCommit ? (
              <>
                <span aria-hidden>·</span>
                <span>
                  {project.lastCommit.sha} {project.lastCommit.message}
                </span>
              </>
            ) : null}
          </span>
          {project.deployHistory.length > 0 ? (
            <DeployStrip history={project.deployHistory} />
          ) : null}
          {project.findings.length > 0 ? (
            <ul className={styles["findings"]}>
              {project.findings.map((finding) => (
                <li key={finding}>{finding}</li>
              ))}
            </ul>
          ) : null}
          {attention ? (
            <HandoffBox
              repo={project.fullName}
              kind="fix"
              problem={attention.text}
              handoffs={extras.handoffs}
              agents={extras.agents}
              onChange={extras.reload}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function DeployStrip({ history }: { history: DeployMark[] }) {
  return (
    <span
      className={styles["strip"]}
      role="img"
      aria-label={`${history.filter((mark) => mark === "f").length} of ${history.length} recent deploys failed`}
    >
      {[...history].reverse().map((mark, index) => (
        <i key={index} data-mark={mark} />
      ))}
    </span>
  );
}
