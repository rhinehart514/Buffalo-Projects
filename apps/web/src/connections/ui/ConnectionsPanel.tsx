"use client";

import {
  CONNECTION_COLUMNS,
  CONNECTION_NAMES,
  type ConnectionMapping,
  type ConnectionProvider,
  type ConnectionView,
} from "@buffalo/schema";
import Link from "next/link";
import { useCallback, useEffect, useId, useState, type ReactNode } from "react";

import {
  connectionsApi,
  type ConnectionsList,
  type MyProject,
} from "./connectionsApi";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { checkCredential } from "@/connections/credential";
import { AnimatedDisclosureIcon } from "@/icons";
import { ChromeMenu } from "@/profile/chrome/ChromeMenu";
import fi from "@/profile/Instrument.module.css";
import { ago } from "@/profile/modelShared";

/** What each provider reads and how a person makes the key, in a line each. */
const WORDS: Record<
  ConnectionProvider,
  { reads: string; paste: string; placeholder: string; technical: string[] }
> = {
  stripe: {
    reads:
      "Reads your last 30 days of sales: revenue, paying customers and MRR. Read-only, and stored encrypted.",
    paste: "Restricted key",
    placeholder: "rk_live_…",
    technical: [
      "In Stripe, open Developers, API keys, and make a restricted key. Give it Read on Charges and on Subscriptions, and nothing else.",
      "Secret keys (sk_) are refused: they can move money.",
      "Reads GET /v1/charges and GET /v1/subscriptions. Revenue is succeeded charges minus refunds in the currency most of it came in.",
    ],
  },
  vercel: {
    reads:
      "Reads how each project is shipping: the latest deploy, failed deploys this week, and visitors. Read-only, and stored encrypted.",
    paste: "Access token",
    placeholder: "Vercel access token",
    technical: [
      "In Vercel, open Account Settings, Tokens, and make a token. Scope it to the team whose projects you want read.",
      "Reads GET /v9/projects and GET /v6/deployments. Visitors come from Web Analytics when the project has it.",
    ],
  },
};

const COLUMNS = (provider: ConnectionProvider) =>
  CONNECTION_COLUMNS.filter((column) => column.provider === provider)
    .map((column) => column.label)
    .join(", ");

function Disclosure({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        className={fi["quiet"]}
        data-size="small"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((now) => !now)}
      >
        <AnimatedDisclosureIcon open={open} size={14} />
        {open ? label.replace("Show", "Hide") : label}
      </button>
      <div id={id} hidden={!open} className="mt-2 flex flex-col gap-2">
        {children}
      </div>
    </div>
  );
}

/** One of the person's projects, chosen from a menu. */
function ProjectMenu({
  label,
  projects,
  value,
  onChange,
}: {
  label: string;
  projects: readonly MyProject[];
  value: string | null;
  onChange: (repo: string | null) => void;
}) {
  const current = projects.find((project) => project.id === value);
  return (
    <ChromeMenu
      label={label}
      heading={{ label: "Posts into" }}
      placement="below"
      align="start"
      rows={[
        {
          id: "none",
          label: "Not mapped",
          checked: value === null,
          onSelect: () => onChange(null),
        },
        ...projects.map((project) => ({
          id: project.id,
          label: project.name,
          checked: value === project.id,
          onSelect: () => onChange(project.id),
        })),
      ]}
      trigger={({ ref, open, menuId, toggle }) => (
        <button
          ref={ref}
          type="button"
          className={fi["quiet"]}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={label}
          onClick={toggle}
        >
          {current?.name ?? "Choose a project"}
        </button>
      )}
    />
  );
}

