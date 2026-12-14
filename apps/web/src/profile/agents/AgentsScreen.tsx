"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";

import styles from "./Agents.module.css";
import { agentsApi, type AgentsApi } from "./agentsApi";

import { Link } from "@/components/common/Link";
import {
  DetailEvent,
  DetailFeed,
  DetailHead,
  DetailPage,
  DetailSection,
} from "@/components/patterns/Detail";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { initials } from "@/components/ui/initials";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tag } from "@/components/ui/Tag";
import { ConnectAgent } from "@/profile/public/record/ConnectAgent";
import {
  kindVerb,
  SCOPE_WORDS,
  type AgentActivity,
  type AgentRow,
  type AgentsView,
} from "@/projectRecord/agentsContract";
import { AGENT_MCP_URL, hostedSnippets } from "@/projectRecord/connect";
import { useAuthStore } from "@/stores/authStore";
import { timeAgo } from "@/time/ago";

type Project = AgentsView["projects"][number];

const KEY_SCOPES = ["read", "record", "sources", "manage", "team"] as const;
const DEFAULT_SCOPES: readonly string[] = ["read", "record"];

/** Where a line of activity opens: the project's own room. */
export const projectHref = (projectId: string) =>
  `/app?project=${encodeURIComponent(projectId)}`;

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

function copyOut(text: string, what: string) {
  void navigator.clipboard.writeText(text).then(
    () => say({ look: "toast", text: `${what} copied`, irreversible: true }),
    () => failed("Select it and copy instead"),
  );
}

function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/**
 * Agents: every agent connected to your projects, what each may do and
 * reach, what it recorded over twelve weeks, and a way to stop it. Agents are
 * people's tools here, so the page reads them from the record, never logs.
 */
export function AgentsScreen({ api = agentsApi }: { api?: AgentsApi }) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);

  const toSignIn = useCallback(
    () => router.replace(`/signin?redirect=${encodeURIComponent("/agents")}`),
    [router],
  );

  return (
    <AgentsBody
      api={api}
      uid={uid}
      ready={initialized}
      onSignedOut={toSignIn}
    />
  );
}

/** The page itself, given who is signed in; it never reads the session. */
export function AgentsBody({
  api,
  uid,
  ready,
  onSignedOut,
}: {
  api: AgentsApi;
  uid: string | null;
  ready: boolean;
  onSignedOut: () => void;
}) {
  const [view, setView] = useState<AgentsView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setView(await api.read());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your agents didn’t load.");
    }
  }, [api]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    if (!uid) {
      onSignedOut();
      return;
    }
    void reload();
  }, [ready, uid, reload, onSignedOut]);

  const agents = view?.agents ?? [];
  const recorded = agents.reduce(
    (sum, agent) => sum + agent.weeks.reduce((a, b) => a + b, 0),
    0,
  );

  return (
    <DetailPage
      trail={[{ label: "Agents" }]}
      sideFirst={view !== null && agents.length === 0}
      side={
        <ConnectRail
          api={api}
          projects={view?.projects ?? []}
          onMinted={() => void reload()}
        />
      }
    >
      <DetailHead
        title="Agents"
        lede="Every agent connected to your projects: what it may do, what it recorded, and a way to stop it."
        figures={
          view
            ? [
                {
                  value: agents.length.toLocaleString("en-US"),
                  label: "connected",
                },
                {
                  value: recorded.toLocaleString("en-US"),
                  label: "recorded in 12 weeks",
                },
              ]
            : undefined
        }
      />
      <DetailSection
        id="agents-connected"
        title="Connected"
        count={view ? agents.length : undefined}
      >
        {error ? (
          <div className={styles["notice"]} role="alert">
            <p>{error}</p>
            <Button variant="secondary" size="sm" onClick={() => void reload()}>
              Try again
            </Button>
          </div>
        ) : view === null ? (
          <Waiting />
        ) : agents.length === 0 ? (
          <p className={styles["empty"]}>
            No agent connected yet. Add the address on this page to Claude,
            ChatGPT, Cursor or Codex and say yes when it asks; it shows here
            under its own name.
          </p>
        ) : (
          <ul className={styles["agents"]}>
            {agents.map((agent) => (
              <AgentItem
                key={agent.id}
                agent={agent}
                projects={view.projects}
                api={api}
                onChanged={() => void reload()}
              />
            ))}
          </ul>
        )}
      </DetailSection>
      <DetailSection
        id="agents-recent"
        title="Recent activity"
        count={view ? view.recent.length : undefined}
      >
        {view === null ? null : view.recent.length === 0 ? (
          <p className={styles["empty"]}>
            Nothing recorded by an agent in the last twelve weeks.
          </p>
        ) : (
          <DetailFeed>
            {view.recent.map((line) => (
              <ActivityLine key={`${line.projectId}/${line.id}`} line={line} />
            ))}
          </DetailFeed>
        )}
      </DetailSection>
    </DetailPage>
  );
}

