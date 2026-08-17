"use client";

import { Bot, Check, ChevronDown, Copy, Github, Terminal } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { SectionCard, SettingsRow } from "../components/SettingsAtoms";

import { CalendarSourceCard } from "./CalendarSourceCard";
import { LinearSourceCard } from "./LinearSourceCard";
import { RssSourceCard } from "./RssSourceCard";
import { WebhookSourceCard } from "./WebhookSourceCard";

import { CatchList, CatchItem } from "@/components/motion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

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
      <p className="text-[13px] leading-relaxed text-foreground-secondary">
        Connect a source and your record fills itself as you ship — so the
        Buffalo builder community, mentors, and recruiters see your work without
        you maintaining anything. Start with GitHub or your AI co-pilot; add the
        rest whenever you want.
      </p>

      {/* ── GitHub — highest-value, lowest-friction for a new builder ── */}
      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <ConnectionHeader
              icon={<Github size={16} strokeWidth={1.7} />}
              name="GitHub"
              detail={
                githubConnected ? `@${githubUsername}` : "commits → milestones"
              }
              status={
                githubConnected
                  ? { label: "Connected", connected: true }
                  : undefined
              }
            />
            <p className="mt-1 text-[13px] text-foreground-secondary">
              {githubConnected
                ? "Commits and releases aggregate onto your projects automatically."
                : "Connect once and commits + releases aggregate onto your projects automatically — the fastest way to start filling your record."}
            </p>
          </div>
          <Button
            type="button"
            variant={githubConnected ? "ghost" : "secondary"}
            size="md"
            disabled={connectingGithub}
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

      {/* ── MCP — let your AI co-pilot write your record ── */}
      <SettingsRow>
        <div className="flex flex-col gap-3">
          <ConnectionHeader
            icon={<Bot size={16} strokeWidth={1.7} />}
            name="MCP"
            detail="Claude, Cursor, any agent host"
            status={
              keyActive
                ? { label: "Key active", connected: true }
                : { label: "No key yet", connected: false }
            }
          />
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Generate a key, add the server to your agent host, and your co-pilot
            can log shipped work, read recent velocity, request vouches, and
            read your projects. The key is your{" "}
            <span className="font-mono text-foreground">BUFFALO_TOKEN</span>.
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
                : keyActive
                  ? "Regenerate key"
                  : "Generate key"}
            </Button>
          </div>
          {keyActive && !apiKey && (
            <p className="text-[12px] text-foreground-secondary">
              A key is active. It&rsquo;s shown only once at creation —
              regenerate to get a new one (the old one stops working).
            </p>
          )}

          {/* Owner just minted a key — a NEUTRAL catch/settle as it lands
              (the owner's own action: no blue presence). */}
          <CatchList>
            {apiKey && (
              <CatchItem key="minted-key">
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
              </CatchItem>
            )}
          </CatchList>

          {/* Raw config stays behind a disclosure — not inline for a new user. */}
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showMcpConfig}
              aria-controls={mcpConfigId}
              onClick={() => setShowMcpConfig((v) => !v)}
              className="-mx-1 h-auto w-fit gap-1.5 px-1 py-0.5 text-[12px] text-foreground-secondary hover:bg-transparent hover:text-foreground"
            >
              <ChevronDown
                size={14}
                strokeWidth={1.7}
                className={cn(
                  "transition-transform",
                  showMcpConfig && "rotate-180",
                )}
              />
              {showMcpConfig ? "Hide config" : "Show config"}
            </Button>
            <div
              id={mcpConfigId}
              hidden={!showMcpConfig}
              className="flex flex-col gap-2"
            >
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
          </div>
        </div>
      </SettingsRow>

      {/* ── More sources — power-user / non-code self-fill, collapsed by
          default so a new builder isn't faced with a flat wall of config. ── */}
      <div className="mt-1 flex flex-col gap-3">
        <p className="text-[12px] font-medium uppercase tracking-wide text-foreground-secondary">
          More sources
        </p>

        {/* CLI — secondary developer path. */}
        <SettingsRow>
          <div className="flex flex-col gap-3">
            <ConnectionHeader
              icon={<Terminal size={16} strokeWidth={1.7} />}
              name="CLI"
              detail="author from the terminal"
              status={undefined}
            />
            <p className="text-[13px] leading-relaxed text-foreground-secondary">
              Install the terminal CLI to scan repos, create local project
              files, and log work from your shell. Full setup instructions in
              the{" "}
              <a
                href="/developers"
                className="font-medium text-foreground underline underline-offset-2"
              >
                developer reference
              </a>
              .
            </p>
            <CodeBlock
              code="npx buffalo-projects@latest --help"
              label="CLI command"
            />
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
