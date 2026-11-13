"use client";

import {
  type Handoff,
  ANALYSES,
  type AnalysisKey,
  checkRanBy,
  type PostedCheck,
} from "@buffalo/schema";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { AgentsSection, call, HandoffBox, ShareBar } from "./AgentPanels";

import type { PersonalAgent } from "@/agentDelegation/repositoryHandoffs";
import { Button } from "@/components/ui/Button";
import bridge from "@/profile/Bridge.module.css";
import fi from "@/profile/Instrument.module.css";
import type { DeployMark, ImportedProject } from "@/projectImport/github";
import {
  ago,
  checkAgeDays,
  checkOpacity,
  choiceFor,
  type ImportState,
  isPreviewUrl,
  needsYou,
  type ProjectChoice,
  stageLabel,
} from "@/projectImport/model";
import styles from "@/projectImport/ui/ProjectGrid.module.css";

import "@/tokens/projectImportSurfaces.css";

interface Loaded {
  connected: boolean;
  state: ImportState | null;
  checks: PostedCheck[];
  handoffs: Handoff[];
  agents: PersonalAgent[];
  shareUrl: string | null;
}

export interface GridExtras {
  handoffs: Handoff[];
  agents: PersonalAgent[];
  shareUrl: string | null;
  reload: () => void;
}

type Selection = { repo: string; analysis?: AnalysisKey } | null;

export function ImportScreen() {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [selected, setSelected] = useState<Selection>(null);

  const load = useCallback(async () => {
    try {
      setData(await call<Loaded>("/api/project-import"));
      setError(null);
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : "Couldn't load your projects",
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
        problem instanceof Error ? problem.message : "GitHub didn't answer",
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
        problem instanceof Error ? problem.message : "Couldn't disconnect",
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
        problem instanceof Error ? problem.message : "GitHub isn't available",
      );
    }
  };

  const choose = async (repo: string, choice: ProjectChoice) => {
    if (!data?.state) {
      return;
    }
    setData({
      ...data,
      state: {
        ...data.state,
        choices: { ...data.state.choices, [repo]: choice },
      },
    });
    try {
      await call("/api/project-import", {
        method: "PATCH",
        body: JSON.stringify({ repo, choice }),
      });
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "That change didn't save",
      );
      void load();
    }
  };

  if (error && !data) {
    return (
      <Host>
        <p className={styles["notice"]}>{error}</p>
      </Host>
    );
  }
  if (!data) {
    return <Host busy />;
  }
  if (!data.state) {
    return (
      <FrontDoor
        connected={data.connected}
        reading={reading}
        onConnect={() => void connect()}
        onRead={() => void read()}
        error={error}
      />
    );
  }
  return (
    <Grid
      state={data.state}
      checks={data.checks}
      connected={data.connected}
      reading={reading}
      selected={selected}
      error={error}
      onSelect={setSelected}
      onChoose={(repo, choice) => void choose(repo, choice)}
      onRead={() => void read()}
      onConnect={() => void connect()}
      onDisconnect={() => void disconnect()}
      extras={{
        handoffs: data.handoffs,
        agents: data.agents,
        shareUrl: data.shareUrl,
        reload: () => void load(),
      }}
    />
  );
}

export function FrontDoor(props: {
  connected: boolean;
  reading: boolean;
  error: string | null;
  onConnect: () => void;
  onRead: () => void;
}) {
  return (
    <Host>
      <section className={styles["door"]}>
        <h1 className={fi["title"]}>
          Everything you&apos;ve built, read from GitHub and checked every
          night.
        </h1>
        <p className={styles["lede"]}>
          Live sites, failed deploys, what shipped this week and how much your
          agents wrote. Nothing goes public until you say so.
        </p>
        {props.connected ? (
          <Button
            variant="surface"
            className={styles["primary"]}
            onClick={props.onRead}
            disabled={props.reading}
            type="button"
          >
            <span>
              {props.reading
                ? "Reading your repositories…"
                : "Read my repositories"}
            </span>
            <small>Takes about a minute for 40 projects.</small>
          </Button>
        ) : (
          <Button
            variant="surface"
            className={styles["primary"]}
            onClick={props.onConnect}
            type="button"
          >
            <span>Continue with GitHub</span>
            <small>Reads repos, deploys and commits. Never writes.</small>
          </Button>
        )}
        <details className={styles["aside"]}>
          <summary>Show the technical details</summary>
          <p>
            Prefer your own machine? Read the repositories there and push the
            result:{" "}
            <code>
              pnpm --filter @buffalo/web exec tsx
              scripts/project-import-preview.ts --push
            </code>
          </p>
        </details>
        {props.error ? <p className={styles["notice"]}>{props.error}</p> : null}
      </section>
    </Host>
  );
}

