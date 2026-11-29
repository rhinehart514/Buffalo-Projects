"use client";

import { type Handoff } from "@buffalo/schema";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { AgentsSection, call, HandoffBox, ShareBar } from "./AgentPanels";
import styles from "./Import.module.css";

import type { PersonalAgent } from "@/agentDelegation/repositoryHandoffs";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";
import { EmptyLine } from "@/profile/EmptyLine";
import fi from "@/profile/Instrument.module.css";
import { projectPath } from "@/profile/paths";
import { useProfile } from "@/profile/useProfile";
import type { DeployMark, ImportedProject } from "@/projectImport/github";
import {
  ago,
  choiceFor,
  type ImportState,
  needsYou,
  type NeedsYou,
  type ProjectChoice,
} from "@/projectImport/model";
import { importedStage, stageWords } from "@/projectImport/productState";

/** What /api/project-import answers with. */
interface Loaded {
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
export const RESULTS_HREF = "/app?display=results";

/** Repositories shown in "Not added" before "Show all". */
const FIRST = 8;

/** What a failed request says when it never reached us: never the browser's "Failed to fetch". */
const OFFLINE =
  "Couldn’t reach Buffalo Projects. Check your connection and try again.";

export function ImportScreen() {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await call<Loaded>("/api/project-import"));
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
    void load();
  }, [load]);

  // Coming back from GitHub with a fresh token: read right away.
  useEffect(() => {
    if (!data?.connected || reading) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected" && !data.state) {
      window.history.replaceState(null, "", "/app/import");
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

  if (!data) {
    return error ? (
      <Page>
        <Head />
        <div className={styles["empty"]}>
          <EmptyLine
            text={error}
            action="Try again"
            onAct={() => void load()}
          />
        </div>
      </Page>
    ) : (
      <Page busy>
        <Head />
      </Page>
    );
  }

  const extras = {
    handoffs: data.handoffs,
    agents: data.agents,
    shareUrl: data.shareUrl,
    shareOpen: data.shareOpen,
    reload: () => void load(),
  };
  const connectMove = (
    <Button variant="move" onClick={() => void connect()}>
      Connect GitHub
    </Button>
  );

  // A read that found nothing is the same as not having read. Beside the
  // one move, what is on the profile already, so a wide window is not empty.
  if (!data.state || data.state.projects.length === 0) {
    return (
      <div className={styles["split"]}>
        <Page>
          <Head />
          <div className={styles["empty"]}>
            {data.connected ? (
              <EmptyLine
                text={
                  reading
                    ? "Reading your repositories…"
                    : "GitHub is connected."
                }
                {...(reading
                  ? {}
                  : {
                      action: "Read my repositories",
                      onAct: () => void read(),
                    })}
              />
            ) : (
              <>
                <EmptyLine text="Read your repositories. Never writes." />
                <div className={styles["tools"]}>{connectMove}</div>
              </>
            )}
          </div>
          {error ? <p className={styles["problem"]}>{error}</p> : null}
          <Ways {...extras} state={null} />
        </Page>
        <OnYourProfile />
      </div>
    );
  }

  return (
    <LoadedScreen
      state={data.state}
      checks={data.checks}
      connected={data.connected}
      reading={reading}
      error={error}
      onRead={() => void read()}
      onConnect={() => void connect()}
      onDisconnect={() => void disconnect()}
      onChoose={(repo, choice) => void choose(repo, choice)}
      extras={extras}
    />
  );
}

interface Extras {
  handoffs: Handoff[];
  agents: PersonalAgent[];
  shareUrl: string | null;
  shareOpen: boolean;
  reload: () => void;
}

function Page({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return (
    <div className={styles["page"]} aria-busy={busy || undefined}>
      {children}
    </div>
  );
}

/** The title, and under it what was read and when, in the same line as /app. */
function Head({ readout, tools }: { readout?: ReactNode; tools?: ReactNode }) {
  return (
    <header className={styles["head"]}>
      <div className={styles["headTitle"]}>
        <h1 className={fi["title"]}>From GitHub</h1>
        {readout ? <p className={styles["readout"]}>{readout}</p> : null}
      </div>
      {tools ? <div className={styles["tools"]}>{tools}</div> : null}
    </header>
  );
}

function Sep() {
  return <span aria-hidden>·</span>;
}

function LoadedScreen(props: {
  state: ImportState;
  checks: { repo: string }[];
  connected: boolean;
  reading: boolean;
  error: string | null;
  extras: Extras;
  onRead: () => void;
  onConnect: () => void;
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
    <Page>
      <Head
        readout={
          <>
            {state.login ? (
              <>
                <a
                  href={`https://github.com/${state.login}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  github.com/{state.login}
                </a>
                <Sep />
              </>
            ) : null}
            <span>
              Read {ago(state.importedAt)} ago
              {state.source === "push" ? " from your machine" : ""}
            </span>
            <Sep />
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
          </>
        }
        tools={
          props.connected ? (
            <button
              type="button"
              className={fi["quiet"]}
              disabled={props.reading}
              onClick={props.onRead}
            >
              {props.reading ? "Reading…" : "Read again"}
            </button>
          ) : (
            <Button variant="move" onClick={props.onConnect}>
              Connect GitHub
            </Button>
          )
        }
      />
      {props.error ? (
        <p className={styles["problem"]} role="alert">
          {props.error}
        </p>
      ) : null}

      <>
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
                <button
                  type="button"
                  className={cn(fi["quiet"], styles["more"])}
                  data-size="small"
                  onClick={() => setAll(true)}
                >
                  Show all {rest.length}
                </button>
              </li>
            ) : null}
          </Group>
        ) : null}
      </>

      <Ways {...extras} state={state} />
    </Page>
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

/**
 * What is on the profile already: projects added by their address, or read
 * from GitHub before. Each opens its own page; one more can be added by its
 * address without GitHub at all.
 */
function OnYourProfile() {
  const profile = useProfile();
  if (profile.status !== "ready") {
    return null;
  }
  const rows = profile.model.rows.filter((row) => row.projectId);
  return (
    <section className={styles["beside"]} aria-labelledby="on-your-profile">
      <h2 id="on-your-profile" className={styles["groupLabel"]}>
        On your profile <span className={fi["mono"]}>{rows.length}</span>
      </h2>
      {rows.length > 0 ? (
        <ul className={styles["list"]}>
          {rows.map((row) => (
            <li key={row.id}>
              <Link href={projectPath(row)} className={styles["mine"]}>
                <Thumb name={row.name} picture={row.picture} mark={row.icon} />
                <span className={styles["open"]}>
                  <span className={styles["name"]}>{row.name}</span>
                  <span className={styles["sub"]}>
                    {row.domain ??
                      (row.linked ? "Added by its address" : "From GitHub")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles["sub"]}>
          Nothing yet. What you add by its address shows here too.
        </p>
      )}
      <Link href="/app?new=1" className={fi["quiet"]} data-size="small">
        <Icon name="plus" size={14} />
        Add one by its address
      </Link>
    </section>
  );
}

/** Everything else this page reaches: the share link and your agents. */
function Ways(props: Extras & { state: ImportState | null }) {
  return (
    <>
      {props.state && props.shareOpen ? (
        <ShareBar shareUrl={props.shareUrl} onChange={props.reload} />
      ) : null}
      <AgentsSection agents={props.agents} onChange={props.reload} />
    </>
  );
}
