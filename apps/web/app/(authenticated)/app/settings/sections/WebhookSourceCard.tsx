"use client";

import { useCallback, useEffect, useId, useState } from "react";

import s from "../components/Settings.module.css";
import { SettingsInlineAction } from "../components/SettingsAtoms";
import { SourceRow } from "../components/SourceRow";

import { sourceFetch } from "./sourceFetch";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { AnimatedDisclosureIcon, Copy } from "@/icons";

const EXAMPLE_BODY = `{
  "title": "Shipped the v2 dashboard",
  "url": "https://example.com/changelog/v2",
  "occurredAt": "2026-06-14T15:00:00Z",
  "sourceRef": "changelog-v2"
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

/**
 * Inbound webhook — the universal aggregator. One URL that accepts a normalized
 * work item from anything that can fire an HTTP request (Zapier, n8n, a script,
 * the MCP/CLI path). Items arrive as drafts. Wired into Connections by
 * `SourcesSection`.
 */
export function WebhookSourceCard({
  collapsible = false,
}: {
  /** Render as a compact, expand-on-demand row inside Connections. */
  collapsible?: boolean;
} = {}) {
  const [hasToken, setHasToken] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [minting, setMinting] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const configId = useId();

  const load = useCallback(async () => {
    try {
      const res = await sourceFetch("/api/builder/sources/webhook");
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as { hasToken?: boolean };
      setHasToken(Boolean(data.hasToken));
    } catch {
      // Leave default — the card renders the "generate" path.
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const mint = async () => {
    if (minting) {
      return;
    }
    setMinting(true);
    try {
      const res = await sourceFetch("/api/builder/sources/webhook", {
        method: "POST",
      });
      if (!res.ok) {
        say({
          look: "toast",
          tone: "failed",
          text: "Could not generate a webhook URL",
          irreversible: true,
        });
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        setUrl(data.url);
        setHasToken(true);
        say({
          look: "toast",
          tone: "done",
          text: "Webhook URL ready — copy it now, it's shown once",
          irreversible: true,
        });
      }
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Could not generate a webhook URL",
        irreversible: true,
      });
    } finally {
      setMinting(false);
    }
  };

  return (
    <SourceRow
      name="Inbound webhook"
      detail="Zapier, n8n, scripts, any tool"
      status={
        hasToken ? { word: "URL active", good: true } : { word: "No URL yet" }
      }
      says="Post a work item to your private URL from anything that can send an HTTP request. Items arrive as drafts you keep or discard. Anyone with the URL can post, so keep it secret."
      collapsible={collapsible}
      action={
        <Button
          type="button"
          variant="secondary"
          size="md"
          disabled={minting}
          status={minting ? "pending" : undefined}
          onClick={() => void mint()}
        >
          {minting ? "Making…" : hasToken ? "Make a new URL" : "Make a URL"}
        </Button>
      }
    >
      {hasToken && !url && (
        <p className={s["note"]}>
          Your URL is on. It’s shown once when you make it. Make a new one if
          you lose it; the old one stops working.
        </p>
      )}

      {url && (
        <div>
          <div className={s["wellRow"]}>
            <code className={s["secret"]}>{url}</code>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Copy webhook URL"
              onClick={() => copy(url, "Webhook URL")}
              className={s["wellCopy"] ?? ""}
            >
              <Copy size={14} strokeWidth={1.6} />
            </Button>
          </div>
          <p className={s["warn"]}>
            Shown once. Copy it now. A new URL replaces this one.
          </p>
        </div>
      )}

      <div>
        <SettingsInlineAction onClick={() => setShowConfig((v) => !v)}>
          <AnimatedDisclosureIcon open={showConfig} size={14} />
          {showConfig ? "Hide example body" : "Show example body"}
        </SettingsInlineAction>
        <div id={configId} hidden={!showConfig} className={s["body"]}>
          <div className={s["wellRow"]}>
            <pre className={s["well"]}>{EXAMPLE_BODY}</pre>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Copy example body"
              onClick={() => copy(EXAMPLE_BODY, "Example body")}
              className={s["wellCopy"] ?? ""}
            >
              <Copy size={14} strokeWidth={1.6} />
            </Button>
          </div>
          <p className={s["note"]}>
            Only title is required. Repeat posts with the same sourceRef are
            ignored.
          </p>
        </div>
      </div>
    </SourceRow>
  );
}
