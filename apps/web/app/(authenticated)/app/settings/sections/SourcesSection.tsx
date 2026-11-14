"use client";

import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { CalendarSourceCard } from "./CalendarSourceCard";
import { LinearSourceCard } from "./LinearSourceCard";
import { RssSourceCard } from "./RssSourceCard";
import { WebhookSourceCard } from "./WebhookSourceCard";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConnectionsPanel } from "@/connections/ui/ConnectionsPanel";
import {
  AnimatedDisclosureIcon,
  Bot,
  Check,
  Copy,
  Github,
  Terminal,
} from "@/icons";
import fi from "@/profile/Instrument.module.css";

// Canonical connection snippets — mirror /developers so the in-app setup and
// the public docs never diverge.
const MCP_CONFIG = `{
  "mcpServers": {
    "buffalo": {
      "command": "npx",
      "args": ["-y", "buffalo-projects-mcp@latest"],
      "env": {
        "BUFFALO_TOKEN": "bp_your_api_key",
        "BUFFALO_BASE_URL": "https://buffaloprojects.com"
      }
    }
  }
}`;

interface SourcesSectionProps {
  connectingGithub: boolean;
  onConnectGithub: () => void;
  /** Connected GitHub handle, when OAuth is linked. */
  githubUsername?: string;
  /** Whether an MCP key already exists for this builder (derived, client-safe). */
  hasApiKey?: boolean;
}

function copy(value: string, label: string) {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return;
  }
  void navigator.clipboard
    .writeText(value)
    .then(() => toast.success(`${label} copied`))
    .catch(() => toast.error("Couldn't copy"));
}

