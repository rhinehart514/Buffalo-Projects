"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import s from "../components/Settings.module.css";
import {
  SectionCard,
  SettingsInlineAction,
  SettingsLine,
  SettingsRow,
  SettingsUnder,
  SettingsWaiting,
} from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { clientRequest } from "@/lib/http/clientRequest";
import { timeAgo } from "@/profile/public/components/checkedAgo";
import { ConnectAgent } from "@/profile/public/record/ConnectAgent";
import { AGENT_MCP_URL, hostedSnippets } from "@/projectRecord/connect";
import {
  agentKeysResponseSchema,
  mintedKeySchema,
} from "@/projectRecord/contracts";

const SCOPES = [
  { value: "read", label: "Read your projects" },
  { value: "record", label: "Write updates to your projects" },
  { value: "sources", label: "Link repos and sites" },
  { value: "manage", label: "Create and pause projects" },
  { value: "team", label: "Read your teams and fill in their columns" },
] as const;

const DEFAULT_SCOPES: readonly string[] = ["read", "record"];

type AgentKeyRow = {
  readonly id: string;
  readonly label: string;
  readonly lastUsedAt: string | null;
};

export interface AgentKeysApi {
  list(): Promise<readonly AgentKeyRow[]>;
  mint(label: string, scopes: readonly string[]): Promise<string>;
  revoke(id: string): Promise<void>;
}

const API: AgentKeysApi = {
  async list() {
    const body = agentKeysResponseSchema.parse(
      await clientRequest<unknown>("/api/agent-keys", { cache: "no-store" }),
    );
    return body.keys.filter((key) => !key.revokedAt);
  },
  async mint(label, scopes) {
    const body = mintedKeySchema.parse(
      await clientRequest<unknown>("/api/agent-keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ label, scopes }),
      }),
    );
    return body.token;
  },
  async revoke(id) {
    await clientRequest(`/api/agent-keys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};

function copyOut(text: string, what: string) {
  void navigator.clipboard.writeText(text).then(
    () => say({ text: `${what} copied`, irreversible: true }),
    () => say({ text: "Select it and copy instead", irreversible: true }),
  );
}

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * One key per agent, each with its own name, so a builder sees which agent
 * did what and switches one off without touching the rest. Keys never
 * publish: only the builder makes a line public.
 */
export function AgentKeysSection({ api = API }: { api?: AgentKeysApi }) {
  const [keys, setKeys] = useState<readonly AgentKeyRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [minted, setMinted] = useState<{
    label: string;
    token: string;
  } | null>(null);

  const reload = useCallback(async () => {
    try {
      setKeys(await api.list());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Keys didn’t load.");
    }
  }, [api]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function revoke(key: AgentKeyRow) {
    try {
      await api.revoke(key.id);
      say({ text: `${key.label} switched off`, irreversible: true });
      await reload();
    } catch (err) {
      failed(err instanceof Error ? err.message : "Couldn’t switch it off.");
    }
  }

  return (
    <SectionCard id="agents" title="Your agents">
      {keys === null && !error ? (
        <SettingsWaiting what="agent keys" rows={2} />
      ) : null}
      {error ? (
        <SettingsLine name="Agent keys" says={error}>
          <SettingsInlineAction onClick={() => void reload()}>
            Try again
          </SettingsInlineAction>
        </SettingsLine>
      ) : null}
      {keys?.map((key) => (
        <SettingsLine
          key={key.id}
          name={key.label}
          says={
            key.lastUsedAt ? `Used ${timeAgo(key.lastUsedAt)}` : "Not used yet"
          }
        >
          <ConfirmButton
            label="Switch off"
            confirm={`Switch ${key.label} off`}
            onConfirm={() => void revoke(key)}
          />
        </SettingsLine>
      ))}
      {keys && keys.length === 0 && !adding && !minted ? (
        <SettingsRow>
          <p className={s["note"]}>
            No agent connected yet. Each one you connect shows here under its
            own name, and you can switch it off.
          </p>
        </SettingsRow>
      ) : null}
      {minted ? (
        <MintedKey
          {...minted}
          onDone={() => {
            setMinted(null);
            void reload();
          }}
        />
      ) : adding ? (
        <AddAgent
          api={api}
          onCancel={() => setAdding(false)}
          onMinted={(label, token) => {
            setAdding(false);
            setMinted({ label, token });
          }}
        />
      ) : (
        <>
          <SettingsRow>
            <ConnectAgent showConnected={false} />
          </SettingsRow>
          <SettingsLine
            name="No sign-in?"
            says="For a client that can’t sign in, make a key and paste it."
          >
            <SettingsInlineAction onClick={() => setAdding(true)}>
              Make a key
            </SettingsInlineAction>
          </SettingsLine>
        </>
      )}
    </SectionCard>
  );
}

function AddAgent({
  api,
  onCancel,
  onMinted,
}: {
  api: AgentKeysApi;
  onCancel: () => void;
  onMinted: (label: string, token: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<readonly string[]>(DEFAULT_SCOPES);
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const name = label.trim();
    if (!name || scopes.length === 0) {
      return;
    }
    setWorking(true);
    try {
      onMinted(name, await api.mint(name, scopes));
    } catch (err) {
      failed(err instanceof Error ? err.message : "Couldn’t add it.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <SettingsUnder>
      <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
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
        <fieldset className="grid gap-2">
          <legend className={s["note"]}>It may</legend>
          {SCOPES.map((scope) => (
            <Checkbox
              key={scope.value}
              label={scope.label}
              checked={scopes.includes(scope.value)}
              onCheckedChange={(checked) =>
                setScopes((current) =>
                  checked
                    ? [...current, scope.value]
                    : current.filter((value) => value !== scope.value),
                )
              }
            />
          ))}
        </fieldset>
        <div className={s["formActions"]}>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            status={working ? "pending" : "idle"}
            working="Adding"
            disabled={!label.trim() || scopes.length === 0}
          >
            Add agent
          </Button>
        </div>
      </form>
    </SettingsUnder>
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
    <SettingsUnder>
      <p className={s["note"]}>
        {label}’s key, shown once. Give your agent {AGENT_MCP_URL} with this key
        as a bearer token.
      </p>
      <code className={s["secret"]}>{token}</code>
      {hostedSnippets(token).map((snippet) => (
        <div key={snippet.client} className="grid gap-1">
          <p className={s["note"]}>{snippet.client}</p>
          <pre className={s["secret"]}>{snippet.code}</pre>
        </div>
      ))}
      <div className={s["formActions"]}>
        <Button variant="secondary" onClick={() => copyOut(token, "Key")}>
          Copy key
        </Button>
        <Button onClick={onDone}>Done</Button>
      </div>
    </SettingsUnder>
  );
}
