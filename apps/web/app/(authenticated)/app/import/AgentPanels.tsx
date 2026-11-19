"use client";

import {
  type CreateHandoffRequest,
  type Handoff,
  type AnalysisKey,
} from "@buffalo/schema";
import { useState } from "react";
import { z } from "zod";

import styles from "./Import.module.css";

import {
  type ConnectAgentRequest,
  PERSONAL_AGENTS,
  type PersonalAgent,
  type PersonalAgentKey,
} from "@/agentDelegation/repositoryHandoffs";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { getIdToken } from "@/lib/http/getIdToken";
import fi from "@/profile/Instrument.module.css";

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
  return (
    <section className={styles["group"]} aria-labelledby="import-share">
      <h2 id="import-share" className={styles["groupLabel"]}>
        Share
      </h2>
      <div className={styles["line"]}>
        <span className={styles["lineName"]}>Read-only link</span>
        {props.shareUrl ? (
          <span className={styles["link"]}>
            <input
              readOnly
              value={props.shareUrl}
              aria-label="Share link"
              onFocus={(event) => event.currentTarget.select()}
            />
          </span>
        ) : (
          <span className={styles["lineNote"]}>Only you can see this.</span>
        )}
        <span className={styles["actions"]}>
          {props.shareUrl ? (
            <>
              <button
                type="button"
                className={fi["quiet"]}
                data-size="small"
                onClick={() => {
                  copy(props.shareUrl ?? "");
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                className={fi["quiet"]}
                data-size="small"
                disabled={busy}
                onClick={() => void run("DELETE")}
              >
                Turn off
              </button>
            </>
          ) : (
            <button
              type="button"
              className={fi["quiet"]}
              data-size="small"
              disabled={busy}
              onClick={() => void run("POST")}
            >
              Share a read-only link
            </button>
          )}
        </span>
      </div>
    </section>
  );
}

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
          <span className={fi["mono"]}>
            {STATUS_TEXT[open.status]}
            {open.claimedBy ? ` (${open.claimedBy})` : ""}
          </span>
          <p>
            {props.agents.length > 0
              ? `${props.agents.map((agent) => agent.label).join(", ")} can pick it up, or run it on your machine:`
              : "Run it on your machine, where your code and Claude Code already are:"}
          </p>
          <code className={styles["command"]}>{CLI} work</code>
          <span className={styles["actions"]}>
            <button
              type="button"
              className={fi["quiet"]}
              data-size="small"
              onClick={() => copy(open.brief)}
            >
              Copy the brief for any agent
            </button>
            <button
              type="button"
              className={fi["quiet"]}
              data-size="small"
              onClick={() => void cancel(open.id)}
            >
              Call it off
            </button>
          </span>
        </>
      ) : (
        <Button
          variant="move"
          size="sm"
          onClick={() => void start()}
          working={busy ? "Queuing" : undefined}
        >
          {props.kind === "fix" ? "Fix with your agent" : "Run with your agent"}
        </Button>
      )}
      {last && !open ? (
        <p>
          Last time: {last.result?.summary.slice(0, 240)}
          {last.result?.url ? (
            <>
              {" "}
              <a href={last.result.url} target="_blank" rel="noreferrer">
                Open
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {problem ? <p className={styles["problem"]}>{problem}</p> : null}
    </div>
  );
}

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
    <section className={styles["group"]} aria-labelledby="import-agents">
      <h2 id="import-agents" className={styles["groupLabel"]}>
        Your agents
      </h2>
      {props.agents.map((agent) => (
        <div key={agent.id} className={styles["line"]}>
          <span className={styles["lineName"]}>{agent.label}</span>
          <span className={styles["lineNote"]}>
            {agent.webhookUrl
              ? `Told about new work at ${new URL(agent.webhookUrl).host}`
              : "Checks for work with your API key"}
          </span>
          <button
            type="button"
            className={fi["quiet"]}
            data-size="small"
            onClick={() => void remove(agent.id)}
          >
            Remove
          </button>
        </div>
      ))}
      {picking ? (
        <div className={styles["panel"]}>
          <span
            className={styles["chips"]}
            role="group"
            aria-label="Which agent"
          >
            {PERSONAL_AGENTS.map((agent) => (
              <button
                key={agent.key}
                type="button"
                className={styles["chip"]}
                aria-pressed={choice === agent.key}
                onClick={() => {
                  setChoice(agent.key);
                  setSetup(null);
                }}
              >
                {agent.label}
              </button>
            ))}
          </span>
          {door === "http" ? (
            <label className={styles["field"]}>
              Webhook, if your agent can receive one (optional)
              <input
                type="url"
                placeholder="https://…"
                value={webhook}
                onChange={(event) => setWebhook(event.target.value)}
              />
            </label>
          ) : null}
          <Button variant="move" size="sm" onClick={() => void connect()}>
            {`Connect ${PERSONAL_AGENTS.find((agent) => agent.key === choice)?.label ?? ""}`}
          </Button>
          {setup ? (
            <>
              <span className={fi["mono"]}>
                {choice === "claude-code"
                  ? "Then:"
                  : "Give your agent this, with an API key from Settings:"}
              </span>
              <pre className={styles["setup"]}>{setup}</pre>
              <span className={styles["actions"]}>
                <button
                  type="button"
                  className={fi["quiet"]}
                  data-size="small"
                  onClick={() => copy(setup)}
                >
                  Copy
                </button>
                <a
                  className={fi["quiet"]}
                  data-size="small"
                  href="/app/settings"
                >
                  Get an API key
                </a>
              </span>
            </>
          ) : null}
          {problem ? <p className={styles["problem"]}>{problem}</p> : null}
        </div>
      ) : (
        <div className={styles["panel"]}>
          <button
            type="button"
            className={fi["quiet"]}
            data-size="small"
            onClick={() => setPicking(true)}
          >
            <Icon name="plus" size={14} />
            Connect an agent
          </button>
        </div>
      )}
    </section>
  );
}
