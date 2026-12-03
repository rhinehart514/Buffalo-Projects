"use client";

import { useId, useState } from "react";

import { SourceRow } from "./SourceRow";
import s from "./SourceRow.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { AnimatedDisclosureIcon, Copy } from "@/icons";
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

/** The id the agents' setup links to: where an API key is made. */
export const ASSISTANT_KEY_ID = "assistant-key";

/**
 * The key your own AI assistant uses to read and log your work, and the
 * terminal command beside it.
 */
export function AgentSources({
  hasApiKey,
}: {
  /** Whether an MCP key already exists for this builder (derived, client-safe). */
  hasApiKey: boolean;
}) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [showMcpConfig, setShowMcpConfig] = useState(false);
  const mcpConfigId = useId();

  // A key is "active" if the server says one exists, or we just minted one.
  const keyActive = hasApiKey || Boolean(apiKey);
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
    <>
      <div id={ASSISTANT_KEY_ID} className="scroll-mt-24">
        <SourceRow
          name="Your AI assistant"
          detail="Claude, Cursor and others"
          status={
            keyActive
              ? { word: "Connected", good: true }
              : { word: "Not set up" }
          }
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
          {keyActive && !apiKey ? (
            <p className={s["note"]}>
              Your key is on and was shown once. A new one replaces it.
            </p>
          ) : null}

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
            <Button
              variant="move-quiet"
              size="sm"
              aria-expanded={showMcpConfig}
              aria-controls={mcpConfigId}
              onClick={() => setShowMcpConfig((v) => !v)}
            >
              <AnimatedDisclosureIcon open={showMcpConfig} size={14} />
              {showMcpConfig ? "Hide the config" : "Show the config"}
            </Button>
            <div id={mcpConfigId} hidden={!showMcpConfig} className={s["body"]}>
              <CodeBlock code={MCP_CONFIG} label="MCP config" />
              <p className={s["note"]}>
                Your key goes in as BUFFALO_TOKEN. More in the{" "}
                <a href="/developers" className="underline underline-offset-2">
                  developer reference
                </a>
                .
              </p>
            </div>
          </div>
        </SourceRow>
      </div>

      <SourceRow
        name="Terminal"
        detail="npx buffalo-projects"
        action={
          <a href="/developers" className={fi["quiet"]} data-size="small">
            Setup
          </a>
        }
      />
    </>
  );
}
