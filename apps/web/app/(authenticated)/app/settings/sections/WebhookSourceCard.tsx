"use client";

import { Check, ChevronDown, Copy, Webhook } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "../components/SettingsAtoms";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const EXAMPLE_BODY = `{
  "title": "Shipped the v2 dashboard",
  "url": "https://example.com/changelog/v2",
  "occurredAt": "2026-06-14T15:00:00Z",
  "sourceRef": "changelog-v2"
}`;

async function authedFetch(input: string, init?: RequestInit) {
  const { getAuth } = await import("firebase/auth");
  const token = await getAuth().currentUser?.getIdToken();
  if (!token) {
    throw new Error("Sign in required");
  }
  return fetch(input, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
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
      const res = await authedFetch("/api/builder/sources/webhook");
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
      const res = await authedFetch("/api/builder/sources/webhook", {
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
    <div className="flex min-w-0 items-center gap-2">
      <span className="text-foreground-secondary">
        <Webhook size={16} strokeWidth={1.7} />
      </span>
      <p className="text-[14px] font-medium text-foreground">Inbound webhook</p>
      <span className="truncate text-[12px] text-foreground-secondary">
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
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((v) => !v)}
            className="-mx-1 flex items-center justify-between gap-3 rounded-control px-1 py-0.5 text-left transition-colors hover:bg-foreground/[0.03]"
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
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3">
            {titleRow}
            {statusBadge}
          </div>
        )}

        <div id={bodyId} hidden={!open} className="flex flex-col gap-3">
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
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
            <p className="text-[12px] text-foreground-secondary">
              A URL is active. It&rsquo;s shown only once at creation —
              regenerate to get a new one (the old one stops working).
            </p>
          )}

          {url && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 rounded-control border border-success/40 bg-success/[0.07] px-3 py-2">
                <Check
                  size={14}
                  strokeWidth={2}
                  className="shrink-0 text-success"
                />
                <code className="flex-1 truncate font-mono text-[12px] text-foreground">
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
              <p className="text-[12px] text-warning">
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
              className="-mx-1 h-auto w-fit gap-1.5 px-1 py-0.5 text-[12px] text-foreground-secondary hover:bg-transparent hover:text-foreground"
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
                <pre className="overflow-x-auto rounded-control border border-border bg-background px-3 py-2.5 font-mono text-[12px] leading-relaxed text-foreground-secondary">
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
              <p className="text-[12px] text-foreground-secondary">
                Only <span className="font-mono text-foreground">title</span> is
                required. Repeat posts with the same{" "}
                <span className="font-mono text-foreground">sourceRef</span> are
                deduped.
              </p>
            </div>
          </div>
        </div>
      </div>
    </SettingsRow>
  );
}
