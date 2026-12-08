"use client";

import { useState, type FormEvent } from "react";

import { AGENT_MCP_URL, claudeCodeCommand } from "../connect";

import styles from "./Record.module.css";
import { recordClient, useRecordRead } from "./recordClient";
import { ago } from "./words";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

const SCOPES = [
  { value: "read", label: "Read your projects" },
  { value: "record", label: "Record work and checks" },
  { value: "loops", label: "Take and close work" },
  { value: "sources", label: "Link repos, sites and devices" },
  { value: "manage", label: "Create and pause projects" },
] as const;

/**
 * One key per agent, each with its own name, so a person can see which agent
 * did what and switch one off without touching the rest. Keys never publish
 * and never change who is on a project.
 */
export function AgentKeys({
  projects,
}: {
  projects: readonly { readonly id: string; readonly name: string }[];
}) {
  const { state, reload } = useRecordRead(recordClient.keys, "keys", 60_000);
  const [adding, setAdding] = useState(false);
  const keys =
    state.kind === "ready"
      ? state.data.keys.filter((key) => !key.revokedAt)
      : [];

  async function revoke(id: string, label: string) {
    try {
      await recordClient.revokeKey(id);
      say({
        text: `${label} switched off`,
        irreversible: true,
      });
      await reload();
    } catch (error) {
      say({
        text:
          error instanceof Error ? error.message : "Couldn’t switch it off.",
        look: "toast",
        tone: "failed",
        irreversible: true,
      });
    }
  }

  return (
    <div className={styles["agents"]}>
      <ul className={styles["list"]}>
        {keys.map((key) => (
          <li key={key.id} className={styles["item"]}>
            <span className={styles["itemName"]}>{key.label}</span>
            <span className={styles["metaLine"]}>
              <span className={styles["itemMeta"]}>
                {key.lastUsedAt
                  ? `used ${ago(key.lastUsedAt)}`
                  : "not used yet"}
              </span>
              <ConfirmButton
                label="Off"
                confirm={`Switch ${key.label} off`}
                onConfirm={() => void revoke(key.id, key.label)}
              />
            </span>
          </li>
        ))}
        {state.kind === "ready" && keys.length === 0 ? (
          <li className={styles["hint"]}>None yet. One key per agent.</li>
        ) : null}
      </ul>
      <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
        Add an agent
      </Button>
      {adding ? (
        <AddAgent
          count={projects.length}
          onClose={() => {
            setAdding(false);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

function copyOut(text: string) {
  void navigator.clipboard.writeText(text).then(
    () => say({ text: "Copied", irreversible: true }),
    () => say({ text: "Select it and copy instead", irreversible: true }),
  );
}

function AddAgent({ count, onClose }: { count: number; onClose: () => void }) {
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<readonly string[]>([
    "read",
    "record",
    "loops",
  ]);
  const [token, setToken] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    try {
      const minted = await recordClient.mintKey(label.trim(), scopes);
      setToken(minted.token);
    } catch (error) {
      say({
        text: error instanceof Error ? error.message : "Couldn’t add it.",
        look: "toast",
        tone: "failed",
        irreversible: true,
      });
    } finally {
      setWorking(false);
    }
  }

  return (
    <Sheet
      title={token ? `${label} is connected` : "Add an agent"}
      locked={working}
      onClose={onClose}
    >
      {token ? (
        <div className={sheet["composer"]}>
          <div className={sheet["body"]}>
            <p className={styles["body"]}>
              Its key, shown once. Give your agent {AGENT_MCP_URL} with this key
              as a bearer token, or set it as BUFFALO_TOKEN where the agent
              runs.
            </p>
            <code className={styles["secret"]}>{token}</code>
            <p className={styles["body"]}>Claude Code, in one line:</p>
            <code className={styles["secret"]}>{claudeCodeCommand(token)}</code>
          </div>
          <div className={sheet["foot"]}>
            <Button variant="secondary" onClick={() => copyOut(token)}>
              Copy key
            </Button>
            <Button
              variant="secondary"
              onClick={() => copyOut(claudeCodeCommand(token))}
            >
              Copy command
            </Button>
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form
          className={sheet["composer"]}
          onSubmit={(event) => void submit(event)}
        >
          <div className={sheet["body"]}>
            <p className={styles["body"]}>
              In Claude, ChatGPT, Cursor or VS Code, add {AGENT_MCP_URL} as a
              connector and sign in. No key needed. For anything else, name a
              key here.
            </p>
            <Field.Root>
              <Field.Label>Name</Field.Label>
              <Input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                maxLength={60}
                placeholder="koda, Claude on my laptop"
                autoFocus
              />
            </Field.Root>
            <fieldset className={styles["form"]}>
              <legend className={styles["hint"]}>It may</legend>
              {SCOPES.map((scope) => (
                <Checkbox
                  key={scope.value}
                  label={scope.label}
                  checked={scopes.includes(scope.value)}
                  onCheckedChange={(checked) =>
                    setScopes((current) =>
                      checked
                        ? [...current, scope.value]
                        : current.filter((s) => s !== scope.value),
                    )
                  }
                />
              ))}
            </fieldset>
          </div>
          <div className={sheet["foot"]}>
            <p className={sheet["promise"]}>
              Reaches your {count} projects. Never publishes.
            </p>
            <Button
              type="submit"
              status={working ? "pending" : "idle"}
              working="Adding"
              disabled={!label.trim() || scopes.length === 0}
            >
              Add
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