function Waiting() {
  return (
    <div
      className={styles["agents"]}
      aria-busy="true"
      aria-label="Loading your agents"
    >
      {[0, 1].map((row) => (
        <div key={row} className={styles["agent"]}>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-2 h-3 w-64" />
        </div>
      ))}
    </div>
  );
}

function ActivityLine({ line }: { line: AgentActivity }) {
  const verb = kindVerb(line.kind);
  return (
    <DetailEvent
      mark={initials(line.agentName)}
      line={
        <>
          {verb}: {line.title}
        </>
      }
      when={timeAgo(line.at, Date.now(), "short")}
      note={
        <>
          {line.agentName}
          {line.yours ? "" : ", a teammate’s agent,"} on{" "}
          <Link href={projectHref(line.projectId)}>{line.projectName}</Link>
        </>
      }
    />
  );
}

/** Twelve weeks of what one agent recorded, a bar a week, this week last. */
export function WeeksChart({ weeks }: { weeks: readonly number[] }) {
  const total = weeks.reduce((a, b) => a + b, 0);
  const peak = Math.max(1, ...weeks);
  const thisWeek = weeks.at(-1) ?? 0;
  const label = `${plural(total, "event")} recorded in 12 weeks, ${thisWeek.toLocaleString("en-US")} this week`;
  return (
    <figure className={styles["chart"]}>
      <svg
        viewBox="0 0 120 28"
        width="120"
        height="28"
        role="img"
        aria-label={label}
        className={styles["bars"]}
      >
        {weeks.map((count, index) => {
          const height = count === 0 ? 1 : Math.max(3, (count / peak) * 28);
          return (
            <rect
              // Twelve fixed weeks: the position is the identity.
              key={index}
              x={index * 10 + 1}
              y={28 - height}
              width={8}
              height={height}
              rx={1}
              data-empty={count === 0 ? "" : undefined}
            />
          );
        })}
      </svg>
      <figcaption className={styles["chartCaption"]}>
        {total === 0
          ? "Nothing in 12 weeks"
          : `${plural(total, "event")} · 12 weeks`}
      </figcaption>
    </figure>
  );
}

function reachWords(agent: AgentRow): string {
  if (agent.projects === null) {
    return "All your projects, now and later";
  }
  if (agent.projects.length === 0) {
    return "No projects you’re still on";
  }
  const names = agent.projects.map((project) => project.name);
  return names.length <= 3
    ? names.join(", ")
    : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
}

