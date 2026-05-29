"use client";

import { Bot, Check, Copy, Github, Terminal } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { Badge, Button } from "@/components/ui-next";

// Canonical connection snippets — mirror /developers so the in-app setup and
// the public docs never diverge.
const MCP_CONFIG = `{
  "mcpServers": {
    "buffalo": {
      "url": "https://buffaloprojects.com/api/mcp"
    }
  }
}`;

const CLI_SNIPPET = `npm install -g @buffalo/cli
buffalo login
buffalo init
buffalo push`;

interface SourcesSectionProps {
  connectingGithub: boolean;
  onConnectGithub: () => void;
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
      <pre className="overflow-x-auto rounded-control border border-border bg-background px-3 py-2.5 font-mono text-[12px] leading-relaxed text-foreground-secondary">
        {code}
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Copy ${label}`}
        onClick={() => copy(code, label)}
        className="absolute right-1.5 top-1.5"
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
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="text-foreground-secondary">{icon}</span>
        <p className="text-[14px] font-medium text-foreground">{name}</p>
        <span className="text-[12px] text-foreground-secondary">{detail}</span>
      </div>
      {status && (
        <Badge
          variant={status.connected ? "success" : "secondary"}
          appearance="light"
          size="sm"
        >
          {status.label}
        </Badge>
      )}
    </div>
  );
}

export function SourcesSection({
  connectingGithub,
  onConnectGithub,
}: SourcesSectionProps) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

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
      <p className="text-[13px] leading-relaxed text-foreground-secondary">
        Wire your tools into Buffalo and your work logs itself. Your AI
        co-pilot, terminal, and GitHub write to your page as you build.
      </p>

      {/* ── MCP ─────────────────────────────────────────────── */}
      <SettingsRow>
        <div className="flex flex-col gap-3">
          <ConnectionHeader
            icon={<Bot size={16} strokeWidth={1.7} />}
            name="MCP"
            detail="Claude, Cursor, any agent host"
          />
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Generate a key, add the server to your agent host, and your co-pilot
            can log shipped work and read your projects. The key is your{" "}
            <span className="font-mono text-foreground">BUFFALO_TOKEN</span> —
            the CLI uses the same one.
          </p>

          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={generating}
              onClick={() => void generateKey()}
            >
              {generating
                ? "Generating…"
                : apiKey
                  ? "Regenerate key"
                  : "Generate key"}
            </Button>
          </div>

          {apiKey && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 rounded-control border border-success/40 bg-success/[0.07] px-3 py-2">
                <Check
                  size={14}
                  strokeWidth={2}
                  className="shrink-0 text-success"
                />
                <code className="flex-1 truncate font-mono text-[12px] text-foreground">
                  {apiKey}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy API key"
                  onClick={() => copy(apiKey, "Key")}
                >
                  <Copy size={14} strokeWidth={1.6} />
                </Button>
              </div>
              <p className="text-[12px] text-warning">
                Shown once — store it now. Regenerating replaces it.
              </p>
            </div>
          )}

          <CodeBlock code={MCP_CONFIG} label="MCP config" />
          <p className="text-[12px] text-foreground-secondary">
            Full setup + commands in the{" "}
            <a
              href="/developers"
              className="font-medium text-foreground underline underline-offset-2"
            >
              developer reference
            </a>
            .
          </p>
        </div>
      </SettingsRow>

      {/* ── CLI ─────────────────────────────────────────────── */}
      <SettingsRow>
        <div className="flex flex-col gap-3">
          <ConnectionHeader
            icon={<Terminal size={16} strokeWidth={1.7} />}
            name="CLI"
            detail="author from the terminal"
          />
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Install once, sign in, and push work straight from your shell.{" "}
            <span className="font-mono text-foreground">buffalo login</span>{" "}
            pairs this device with your account.
          </p>
          <CodeBlock code={CLI_SNIPPET} label="CLI commands" />
        </div>
      </SettingsRow>

      {/* ── GitHub ──────────────────────────────────────────── */}
      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <ConnectionHeader
              icon={<Github size={16} strokeWidth={1.7} />}
              name="GitHub"
              detail="commits → milestones"
            />
            <p className="mt-1 text-[13px] text-foreground-secondary">
              Connect once and commits + releases aggregate onto your projects
              automatically.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={connectingGithub}
            onClick={onConnectGithub}
          >
            {connectingGithub ? "Connecting…" : "Connect"}
          </Button>
        </div>
      </SettingsRow>
    </SectionCard>
  );
}