/** The import page's own surface, carried into the profile's field. */
function Host({
  children,
  busy,
  className = "",
}: {
  children?: ReactNode;
  busy?: boolean;
  className?: string;
}) {
  return (
    <div className={`${bridge["bridge"]} ${bridge["importHost"]}`}>
      <div
        className={`${styles["page"]} ${className}`}
        aria-busy={busy || undefined}
      >
        {children}
      </div>
    </div>
  );
}

export function Grid(props: {
  state: ImportState;
  checks: PostedCheck[];
  connected: boolean;
  reading: boolean;
  error: string | null;
  selected: Selection;
  onSelect: (selection: Selection) => void;
  onChoose: (repo: string, choice: ProjectChoice) => void;
  onRead: () => void;
  onConnect: () => void;
  onDisconnect?: () => void;
  extras?: GridExtras;
}) {
  const { state, checks, selected, extras } = props;
  const checkedRepos = useMemo(
    () => new Set(checks.map((check) => check.repo)),
    [checks],
  );
  const choice = useCallback(
    (project: ImportedProject) => choiceFor(state, project, checkedRepos),
    [state, checkedRepos],
  );
  const shown = useMemo(
    () => state.projects.filter((project) => choice(project).show),
    [state.projects, choice],
  );
  const hidden = useMemo(
    () => state.projects.filter((project) => !choice(project).show),
    [state.projects, choice],
  );
  const [allHidden, setAllHidden] = useState(false);
  const attention = useMemo(
    () => needsYou(state.projects, choice),
    [state.projects, choice],
  );
  const cell = useMemo(() => {
    const map = new Map<string, PostedCheck>();
    for (const check of checks) {
      map.set(`${check.repo}|${check.analysis}`, check);
    }
    return map;
  }, [checks]);
  const selectedProject = selected
    ? state.projects.find((project) => project.fullName === selected.repo)
    : undefined;
  const selectedCheck = selected?.analysis
    ? cell.get(`${selected.repo}|${selected.analysis}`)
    : undefined;

  return (
    <Host className={selectedProject ? styles["withInspector"] : ""}>
      <div className={styles["main"]}>
        <header className={styles["head"]}>
          <h1 className={fi["title"]}>
            {attention.length === 0
              ? "Nothing needs you"
              : `${attention.length} ${attention.length === 1 ? "thing needs" : "things need"} you`}
          </h1>
          {attention.length > 0 ? (
            <p className={styles["attention"]}>
              {attention.map((item) => (
                <Button
                  variant="surface"
                  key={item.text}
                  type="button"
                  onClick={() => props.onSelect({ repo: item.repo })}
                >
                  {item.text}
                </Button>
              ))}
            </p>
          ) : null}
          <p className={styles["meta"]}>
            Read {ago(state.importedAt)} ago from github.com/{state.login}
            {state.source === "push" ? ", pushed from your machine" : ""}.{" "}
            {props.connected ? (
              <Button
                variant="surface"
                type="button"
                className={styles["link"]}
                onClick={props.onRead}
                disabled={props.reading}
              >
                {props.reading ? "Reading…" : "Read again"}
              </Button>
            ) : null}
          </p>
          {extras ? (
            <ShareBar shareUrl={extras.shareUrl} onChange={extras.reload} />
          ) : null}
          {props.error ? (
            <p className={styles["notice"]}>{props.error}</p>
          ) : null}
        </header>

        <div
          className={styles["grid"]}
          role="table"
          // It scrolls sideways on a phone, so the keyboard must reach it.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          aria-label="Your projects and their checks"
        >
          <div className={styles["groupRow"]} role="row">
            <span className={styles["projectCol"]} />
            <span className={styles["nightly"]} role="columnheader">
              Every night
            </span>
            <span className={styles["agentGroup"]} role="columnheader">
              Your agent, on your plan
            </span>
          </div>
          <div className={styles["headRow"]} role="row">
            <span className={styles["projectCol"]} role="columnheader">
              Project
            </span>
            <span className={styles["siteCol"]} role="columnheader">
              Site
            </span>
            <span className={styles["deployCol"]} role="columnheader">
              Deploys
            </span>
            {ANALYSES.map((analysis) => (
              <span
                key={analysis.key}
                className={styles["cellCol"]}
                role="columnheader"
              >
                {analysis.label}
              </span>
            ))}
          </div>
          {shown.map((project) => (
            <div key={project.fullName} className={styles["row"]} role="row">
              <Button
                variant="surface"
                type="button"
                className={`${styles["projectCol"]} ${styles["project"]}`}
                onClick={() => props.onSelect({ repo: project.fullName })}
                aria-pressed={
                  selected?.repo === project.fullName && !selected.analysis
                }
              >
                <Favicon
                  url={project.liveUrl}
                  name={choice(project).title ?? project.name}
                />
                <span>
                  <strong>{choice(project).title ?? project.name}</strong>
                  <em
                    className={
                      stageLabel(project) === "Preview only"
                        ? styles["late"]
                        : undefined
                    }
                  >
                    {stageLabel(project)}
                  </em>
                </span>
              </Button>
              <span className={`${styles["siteCol"]} ${styles["mono"]}`}>
                {project.liveStatus ?? "—"}
              </span>
              <span className={styles["deployCol"]}>
                <DeployStrip history={project.deployHistory} />
              </span>
              {ANALYSES.map((analysis) => {
                const check = cell.get(`${project.fullName}|${analysis.key}`);
                const active =
                  selected?.repo === project.fullName &&
                  selected.analysis === analysis.key;
                return (
                  <Button
                    variant="surface"
                    key={analysis.key}
                    type="button"
                    className={`${styles["cellCol"]} ${check ? styles["cell"] : styles["empty"]} ${active ? styles["active"] : ""}`}
                    // An older result fades its bar, not its words: faded
                    // words stop being readable.
                    style={
                      check && !active
                        ? ({ "--fade": checkOpacity(check) } as CSSProperties)
                        : undefined
                    }
                    onClick={() =>
                      props.onSelect({
                        repo: project.fullName,
                        analysis: analysis.key,
                      })
                    }
                    aria-label={`${analysis.label} for ${project.name}: ${check ? check.verdict : "not run"}`}
                  >
                    {check ? (
                      <>
                        <span
                          className={
                            check.tone === "if"
                              ? styles["late"]
                              : check.tone === "no"
                                ? styles["fail"]
                                : undefined
                          }
                        >
                          {check.verdict}
                        </span>
                        {check.value !== undefined ? (
                          <i className={styles["track"]}>
                            <b
                              style={{
                                width: `${Math.round(check.value * 100)}%`,
                              }}
                            />
                          </i>
                        ) : null}
                      </>
                    ) : (
                      <span className={styles["mono"]}>Run</span>
                    )}
                  </Button>
                );
              })}
            </div>
          ))}
          <p className={styles["meta"]}>
            Older results fade. Past 30 days they go grey until your agent runs
            them again.
          </p>
        </div>

        {hidden.length > 0 ? (
          <section className={styles["hidden"]}>
            <h2 className={styles["section"]}>
              Not on your grid ({hidden.length})
            </h2>
            <p className={styles["meta"]}>
              Someone else&apos;s, or quiet with nothing live. Pick any to bring
              it in.
            </p>
            <ul>
              {(allHidden ? hidden : hidden.slice(0, 8)).map((project) => (
                <li key={project.fullName}>
                  <Button
                    variant="surface"
                    type="button"
                    onClick={() =>
                      props.onChoose(project.fullName, {
                        ...choice(project),
                        show: true,
                      })
                    }
                  >
                    {project.fullName}
                  </Button>
                </li>
              ))}
              {hidden.length > 8 && !allHidden ? (
                <li>
                  <Button
                    variant="surface"
                    type="button"
                    className={styles["link"]}
                    onClick={() => setAllHidden(true)}
                  >
                    Show all {hidden.length}
                  </Button>
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}

        <Sources
          connected={props.connected}
          onConnect={props.onConnect}
          {...(props.onDisconnect ? { onDisconnect: props.onDisconnect } : {})}
          shown={shown}
          checks={checks}
        />
        {extras ? (
          <AgentsSection agents={extras.agents} onChange={extras.reload} />
        ) : null}
      </div>

      {selectedProject ? (
        <aside className={styles["inspector"]} aria-label="Details">
          <div className={styles["inspectorHead"]}>
            <span>
              {choice(selectedProject).title ?? selectedProject.name}
              {selected?.analysis
                ? `, ${ANALYSES.find((a) => a.key === selected.analysis)?.label.toLowerCase()}`
                : ""}
            </span>
            <Button
              variant="surface"
              type="button"
              aria-label="Close"
              onClick={() => props.onSelect(null)}
            >
              ×
            </Button>
          </div>
          {selected?.analysis ? (
            selectedCheck ? (
              <>
                <CheckDetail check={selectedCheck} />
                {extras ? (
                  <HandoffBox
                    repo={selectedProject.fullName}
                    kind="check"
                    analysis={selected.analysis}
                    handoffs={extras.handoffs}
                    agents={extras.agents}
                    onChange={extras.reload}
                  />
                ) : null}
              </>
            ) : (
              <>
                <NotRun
                  project={selectedProject}
                  analysis={selected.analysis}
                />
                {extras ? (
                  <HandoffBox
                    repo={selectedProject.fullName}
                    kind="check"
                    analysis={selected.analysis}
                    handoffs={extras.handoffs}
                    agents={extras.agents}
                    onChange={extras.reload}
                  />
                ) : null}
              </>
            )
          ) : (
            <>
              <ProjectDetail
                project={selectedProject}
                choice={choice(selectedProject)}
                onChoose={(next) =>
                  props.onChoose(selectedProject.fullName, next)
                }
              />
              {extras ? (
                <HandoffBox
                  repo={selectedProject.fullName}
                  kind="fix"
                  {...(attention.find(
                    (item) => item.repo === selectedProject.fullName,
                  )
                    ? {
                        problem: attention.find(
                          (item) => item.repo === selectedProject.fullName,
                        )!.text,
                      }
                    : {})}
                  handoffs={extras.handoffs}
                  agents={extras.agents}
                  onChange={extras.reload}
                />
              ) : null}
            </>
          )}
        </aside>
      ) : null}
    </Host>
  );
}

function CheckDetail({ check }: { check: PostedCheck }) {
  const ranBy = checkRanBy(check);
  const age = checkAgeDays(check);
  return (
    <div className={styles["inspectorBody"]}>
      <p className={styles["verdict"]}>{check.verdict}</p>
      {check.detail ? <p className={styles["body"]}>{check.detail}¹</p> : null}
      {check.simulated ? (
        <p className={styles["lateText"]}>
          Simulated, not real customers. A real pilot outranks this.
        </p>
      ) : null}
      {check.nextStep ? (
        <div className={styles["next"]}>
          <span className={styles["meta"]}>Next step</span>
          <p>{check.nextStep}</p>
        </div>
      ) : null}
      <p className={styles["footnote"]}>
        ¹ {check.source || "No source given"}, run{" "}
        {age === 0 ? "today" : `${age}d ago`} by {ranBy.name}
        {ranBy.unchecked ? " · unchecked" : null}
        {ranBy.says ? ` · says ${ranBy.says}` : null}
      </p>
    </div>
  );
}

function NotRun({
  project,
  analysis,
}: {
  project: ImportedProject;
  analysis: AnalysisKey;
}) {
  const label = ANALYSES.find((a) => a.key === analysis)?.label.toLowerCase();
  return (
    <div className={styles["inspectorBody"]}>
      <p className={styles["verdict"]}>Not run yet.</p>
      <p className={styles["body"]}>
        Your agent runs the {label} check on {project.name} and records it here.
        It runs on your machine or plan; Buffalo Projects only keeps the result.
      </p>
    </div>
  );
}

function ProjectDetail(props: {
  project: ImportedProject;
  choice: ProjectChoice;
  onChoose: (choice: ProjectChoice) => void;
}) {
  const { project } = props;
  return (
    <div className={styles["inspectorBody"]}>
      {project.liveUrl ? (
        <a
          className={styles["address"]}
          href={project.liveUrl}
          target="_blank"
          rel="noreferrer"
        >
          {project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      ) : (
        <p className={styles["verdict"]}>No public address yet.</p>
      )}
      <p className={styles["body"]}>
        {project.description ?? "No description on GitHub."}{" "}
        {project.commits30d}
        {project.commitsCapped ? "+" : ""} commits in 30 days
        {project.agentCommits30d
          ? `, ${project.agentCommits30d} co-written by ${project.agents.join(" and ")}`
          : ""}
        .
      </p>
      {project.lastCommit ? (
        <p className={`${styles["footnote"]} ${styles["mono"]}`}>
          {project.lastCommit.sha} {project.lastCommit.message}
        </p>
      ) : null}
      <div className={styles["next"]}>
        <span className={styles["meta"]}>Deploys, newest first</span>
        <DeployStrip history={project.deployHistory} />
      </div>
      {project.findings.length > 0 ? (
        <ul className={styles["findings"]}>
          {project.findings.map((finding) => (
            <li key={finding}>{finding}</li>
          ))}
        </ul>
      ) : null}
      <Button
        variant="surface"
        type="button"
        className={styles["secondary"]}
        onClick={() => props.onChoose({ ...props.choice, show: false })}
      >
        Take off my grid
      </Button>
    </div>
  );
}

function Sources(props: {
  connected: boolean;
  onConnect: () => void;
  onDisconnect?: () => void;
  shown: ImportedProject[];
  checks: PostedCheck[];
}) {
  const preview = props.shown.find((project) => isPreviewUrl(project.liveUrl));
  const rows = [
    {
      name: props.connected ? "GitHub" : "Connect GitHub",
      change: props.connected
        ? "Repositories, deploys and commits, read nightly"
        : "Your pushed snapshot becomes a nightly read",
      action: props.connected ? null : "Connect",
    },
    {
      name: "Vercel",
      change: preview
        ? `${preview.name}: a preview link becomes its real domain`
        : "Real domains and traffic",
      action: "Not built yet",
    },
    {
      name: "Stripe",
      change: "Price live becomes Revenue, read-only",
      action: "Not built yet",
    },
  ];
  return (
    <section className={styles["sources"]}>
      <h2 className={styles["section"]}>More proof, if you want it</h2>
      {rows.map((row) => (
        <div key={row.name} className={styles["source"]}>
          <span>
            <strong>{row.name}</strong>
            <em>{row.change}</em>
          </span>
          {row.action === "Connect" ? (
            <Button
              variant="surface"
              type="button"
              className={styles["secondary"]}
              onClick={props.onConnect}
            >
              Connect
            </Button>
          ) : row.action ? (
            <span className={styles["meta"]}>{row.action}</span>
          ) : props.onDisconnect ? (
            <Button
              variant="surface"
              type="button"
              className={styles["meta"]}
              onClick={props.onDisconnect}
            >
              Disconnect
            </Button>
          ) : (
            <span className={styles["meta"]}>Connected</span>
          )}
        </div>
      ))}
    </section>
  );
}

function DeployStrip({ history }: { history: DeployMark[] }) {
  if (history.length === 0) {
    return <span className={styles["mono"]}>—</span>;
  }
  return (
    <span
      className={styles["strip"]}
      aria-label={`${history.filter((m) => m === "f").length} of ${history.length} recent deploys failed`}
    >
      {[...history].reverse().map((mark, index) => (
        <i key={index} data-mark={mark} />
      ))}
    </span>
  );
}

// Served through /api/project-import/icon so the site CSP needn't allow
// every project's host.
function Favicon({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const host = useMemo(() => {
    try {
      return url ? new URL(url).hostname : null;
    } catch {
      return null;
    }
  }, [url]);
  if (!host || failed) {
    return (
      <span className={styles["letter"]} aria-hidden="true">
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      className={styles["favicon"]}
      src={`/api/project-import/icon?host=${encodeURIComponent(host)}`}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}