function AgentItem({
  agent,
  projects,
  api,
  onChanged,
}: {
  agent: AgentRow;
  projects: readonly Project[];
  api: AgentsApi;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<"name" | "reach" | null>(null);
  const [busy, setBusy] = useState(false);
  const headingId = useId();

  async function run(
    work: () => Promise<void>,
    done: string,
    fallback: string,
  ) {
    setBusy(true);
    try {
      await work();
      say({ text: done, irreversible: true });
      setEditing(null);
      onChanged();
    } catch (err) {
      failed(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={styles["agent"]} aria-labelledby={headingId}>
      <div className={styles["agentWho"]}>
        <h3 id={headingId} className={styles["agentName"]}>
          {agent.name}
        </h3>
        <Tag tone="muted" size="sm">
          {agent.via === "sign-in" ? "Signed in" : "Key"}
        </Tag>
      </div>
      <WeeksChart weeks={agent.weeks} />
      <dl className={styles["facts"]}>
        <div>
          <dt>May</dt>
          <dd>{agent.scopes.map((scope) => SCOPE_WORDS[scope]).join(" · ")}</dd>
        </div>
        <div>
          <dt>Reaches</dt>
          <dd>{reachWords(agent)}</dd>
        </div>
        <div>
          <dt>Last recorded</dt>
          <dd>
            {agent.lastRecordedAt
              ? timeAgo(agent.lastRecordedAt)
              : `Nothing yet · added ${timeAgo(agent.createdAt)}`}
          </dd>
        </div>
      </dl>
      {editing === "name" ? (
        <RenameForm
          agent={agent}
          busy={busy}
          onCancel={() => setEditing(null)}
          onSave={(name) =>
            void run(
              () => api.change(agent.id, { name }),
              `Renamed to ${name}`,
              "Couldn’t rename it.",
            )
          }
        />
      ) : editing === "reach" ? (
        <ReachForm
          agent={agent}
          projects={projects}
          busy={busy}
          onCancel={() => setEditing(null)}
          onSave={(projectIds) =>
            void run(
              () => api.change(agent.id, { projectIds }),
              projectIds === null
                ? `${agent.name} reaches all your projects`
                : `${agent.name} reaches ${plural(projectIds.length, "project")}`,
              "Couldn’t change its projects.",
            )
          }
        />
      ) : (
        <div className={styles["actions"]}>
          <Button variant="ghost" size="sm" onClick={() => setEditing("name")}>
            Rename
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setEditing("reach")}>
            Choose projects
          </Button>
          <ConfirmButton
            label="Switch off"
            confirm={`Switch ${agent.name} off for good`}
            busy={busy}
            onConfirm={() =>
              void run(
                async () => {
                  await api.revoke(agent.id);
                  // Its row is about to go: keep the keyboard on the list.
                  const heading = document.getElementById("agents-connected");
                  heading?.setAttribute("tabindex", "-1");
                  heading?.focus();
                },
                `${agent.name} switched off. What it recorded stays.`,
                "Couldn’t switch it off.",
              )
            }
          />
        </div>
      )}
    </li>
  );
}

function RenameForm({
  agent,
  busy,
  onCancel,
  onSave,
}: {
  agent: AgentRow;
  busy: boolean;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(agent.name);
  const clean = name.trim();
  return (
    <form
      className={styles["edit"]}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (clean && clean !== agent.name) {
          onSave(clean);
        }
      }}
    >
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={agent.via === "sign-in" ? 48 : 60}
          autoFocus
        />
      </Field.Root>
      <div className={styles["formActions"]}>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          status={busy ? "pending" : "idle"}
          working="Saving"
          disabled={!clean || clean === agent.name}
        >
          Save name
        </Button>
      </div>
    </form>
  );
}

function ReachForm({
  agent,
  projects,
  busy,
  onCancel,
  onSave,
}: {
  agent: AgentRow;
  projects: readonly Project[];
  busy: boolean;
  onCancel: () => void;
  onSave: (projectIds: string[] | null) => void;
}) {
  const [all, setAll] = useState(agent.projects === null);
  const [picked, setPicked] = useState<readonly string[]>(
    agent.projects?.map((project) => project.id) ?? [],
  );
  return (
    <form
      className={styles["edit"]}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSave(all ? null : [...picked]);
      }}
    >
      <ProjectPicker
        all={all}
        picked={picked}
        projects={projects}
        onAll={setAll}
        onPicked={setPicked}
      />
      <div className={styles["formActions"]}>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          status={busy ? "pending" : "idle"}
          working="Saving"
          disabled={!all && picked.length === 0}
        >
          Save projects
        </Button>
      </div>
    </form>
  );
}

function ProjectPicker({
  all,
  picked,
  projects,
  onAll,
  onPicked,
}: {
  all: boolean;
  picked: readonly string[];
  projects: readonly Project[];
  onAll: (all: boolean) => void;
  onPicked: (picked: readonly string[]) => void;
}) {
  return (
    <fieldset className={styles["picker"]}>
      <legend className={styles["legend"]}>It reaches</legend>
      <Checkbox
        label="All my projects, now and later"
        checked={all}
        onCheckedChange={(checked) => onAll(checked)}
      />
      {all
        ? null
        : projects.map((project) => (
            <Checkbox
              key={project.id}
              label={project.name}
              checked={picked.includes(project.id)}
              onCheckedChange={(checked) =>
                onPicked(
                  checked
                    ? [...picked, project.id]
                    : picked.filter((id) => id !== project.id),
                )
              }
            />
          ))}
      {!all && projects.length === 0 ? (
        <p className={styles["note"]}>You’re not on a project yet.</p>
      ) : null}
    </fieldset>
  );
}

