"use client";

import {
  type CreateHandoffRequest,
  type Handoff,
  type AnalysisKey,
} from "@buffalo/schema";
import { useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { getIdToken } from "@/lib/http/getIdToken";
import {
  type ConnectAgentRequest,
  PERSONAL_AGENTS,
  type PersonalAgent,
  type PersonalAgentKey,
} from "@/agentDelegation/repositoryHandoffs";
import styles from "@/projectImport/ui/ProjectGrid.module.css";

export async function call<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await getIdToken();
  const headers = new Headers({ Accept: "application/json" });
  if (init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(path, { ...init, headers });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = errorBodySchema.safeParse(payload);
    throw new Error(
      failure.success ? failure.data.error : "Something went wrong",
    );
  }
  // SAFETY: every caller names the JSON shape its own /api/project-import route
  // returns; those routes build the body from typed values with buildJson.
  return payload as T;
}

export type Request = typeof call;

function copy(text: string) {
  void navigator.clipboard?.writeText(text);
}

const CLI = "npx buffalo-projects";

const errorBodySchema = z.object({ error: z.string() });

// ── Share ────────────────────────────────────────────────────────────────

export function ShareBar(props: {
  shareUrl: string | null;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const run = async (method: "POST" | "DELETE") => {
    setBusy(true);
    try {
      await call("/api/project-import/share", { method });
      props.onChange();
    } finally {
      setBusy(false);
    }
  };
  if (!props.shareUrl) {
    return (
      <p className={styles["shareBar"]}>
        Only you can see this.{" "}
        <Button
          variant="surface"
          type="button"
          className={styles["link"]}
          disabled={busy}
          onClick={() => void run("POST")}
        >
          Share a read-only link
        </Button>
      </p>
    );
  }
  return (
    <p className={styles["shareBar"]}>
      <span>
        Anyone with this link sees the projects on your grid, not their details:
      </span>
      <Input
        variant="surface"
        readOnly
        value={props.shareUrl}
        aria-label="Share link"
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button
        variant="surface"
        type="button"
        className={styles["link"]}
        onClick={() => {
          copy(props.shareUrl ?? "");
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
      <Button
        variant="surface"
        type="button"
        className={styles["link"]}
        disabled={busy}
        onClick={() => void run("DELETE")}
      >
        Turn off
      </Button>
    </p>
  );
}

// ── Hand work to an agent ────────────────────────────────────────────────

const STATUS_TEXT: Record<Handoff["status"], string> = {
  queued: "Waiting for your agent",
  claimed: "Your agent is on it",
  done: "Done",
  failed: "Your agent couldn't finish",
  cancelled: "Called off",
};

export function HandoffBox(props: {
  repo: string;
  kind: "fix" | "check";
  analysis?: AnalysisKey;
  problem?: string;
  handoffs: Handoff[];
  agents: PersonalAgent[];
  onChange: () => void;
  request?: Request;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const mine = props.handoffs.filter(
    (handoff) =>
      handoff.repo === props.repo &&
      handoff.kind === props.kind &&
      (props.kind === "fix" || handoff.analysis === props.analysis),
  );
  const open = mine.find(
    (handoff) => handoff.status === "queued" || handoff.status === "claimed",
  );
  const last = mine.find(
    (handoff) => handoff.status === "done" || handoff.status === "failed",
  );

  const start = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const body: CreateHandoffRequest = {
        repo: props.repo,
        kind: props.kind,
      };
      if (props.analysis) {
        body.analysis = props.analysis;
      }
      if (props.problem) {
        body.problem = props.problem;
      }
      await (props.request ?? call)("/api/project-import/handoffs", {
        method: "POST",
        body: JSON.stringify(body),
      });
      props.onChange();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't queue it");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id: string) => {
    await call(`/api/project-import/handoffs/${id}/result`, {
      method: "DELETE",
    });
    props.onChange();
  };

  return (
    <div className={styles["handoff"]}>
      {open ? (
        <>
          <span className={styles["meta"]}>
            {STATUS_TEXT[open.status]}
            {open.claimedBy ? ` (${open.claimedBy})` : ""}
          </span>
          <p className={styles["body"]}>
            {props.agents.length > 0
              ? `${props.agents.map((agent) => agent.label).join(", ")} can pick it up, or run it on your machine:`
              : "Run it on your machine, where your code and Claude Code already are:"}
          </p>
          <code className={styles["command"]}>{CLI} work</code>
          <span className={styles["agents"]}>
            <Button
              variant="surface"
              type="button"
              onClick={() => copy(open.brief)}
            >
              Copy the brief for any agent
            </Button>
            <Button
              variant="surface"
              type="button"
              onClick={() => void cancel(open.id)}
            >
              Call it off
            </Button>
          </span>
        </>
      ) : (
        <Button
          variant="surface"
          type="button"
          className={styles["secondary"]}
          disabled={busy}
          onClick={() => void start()}
        >
          {busy
            ? "Queuing…"
            : props.kind === "fix"
              ? "Fix with your agent"
              : "Run with your agent"}
        </Button>
      )}
      {last && !open ? (
        <p className={styles["footnote"]}>
          Last time: {last.result?.summary.slice(0, 240)}
          {last.result?.url ? (
            <>
              {" "}
              <a
                className={styles["link"]}
                href={last.result.url}
                target="_blank"
                rel="noreferrer"
              >
                Open
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {problem ? <p className={styles["notice"]}>{problem}</p> : null}
    </div>
  );
}

// ── Your agents ──────────────────────────────────────────────────────────

export function AgentsSection(props: {
  agents: PersonalAgent[];
  onChange: () => void;
  /** Swappable for tests; defaults to the signed-in request. */
  request?: Request;
}) {
  const [picking, setPicking] = useState(false);
  const [choice, setChoice] = useState<PersonalAgentKey>("claude-code");
  const [webhook, setWebhook] = useState("");
  const [setup, setSetup] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const connect = async () => {
    setProblem(null);
    try {
      const body: ConnectAgentRequest = { agent: choice };
      if (webhook.trim()) {
        body.webhookUrl = webhook.trim();
      }
      const result = await (props.request ?? call)<{ setupPrompt: string }>(
        "/api/project-import/personal-agents",
        {
          method: "POST",
          body: JSON.stringify(body),
        },
      );
      setSetup(
        choice === "claude-code"
          ? `In a terminal on the machine with your code:\n\n${CLI} login\n${CLI} work --watch\n\nIt finds each repository on your machine, hands the brief to Claude Code there, and reports back here. Add --agent "codex exec {prompt}" to use another CLI.`
          : result.setupPrompt,
      );
      setWebhook("");
      props.onChange();
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Couldn't connect it",
      );
    }
  };

  const remove = async (id: string) => {
    await call("/api/project-import/personal-agents", {
      method: "DELETE",
      body: JSON.stringify({ id }),
    });
    props.onChange();
  };

  const door = PERSONAL_AGENTS.find((agent) => agent.key === choice)?.door;

  return (
    <section className={styles["sources"]}>
      <h2 className={styles["section"]}>Your agents</h2>
      <p className={styles["meta"]}>
        They take work from this grid and report back. They run on your machine
        or your account; Buffalo Projects never runs them.
      </p>
      {props.agents.map((agent) => (
        <div key={agent.id} className={styles["source"]}>
          <span>
            <strong>{agent.label}</strong>
            <em>
              {agent.webhookUrl
                ? `Told about new work at ${new URL(agent.webhookUrl).host}`
                : "Checks for work with your API key"}
            </em>
          </span>
          <Button
            variant="surface"
            type="button"
            className={styles["meta"]}
            onClick={() => void remove(agent.id)}
          >
            Remove
          </Button>
        </div>
      ))}
      {picking ? (
        <div className={styles["handoff"]}>
          <span
            className={styles["agents"]}
            role="group"
            aria-label="Which agent"
          >
            {PERSONAL_AGENTS.map((agent) => (
              <Button
                variant="surface"
                key={agent.key}
                type="button"
                aria-pressed={choice === agent.key}
                onClick={() => {
                  setChoice(agent.key);
                  setSetup(null);
                }}
              >
                {agent.label}
              </Button>
            ))}
          </span>
          {door === "http" ? (
            <label className={styles["field"]}>
              Webhook, if your agent can receive one (optional)
              <Input
                variant="surface"
                type="url"
                placeholder="https://…"
                value={webhook}
                onChange={(event) => setWebhook(event.target.value)}
              />
            </label>
          ) : null}
          <Button
            variant="surface"
            type="button"
            className={styles["secondary"]}
            onClick={() => void connect()}
          >
            Connect{" "}
            {PERSONAL_AGENTS.find((agent) => agent.key === choice)?.label}
          </Button>
          {setup ? (
            <>
              <span className={styles["meta"]}>
                {choice === "claude-code"
                  ? "Then:"
                  : "Give your agent this, with an API key from Settings:"}
              </span>
              <pre className={styles["setup"]}>{setup}</pre>
              <span className={styles["agents"]}>
                <Button
                  variant="surface"
                  type="button"
                  onClick={() => copy(setup)}
                >
                  Copy
                </Button>
                <a className={styles["link"]} href="/app/settings">
                  Get an API key
                </a>
              </span>
            </>
          ) : null}
          {problem ? <p className={styles["notice"]}>{problem}</p> : null}
        </div>
      ) : (
        <Button
          variant="surface"
          type="button"
          className={styles["secondary"]}
          onClick={() => setPicking(true)}
        >
          Connect an agent
        </Button>
      )}
    </section>
  );
}