function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className="relative">
      <pre
        className={`overflow-x-auto rounded-control border border-border bg-background px-3 py-2.5 font-sans text-foreground-secondary ${fi["setNote"]}`}
      >
        {code}
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Copy ${label}`}
        onClick={() => copy(code, label)}
        className="absolute right-1.5 top-1.5"
        style={{ position: "absolute" }}
      >
        <Copy size={14} strokeWidth={1.6} />
      </Button>
    </div>
  );
}

function ConnectionHeader({
  icon,
  name,
  detail,
  status,
}: {
  icon: ReactNode;
  name: string;
  detail: string;
  status?: { label: string; connected: boolean };
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-foreground-secondary">{icon}</span>
        <p className={`text-foreground ${fi["setName"]}`}>{name}</p>
        <span className={`text-foreground-secondary ${fi["setNote"]}`}>
          {detail}
        </span>
      </div>
      {status && (
        <Badge variant={status.connected ? "success" : "secondary"} size="sm">
          {status.label}
        </Badge>
      )}
    </div>
  );
}

export function SourcesSection({
  connectingGithub,
  onConnectGithub,
  githubUsername,
  hasApiKey,
}: SourcesSectionProps) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [showMcpConfig, setShowMcpConfig] = useState(false);
  const mcpConfigId = useId();

  // A key is "active" if the server says one exists, or we just minted one.
  const keyActive = Boolean(hasApiKey) || Boolean(apiKey);
  const githubConnected = Boolean(githubUsername);

  const generateKey = async () => {
    if (generating) {
      return;
    }
    setGenerating(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder/api-key", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("Could not generate a key");
        return;
      }
      const data = (await res.json()) as { apiKey?: string };
      if (data.apiKey) {
        setApiKey(data.apiKey);
        toast.success("Key generated — copy it now, it's shown once");
      }
    } catch {
      toast.error("Could not generate a key");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SectionCard id="sources" title="Connections">
      <p className={`text-foreground-secondary ${fi["setBody"]}`}>
        What’s connected to your account. Nothing is shared until you say so.
      </p>

      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <ConnectionHeader
              icon={<Github size={16} strokeWidth={1.7} />}
              name="GitHub"
              detail={
                githubConnected ? `@${githubUsername}` : "repository identity"
              }
              status={
                githubConnected
                  ? { label: "Connected", connected: true }
                  : undefined
              }
            />
            <p className={`mt-1 text-foreground-secondary ${fi["setBody"]}`}>
              {githubConnected
                ? "Repository identity imported. Reconnect to refresh its current metadata."
                : "Connect GitHub to import repository identity and recent metadata."}
            </p>
          </div>
          <Button
            type="button"
            variant={githubConnected ? "ghost" : "secondary"}
            size="md"
            disabled={connectingGithub}
            status={connectingGithub ? "pending" : undefined}
            onClick={onConnectGithub}
          >
            {connectingGithub
              ? "Connecting…"
              : githubConnected
                ? "Reconnect"
                : "Connect"}
          </Button>
        </div>
      </SettingsRow>

      {/* Vercel and Stripe post true numbers into Results. */}
      <ConnectionsPanel />

      <SettingsRow>
        <div className="flex flex-col gap-3">
          <ConnectionHeader
            icon={<Bot size={16} strokeWidth={1.7} />}
            name="Your AI assistant"
            detail="Claude, Cursor and others"
            status={
              keyActive
                ? { label: "Connected", connected: true }
                : { label: "Not set up", connected: false }
            }
          />
          <p className={`text-foreground-secondary ${fi["setBody"]}`}>
            Connect an AI assistant you already use, and it can read your
            projects, keep a log of what you ship and ask for vouches for you.
            You’ll make a key that lets it in.
          </p>

          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={generating}
              status={generating ? "pending" : undefined}
              onClick={() => void generateKey()}
            >
              {generating
                ? "Generating…"
                : keyActive
                  ? "Make a new key"
                  : "Make a key"}
            </Button>
          </div>
          {keyActive && !apiKey && (
            <p className={`text-foreground-secondary ${fi["setNote"]}`}>
              Your key is on. It’s shown once when you make it. Make a new one
              if you lose it; the old one stops working.
            </p>
          )}

          {apiKey ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 rounded-control border border-success/40 bg-success/10 px-3 py-2">
                <Check
                  size={14}
                  strokeWidth={2}
                  className="shrink-0 text-success"
                />
                <code
                  className={`flex-1 truncate font-sans text-foreground ${fi["setNote"]}`}
                >
                  {apiKey}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Copy API key"
                  onClick={() => copy(apiKey, "Key")}
                >
                  <Copy size={14} strokeWidth={1.6} />
                </Button>
              </div>
              <p className={`text-warning ${fi["setNote"]}`}>
                Shown once. Copy it now. A new key replaces this one.
              </p>
            </div>
          ) : null}

          {/* Raw config stays behind a disclosure — not inline for a new user. */}
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showMcpConfig}
              aria-controls={mcpConfigId}
              onClick={() => setShowMcpConfig((v) => !v)}
              className={`focus-blue -mx-1 h-auto w-fit gap-1.5 px-1 py-1 text-foreground-secondary hover:bg-transparent hover:text-foreground ${fi["setNote"]}`}
            >
              <AnimatedDisclosureIcon open={showMcpConfig} size={14} />
              {showMcpConfig
                ? "Hide the technical details"
                : "Show the technical details"}
            </Button>
            <div
              id={mcpConfigId}
              hidden={!showMcpConfig}
              className="flex flex-col gap-2"
            >
              <CodeBlock code={MCP_CONFIG} label="MCP config" />
              <p className={`text-foreground-secondary ${fi["setNote"]}`}>
                Paste this into your assistant’s settings, with your key as{" "}
                <span className="text-foreground">BUFFALO_TOKEN</span>. More in
                the{" "}
                <a
                  href="/developers"
                  className={`text-foreground underline underline-offset-2 ${fi["setStrong"]}`}
                >
                  developer reference
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </SettingsRow>

      {/* ── More sources — power-user / non-code self-fill, collapsed by
          default so a new builder isn't faced with a flat wall of config. ── */}
      <div className="mt-2 flex flex-col gap-3">
        <p className={`text-foreground-secondary ${fi["setName"]}`}>
          More sources
        </p>

        {/* CLI — secondary developer path. */}
        <SettingsRow>
          <div className="flex flex-col gap-3">
            <ConnectionHeader
              icon={<Terminal size={16} strokeWidth={1.7} />}
              name="Terminal"
              detail="for people who work there"
              status={undefined}
            />
            <p className={`text-foreground-secondary ${fi["setBody"]}`}>
              Log your work and scan your projects from the command line. Setup
              is in the{" "}
              <a
                href="/developers"
                className={`text-foreground underline underline-offset-2 ${fi["setStrong"]}`}
              >
                developer reference
              </a>
              .
            </p>
            {showMcpConfig ? (
              <CodeBlock
                code="npx buffalo-projects@latest --help"
                label="Terminal command"
              />
            ) : null}
          </div>
        </SettingsRow>

        {/* Non-code self-fill nets — compact, expand on demand. */}
        <CalendarSourceCard collapsible />
        <LinearSourceCard collapsible />
        <RssSourceCard collapsible />
        <WebhookSourceCard collapsible />
      </div>
    </SectionCard>
  );
}