function ConnectRail({
  api,
  projects,
  onMinted,
}: {
  api: AgentsApi;
  projects: readonly Project[];
  onMinted: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [minted, setMinted] = useState<{ label: string; token: string } | null>(
    null,
  );
  return (
    <section className={styles["rail"]} aria-labelledby="agents-connect">
      <h2 id="agents-connect" className={styles["railTitle"]}>
        Connect an agent
      </h2>
      <ConnectAgent showConnected={false} folded />
      <div className={styles["keyBlock"]}>
        <h3 className={styles["subTitle"]}>Or make a key</h3>
        {minted ? (
          <MintedKey
            {...minted}
            onDone={() => {
              setMinted(null);
              onMinted();
            }}
          />
        ) : adding ? (
          <MakeKey
            api={api}
            projects={projects}
            onCancel={() => setAdding(false)}
            onMinted={(label, token) => {
              setAdding(false);
              setMinted({ label, token });
            }}
          />
        ) : (
          <>
            <p className={styles["note"]}>
              For a client that can’t sign in: a key you paste, with only the
              permissions and projects you pick.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAdding(true)}
            >
              Make a key
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

function MakeKey({
  api,
  projects,
  onCancel,
  onMinted,
}: {
  api: AgentsApi;
  projects: readonly Project[];
  onCancel: () => void;
  onMinted: (label: string, token: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<readonly string[]>(DEFAULT_SCOPES);
  const [all, setAll] = useState(true);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [working, setWorking] = useState(false);
  const name = label.trim();
  const ready =
    Boolean(name) && scopes.length > 0 && (all || picked.length > 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) {
      return;
    }
    setWorking(true);
    try {
      onMinted(
        name,
        await api.mint({
          label: name,
          scopes,
          projectIds: all ? null : picked,
        }),
      );
    } catch (err) {
      failed(err instanceof Error ? err.message : "Couldn’t make the key.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className={styles["edit"]} onSubmit={(event) => void submit(event)}>
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={60}
          placeholder="Claude on my laptop"
          autoFocus
        />
      </Field.Root>
      <fieldset className={styles["picker"]}>
        <legend className={styles["legend"]}>It may</legend>
        {KEY_SCOPES.map((scope) => (
          <Checkbox
            key={scope}
            label={SCOPE_WORDS[scope]}
            checked={scopes.includes(scope)}
            onCheckedChange={(checked) =>
              setScopes((current) =>
                checked
                  ? [...current, scope]
                  : current.filter((value) => value !== scope),
              )
            }
          />
        ))}
      </fieldset>
      <ProjectPicker
        all={all}
        picked={picked}
        projects={projects}
        onAll={setAll}
        onPicked={setPicked}
      />
      <div className={styles["formActions"]}>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          status={working ? "pending" : "idle"}
          working="Making"
          disabled={!ready}
        >
          Make key
        </Button>
      </div>
    </form>
  );
}

function MintedKey({
  label,
  token,
  onDone,
}: {
  label: string;
  token: string;
  onDone: () => void;
}) {
  return (
    <div className={styles["edit"]}>
      <p className={styles["note"]}>
        {label}’s key, shown once. Give your agent {AGENT_MCP_URL} with this key
        as a bearer token.
      </p>
      <code className={styles["secret"]}>{token}</code>
      {hostedSnippets(token).map((snippet) => (
        <div key={snippet.client} className={styles["snippet"]}>
          <p className={styles["note"]}>{snippet.client}</p>
          <pre className={styles["secret"]}>{snippet.code}</pre>
        </div>
      ))}
      <div className={styles["formActions"]}>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => copyOut(token, "Key")}
        >
          Copy key
        </Button>
        <Button size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
