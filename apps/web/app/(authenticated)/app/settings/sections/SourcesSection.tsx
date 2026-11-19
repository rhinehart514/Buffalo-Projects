"use client";

import { useId, useState } from "react";

import s from "../components/Settings.module.css";
import { SectionCard, SettingsInlineAction } from "../components/SettingsAtoms";
import { SourceRow } from "../components/SourceRow";

import { CalendarSourceCard } from "./CalendarSourceCard";
import { LinearSourceCard } from "./LinearSourceCard";
import { RssSourceCard } from "./RssSourceCard";
import { WebhookSourceCard } from "./WebhookSourceCard";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { ConnectionsPanel } from "@/connections/ui/ConnectionsPanel";
import { AnimatedDisclosureIcon, Copy } from "@/icons";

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
    .then(() =>
      say({
        look: "toast",
        tone: "done",
        text: `${label} copied`,
        irreversible: true,
      }),
    )
    .catch(() =>
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn't copy",
        irreversible: true,
      }),
    );
}

function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className={s["wellRow"]}>
      <pre className={s["well"]}>{code}</pre>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Copy ${label}`}
        onClick={() => copy(code, label)}
        className={s["wellCopy"] ?? ""}
      >
        <Copy size={14} strokeWidth={1.6} />
      </Button>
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
        say({
          look: "toast",
          tone: "failed",
          text: "Sign in required",
          irreversible: true,
        });
        return;
      }
      const res = await fetch("/api/builder/api-key", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        say({
          look: "toast",
          tone: "failed",
          text: "Could not generate a key",
          irreversible: true,
        });
        return;
      }
      const data = (await res.json()) as { apiKey?: string };
      if (data.apiKey) {
        setApiKey(data.apiKey);
        say({
          look: "toast",
          tone: "done",
          text: "Key generated — copy it now, it's shown once",
          irreversible: true,
        });
      }
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Could not generate a key",
        irreversible: true,
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SectionCard id="sources" title="Connections">
      <SourceRow
        name="GitHub"
        detail={githubConnected ? `@${githubUsername}` : undefined}
        status={githubConnected ? { word: "Connected", good: true } : undefined}
        says={
          githubConnected
            ? "Repository identity imported. Reconnect to refresh it."
            : "Import your repositories and their recent activity."
        }
        action={
          <SettingsInlineAction
            disabled={connectingGithub}
            onClick={onConnectGithub}
          >
            {connectingGithub
              ? "Connecting…"
              : githubConnected
                ? "Reconnect"
                : "Connect"}
          </SettingsInlineAction>
        }
      />

      {/* Vercel and Stripe post true numbers into Results. */}
      <ConnectionsPanel />

      <SourceRow
        name="Your AI assistant"
        detail="Claude, Cursor and others"
        status={
          keyActive ? { word: "Connected", good: true } : { word: "Not set up" }
        }
        says="It can read your projects, keep a log of what you ship and ask for vouches. You make a key that lets it in."
        collapsible
        action={
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={generating}
            status={generating ? "pending" : undefined}
            onClick={() => void generateKey()}
          >
            {generating
              ? "Making…"
              : keyActive
                ? "Make a new key"
                : "Make a key"}
          </Button>
        }
      >
        {keyActive && !apiKey && (
          <p className={s["note"]}>
            Your key is on. It’s shown once when you make it. Make a new one if
            you lose it; the old one stops working.
          </p>
        )}

        {apiKey ? (
          <div>
            <div className={s["wellRow"]}>
              <code className={s["secret"]}>{apiKey}</code>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Copy API key"
                onClick={() => copy(apiKey, "Key")}
                className={s["wellCopy"] ?? ""}
              >
                <Copy size={14} strokeWidth={1.6} />
              </Button>
            </div>
            <p className={s["warn"]}>
              Shown once. Copy it now. A new key replaces this one.
            </p>
          </div>
        ) : null}

        {/* Raw config stays behind a disclosure, not inline for a new user. */}
        <div>
          <SettingsInlineAction onClick={() => setShowMcpConfig((v) => !v)}>
            <AnimatedDisclosureIcon open={showMcpConfig} size={14} />
            {showMcpConfig
              ? "Hide the technical details"
              : "Show the technical details"}
          </SettingsInlineAction>
          <div id={mcpConfigId} hidden={!showMcpConfig} className={s["body"]}>
            <CodeBlock code={MCP_CONFIG} label="MCP config" />
            <p className={s["note"]}>
              Paste this into your assistant’s settings, with your key as
              BUFFALO_TOKEN. More in the{" "}
              <a href="/developers" className="underline underline-offset-2">
                developer reference
              </a>
              .
            </p>
          </div>
        </div>
      </SourceRow>

      <SourceRow
        name="Terminal"
        detail="for working from the command line"
        says={
          <>
            Log your work and scan your projects from the command line. Setup is
            in the{" "}
            <a href="/developers" className="underline underline-offset-2">
              developer reference
            </a>
            .
          </>
        }
      >
        {showMcpConfig ? (
          <CodeBlock
            code="npx buffalo-projects@latest --help"
            label="Terminal command"
          />
        ) : null}
      </SourceRow>

      {/* Smaller sources open on their header line. */}
      <CalendarSourceCard collapsible />
      <LinearSourceCard collapsible />
      <RssSourceCard collapsible />
      <WebhookSourceCard collapsible />
    </SectionCard>
  );
}