/** Which Vercel projects post into which of the person's own. */
function VercelMapping({
  connection,
  projects,
  onSaved,
}: {
  connection: ConnectionView;
  projects: readonly MyProject[];
  onSaved: (next: ConnectionView) => void;
}) {
  const [targets, setTargets] = useState<
    | { id: string; name: string; suggested: string | null }[]
    | "loading"
    | "failed"
    | null
  >(null);
  const [draft, setDraft] = useState<Record<string, string | null>>({});
  const [saving, setSaving] = useState(false);
  const [all, setAll] = useState(false);

  const open = async () => {
    setTargets("loading");
    try {
      const found = await connectionsApi.targets(connection.id);
      setTargets(found);
      setDraft(
        Object.fromEntries(
          found.map((target) => [
            target.id,
            connection.mappings.find((map) => map.external === target.id)
              ?.repo ??
              target.suggested ??
              null,
          ]),
        ),
      );
    } catch {
      setTargets("failed");
    }
  };

  if (targets === null) {
    return (
      <button
        type="button"
        className={fi["quiet"]}
        data-size="small"
        onClick={() => void open()}
      >
        {connection.mappings.length > 0
          ? `Posts into ${connection.mappings
              .map(
                (map) =>
                  projects.find((project) => project.id === map.repo)?.name ??
                  map.repo,
              )
              .slice(0, 2)
              .join(
                ", ",
              )}${connection.mappings.length > 2 ? ` and ${connection.mappings.length - 2} more` : ""}. Change`
          : "Choose which projects it reads"}
      </button>
    );
  }
  if (targets === "loading") {
    return (
      <p role="status" className={fi["mono"]}>
        Asking Vercel for your projects
      </p>
    );
  }
  if (targets === "failed") {
    return (
      <p role="alert" className="text-sm text-destructive">
        Vercel didn’t answer. Try again in a minute.
      </p>
    );
  }
  const ordered = [...targets].sort(
    (a, b) => Number(Boolean(draft[b.id])) - Number(Boolean(draft[a.id])),
  );
  const shown = all ? ordered : ordered.slice(0, 8);
  const save = async () => {
    setSaving(true);
    try {
      const mappings: ConnectionMapping[] = targets.flatMap((target) => {
        const repo = draft[target.id];
        return repo ? [{ external: target.id, name: target.name, repo }] : [];
      });
      onSaved(await connectionsApi.map(connection.id, mappings));
      say({
        look: "toast",
        tone: "done",
        text: "Saved. Read it now to see the first results.",
        irreversible: true,
      });
      setTargets(null);
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t save that. Try again.",
        irreversible: true,
      });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1">
        {shown.map((target) => (
          <li
            key={target.id}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <span className="min-w-0 truncate text-sm text-foreground">
              {target.name}
            </span>
            <ProjectMenu
              label={`Which of your projects ${target.name} is`}
              projects={projects}
              value={draft[target.id] ?? null}
              onChange={(repo) =>
                setDraft((now) => ({ ...now, [target.id]: repo }))
              }
            />
          </li>
        ))}
      </ul>
      {!all && ordered.length > shown.length ? (
        <button
          type="button"
          className={fi["quiet"]}
          data-size="small"
          onClick={() => setAll(true)}
        >
          Show all {ordered.length}
        </button>
      ) : null}
      <div className="flex items-center gap-3">
        <Button
          variant="move"
          size="sm"
          working={saving ? "Saving" : undefined}
          onClick={() => void save()}
        >
          Save
        </Button>
        <button
          type="button"
          className={fi["quiet"]}
          data-size="small"
          onClick={() => setTargets(null)}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function ConnectionRow({
  connection,
  projects,
  onChange,
  onGone,
}: {
  connection: ConnectionView;
  projects: readonly MyProject[];
  onChange: (next: ConnectionView) => void;
  onGone: () => void;
}) {
  const [reading, setReading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const name = CONNECTION_NAMES[connection.provider];
  const mapped = connection.mappings[0]?.repo ?? null;
  const now = Date.now();

  const read = async () => {
    setReading(true);
    try {
      const done = await connectionsApi.read(connection.id);
      if (done.connection) {
        onChange(done.connection);
      }
      if (done.outcome.ok) {
        say({
          look: "toast",
          tone: "done",
          text:
            done.outcome.count > 0
              ? `${done.outcome.count} results in Results`
              : (done.outcome.notes[0] ?? "Nothing to post yet"),
          irreversible: true,
        });
      } else {
        say({
          look: "toast",
          tone: "failed",
          text: done.outcome.why,
          irreversible: true,
        });
      }
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: `Couldn’t read ${name}. Try again.`,
        irreversible: true,
      });
    } finally {
      setReading(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await connectionsApi.disconnect(connection.id);
      say({
        look: "toast",
        tone: "done",
        text: `${name} disconnected`,
        irreversible: true,
      });
      onGone();
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t disconnect. Try again.",
        irreversible: true,
      });
      setRemoving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-foreground">
          {name} <span className={fi["mono"]}>{connection.hint}</span>
        </p>
        <p className={fi["mono"]}>
          {connection.lastReadAt
            ? `Read ${ago(connection.lastReadAt, now)} · ${connection.lastResultCount} ${connection.lastResultCount === 1 ? "result" : "results"}`
            : "Not read yet"}
        </p>
      </div>
      {connection.lastError ? (
        <p role="alert" className="text-sm text-destructive">
          {connection.lastError.message}
        </p>
      ) : null}
      {connection.provider === "stripe" ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-foreground-secondary">
          <span>Posts into</span>
          <ProjectMenu
            label="Which of your projects this Stripe account is"
            projects={projects}
            value={mapped}
            onChange={(repo) =>
              void connectionsApi
                .map(
                  connection.id,
                  repo ? [{ external: "", name: "Stripe", repo }] : [],
                )
                .then(onChange)
                .catch(() =>
                  say({
                    look: "toast",
                    tone: "failed",
                    text: "Couldn’t save that. Try again.",
                    irreversible: true,
                  }),
                )
            }
          />
        </div>
      ) : (
        <VercelMapping
          connection={connection}
          projects={projects}
          onSaved={onChange}
        />
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          className={fi["quiet"]}
          disabled={reading || connection.mappings.length === 0}
          title={
            connection.mappings.length === 0
              ? "Choose a project first"
              : undefined
          }
          onClick={() => void read()}
        >
          {reading ? "Reading…" : "Read now"}
        </button>
        <ConfirmButton
          label="Disconnect"
          confirm={`Disconnect ${name} and remove what it posted`}
          busy={removing}
          onConfirm={() => void remove()}
        />
        <Link
          href="/app?display=results"
          className={fi["quiet"]}
          data-size="small"
        >
          See in Results
        </Link>
      </div>
    </div>
  );
}

function ConnectForm({
  provider,
  onConnected,
  onCancel,
}: {
  provider: ConnectionProvider;
  onConnected: (connection: ConnectionView) => void;
  onCancel: () => void;
}) {
  const words = WORDS[provider];
  const [secret, setSecret] = useState("");
  const [teamId, setTeamId] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const id = useId();

  const submit = async () => {
    if (working) {
      return;
    }
    // The same check the server makes, so a wrong key is said before it is sent.
    const checked = checkCredential(provider, secret);
    if (!checked.ok) {
      setProblem(checked.why);
      return;
    }
    setWorking(true);
    setProblem(null);
    try {
      onConnected(
        await connectionsApi.connect({
          provider,
          secret: checked.secret,
          teamId: teamId.trim() || undefined,
        }),
      );
      setSecret("");
    } catch (cause) {
      setProblem(
        cause instanceof Error && cause.message
          ? cause.message
          : "Couldn’t connect it. Try again.",
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label htmlFor={id} className="text-sm text-foreground-secondary">
        {words.reads}
      </label>
      <Input
        id={id}
        type="password"
        autoComplete="off"
        spellCheck={false}
        aria-label={words.paste}
        aria-invalid={problem ? true : undefined}
        value={secret}
        placeholder={words.placeholder}
        onChange={(event) => {
          setSecret(event.target.value);
          setProblem(null);
        }}
        className="h-10 px-3 py-0 text-sm font-sans"
      />
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
      <Disclosure label="Show the technical details">
        {words.technical.map((line) => (
          <p key={line} className="text-xs leading-5 text-foreground-secondary">
            {line}
          </p>
        ))}
        {provider === "vercel" ? (
          <Input
            type="text"
            aria-label="Team ID, if the token is for a team"
            value={teamId}
            placeholder="Team ID (only for a team token)"
            onChange={(event) => setTeamId(event.target.value)}
            className="h-10 px-3 py-0 text-sm font-sans"
          />
        ) : null}
        <p className="text-xs leading-5 text-foreground-secondary">
          Posts as {CONNECTION_NAMES[provider]}: {COLUMNS(provider)}. Private to
          you and your team until you share a column.
        </p>
      </Disclosure>
      <div className="flex items-center gap-3">
        <Button
          variant="move"
          size="sm"
          working={working ? "Checking" : undefined}
          disabled={secret.trim().length === 0}
          type="submit"
        >
          Connect
        </Button>
        <button
          type="button"
          className={fi["quiet"]}
          data-size="small"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function ProviderBlock({
  provider,
  connections,
  projects,
  onChange,
  onGone,
  onConnected,
}: {
  provider: ConnectionProvider;
  connections: readonly ConnectionView[];
  projects: readonly MyProject[];
  onChange: (next: ConnectionView) => void;
  onGone: (id: string) => void;
  onConnected: (next: ConnectionView) => void;
}) {
  const [adding, setAdding] = useState(false);
  const name = CONNECTION_NAMES[provider];
  return (
    <div className="flex flex-col gap-3 py-3">
      {connections.map((connection) => (
        <ConnectionRow
          key={connection.id}
          connection={connection}
          projects={projects}
          onChange={onChange}
          onGone={() => onGone(connection.id)}
        />
      ))}
      {adding || connections.length === 0 ? (
        connections.length === 0 && !adding ? (
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-sm text-foreground">
              {name}{" "}
              <span className="text-foreground-secondary">
                {provider === "stripe"
                  ? "sales and customers"
                  : "deploys and visitors"}
              </span>
            </p>
            <button
              type="button"
              className={fi["quiet"]}
              onClick={() => setAdding(true)}
            >
              Connect
            </button>
          </div>
        ) : (
          <ConnectForm
            provider={provider}
            onCancel={() => setAdding(false)}
            onConnected={(next) => {
              setAdding(false);
              onConnected(next);
              say({
                look: "toast",
                tone: "done",
                text: `${name} connected. Choose where it posts.`,
                irreversible: true,
              });
            }}
          />
        )
      ) : (
        <div>
          <button
            type="button"
            className={fi["quiet"]}
            data-size="small"
            onClick={() => setAdding(true)}
          >
            Connect another {name} {provider === "stripe" ? "account" : "token"}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Outside systems that post true numbers into projects: GitHub (already
 * connected through From GitHub, shown here and not rebuilt), Vercel and
 * Stripe. A key is pasted once, kept encrypted and never shown again.
 */
export function ConnectionsPanel() {
  const [list, setList] = useState<ConnectionsList | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await connectionsApi.list());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const replace = (next: ConnectionView) =>
    setList((now) =>
      now
        ? {
            ...now,
            connections: now.connections.map((item) =>
              item.id === next.id ? next : item,
            ),
          }
        : now,
    );

  if (failed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn’t load your connections.{" "}
        <button
          type="button"
          className={fi["quiet"]}
          onClick={() => void load()}
        >
          Try again
        </button>
      </p>
    );
  }
  if (!list) {
    return (
      <div role="status" aria-label="Loading connections">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex flex-col gap-2 py-3">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-3 w-80 max-w-full" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col" data-connections>
      <div className="flex flex-wrap items-baseline justify-between gap-3 py-3">
        <p className="text-sm text-foreground">
          GitHub projects{" "}
          <span className="text-foreground-secondary">
            {list.github?.login ? `@${list.github.login}` : "repositories"}
          </span>
        </p>
        <p className="flex items-baseline gap-4 text-xs">
          {list.github ? (
            <span className={fi["word"]} data-tone="good">
              Connected
            </span>
          ) : (
            <span className="text-foreground-secondary">Not connected</span>
          )}
          <Link href="/app/import" className={fi["quiet"]} data-size="small">
            From GitHub
          </Link>
        </p>
      </div>
      {(["vercel", "stripe"] as const).map((provider) => (
        <ProviderBlock
          key={provider}
          provider={provider}
          connections={list.connections.filter(
            (item) => item.provider === provider,
          )}
          projects={list.projects}
          onChange={replace}
          onGone={(id) =>
            setList((now) =>
              now
                ? {
                    ...now,
                    connections: now.connections.filter(
                      (item) => item.id !== id,
                    ),
                  }
                : now,
            )
          }
          onConnected={(next) =>
            setList((now) =>
              now ? { ...now, connections: [...now.connections, next] } : now,
            )
          }
        />
      ))}
    </div>
  );
}
