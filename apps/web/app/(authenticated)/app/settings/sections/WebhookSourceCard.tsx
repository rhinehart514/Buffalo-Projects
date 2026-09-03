"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "../components/SettingsAtoms";

import { sourceFetch } from "./sourceFetch";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Check, ChevronDown, Copy, Webhook } from "@/icons";
import { cn } from "@/lib/utils";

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
    .then(() => toast.success(`${label} copied`))
    .catch(() => toast.error("Couldn't copy"));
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
  const [open, setOpen] = useState(!collapsible);
  const [showConfig, setShowConfig] = useState(false);
  const bodyId = useId();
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
        toast.error("Could not generate a webhook URL");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        setUrl(data.url);
        setHasToken(true);
        toast.success("Webhook URL ready — copy it now, it's shown once");
      }
    } catch {
      toast.error("Could not generate a webhook URL");
    } finally {
      setMinting(false);
    }
  };

  const titleRow = (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="text-foreground-secondary">
        <Webhook size={16} strokeWidth={1.7} />
      </span>
      <p className="text-sm font-medium text-foreground">Inbound webhook</p>
      <span className="truncate text-xs text-foreground-secondary">
        Zapier, n8n, scripts, any tool
      </span>
    </div>
  );

  const statusBadge = (
    <Badge
      variant={hasToken ? "success" : "secondary"}
      appearance="light"
      size="sm"
    >
      {hasToken ? "URL active" : "No URL yet"}
    </Badge>
  );

  return (
    <SettingsRow>
      <div className="flex flex-col gap-3">
        {collapsible ? (
          <Button
            type="button"
            variant="ghost"
            size="content"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((v) => !v)}
            className="focus-blue -mx-1 flex items-center justify-between gap-3 rounded-control px-1 py-1 text-left hover:bg-transparent hover:text-inherit [&>span:first-child]:flex [&>span:first-child]:w-full [&>span:first-child]:items-center [&>span:first-child]:justify-between"
          >
            {titleRow}
            <span className="flex items-center gap-2">
              {statusBadge}
              <ChevronDown
                size={16}
                strokeWidth={1.7}
                className={cn(
                  "shrink-0 text-foreground-secondary transition-transform",
                  open && "rotate-180",
                )}
              />
            </span>
          </Button>
        ) : (
          <div className="flex items-center justify-between gap-3">
            {titleRow}
            {statusBadge}
          </div>
        )}

        <div id={bodyId} hidden={!open} className="flex flex-col gap-3">
          <p className="text-sm leading-6 text-foreground-secondary">
            POST a work item to your private URL from anything that can fire an
            HTTP request. Items arrive as drafts you keep or discard. The URL is
            your secret — anyone who has it can post.
          </p>

          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={minting}
              status={minting ? "pending" : undefined}
              onClick={() => void mint()}
            >
              {minting
                ? "Generating…"
                : hasToken
                  ? "Regenerate URL"
                  : "Generate URL"}
            </Button>
          </div>

          {hasToken && !url && (
            <p className="text-xs text-foreground-secondary">
              A URL is active. It&rsquo;s shown only once at creation —
              regenerate to get a new one (the old one stops working).
            </p>
          )}

          {url && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 rounded-control border border-success/40 bg-success/10 px-3 py-2">
                <Check
                  size={14}
                  strokeWidth={2}
                  className="shrink-0 text-success"
                />
                <code className="flex-1 truncate font-sans text-xs text-foreground">
                  {url}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy webhook URL"
                  onClick={() => copy(url, "Webhook URL")}
                >
                  <Copy size={14} strokeWidth={1.6} />
                </Button>
              </div>
              <p className="text-xs text-warning">
                Shown once — store it now. Regenerating replaces it.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showConfig}
              aria-controls={configId}
              onClick={() => setShowConfig((v) => !v)}
              className="focus-blue -mx-1 h-auto w-fit gap-1.5 px-1 py-1 text-xs text-foreground-secondary hover:bg-transparent hover:text-foreground"
            >
              <ChevronDown
                size={14}
                strokeWidth={1.7}
                className={cn(
                  "transition-transform",
                  showConfig && "rotate-180",
                )}
              />
              {showConfig ? "Hide example body" : "Show example body"}
            </Button>
            <div
              id={configId}
              hidden={!showConfig}
              className="flex flex-col gap-2"
            >
              <div className="relative">
                <pre className="overflow-x-auto rounded-control border border-border bg-background px-3 py-2.5 font-sans text-xs leading-5 text-foreground-secondary">
                  {EXAMPLE_BODY}
                </pre>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy example body"
                  onClick={() => copy(EXAMPLE_BODY, "Example body")}
                  className="absolute right-1.5 top-1.5"
                >
                  <Copy size={14} strokeWidth={1.6} />
                </Button>
              </div>
              <p className="text-xs text-foreground-secondary">
                Only <span className="font-sans text-foreground">title</span> is
                required. Repeat posts with the same{" "}
                <span className="font-sans text-foreground">sourceRef</span> are
                deduped.
              </p>
            </div>
          </div>
        </div>
      </div>
    </SettingsRow>
  );
}
