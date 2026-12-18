"use client";

import { useEffect, useState } from "react";

import { agentClients } from "./agentClients";
import styles from "./Record.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { clientRequest } from "@/lib/http/clientRequest";
import { timeAgo } from "@/profile/public/components/checkedAgo";
import { AGENT_MCP_URL } from "@/projectRecord/connect";
import { agentKeysResponseSchema } from "@/projectRecord/contracts";

function copy(text: string, what: string) {
  void navigator.clipboard.writeText(text).then(
    () => say({ look: "toast", text: `${what} copied`, irreversible: true }),
    () =>
      say({
        look: "toast",
        tone: "failed",
        text: "Select it and copy instead",
        irreversible: true,
      }),
  );
}

type Connected =
  | { readonly status: "reading" }
  | { readonly status: "unknown" }
  | {
      readonly status: "read";
      readonly agents: readonly { label: string; lastUsedAt: string | null }[];
    };

export async function readConnectedAgents(): Promise<
  readonly { label: string; lastUsedAt: string | null }[]
> {
  const body = agentKeysResponseSchema.parse(
    await clientRequest<unknown>("/api/agent-keys", { cache: "no-store" }),
  );
  return body.keys
    .filter((key) => !key.revokedAt)
    .map((key) => ({ label: key.label, lastUsedAt: key.lastUsedAt ?? null }));
}

/** Which agents are connected, in one line: the reason to look here at all. */
function connectedLine(connected: Connected): string | null {
  if (connected.status !== "read") {
    return null;
  }
  const { agents } = connected;
  if (agents.length === 0) {
    return "No agent connected yet. Add the address below and say yes when it asks.";
  }
  const named = agents
    .slice(0, 3)
    .map((agent) =>
      agent.lastUsedAt
        ? `${agent.label} (used ${timeAgo(agent.lastUsedAt)})`
        : `${agent.label} (not used yet)`,
    )
    .join(", ");
  return `Connected: ${named}${agents.length > 3 ? ` and ${agents.length - 3} more` : ""}.`;
}

export function ConnectAgent({
  read = readConnectedAgents,
  showConnected = true,
  folded = false,
}: {
  read?: typeof readConnectedAgents;
  /** Settings lists the keys itself; the workspace says it in a line. */
  showConnected?: boolean;
  /** Each client's steps wait behind one trigger, where space is short. */
  folded?: boolean;
}) {
  const [connected, setConnected] = useState<Connected>({ status: "reading" });

  useEffect(() => {
    if (!showConnected) {
      return undefined;
    }
    let live = true;
    read()
      .then((agents) => live && setConnected({ status: "read", agents }))
      .catch(() => live && setConnected({ status: "unknown" }));
    return () => {
      live = false;
    };
  }, [read, showConnected]);

  const line = showConnected ? connectedLine(connected) : null;
  const steps = (
    <dl className={styles["clients"]}>
      {agentClients().map((client) => (
        <div key={client.client} className={styles["client"]}>
          <dt>{client.client}</dt>
          <dd>
            {client.steps ? (
              <span className={styles["quiet"]}>{client.steps}</span>
            ) : null}
            {client.install ? (
              <ButtonLink
                variant="secondary"
                size="sm"
                href={client.install.href}
              >
                {client.install.label}
              </ButtonLink>
            ) : null}
            {client.code ? (
              <span className={styles["copyRow"]}>
                <code className={styles["code"]}>{client.code}</code>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-label={`Copy the ${client.client} line`}
                  onClick={() => copy(client.code ?? "", client.client)}
                >
                  Copy
                </Button>
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
  return (
    <div className={styles["connect"]} data-testid="connect-agent">
      {line ? <p className={styles["quiet"]}>{line}</p> : null}
      <p className={styles["quiet"]}>
        One address for Claude, ChatGPT, Cursor or Codex. Your agent reads your
        projects and adds what it did; it never makes anything public.
      </p>
      <span className={styles["copyRow"]}>
        <code className={styles["code"]} aria-label="Your agent’s address">
          {AGENT_MCP_URL}
        </code>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => copy(AGENT_MCP_URL, "Address")}
        >
          Copy address
        </Button>
      </span>
      {folded ? (
        <Collapsible.Root>
          <Collapsible.Trigger
            // Pulled out by its own padding, so its label sits on the page edge.
            render={<Button variant="ghost" size="sm" className="-ml-3.25" />}
          >
            How to add it in each app
          </Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>{steps}</Collapsible.Panel>
        </Collapsible.Root>
      ) : (
        steps
      )}
    </div>
  );
}
