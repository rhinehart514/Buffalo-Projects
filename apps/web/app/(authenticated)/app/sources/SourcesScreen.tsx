"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { AgentsSection } from "./AgentPanels";
import { AgentSources } from "./AgentSources";
import { CalendarSourceCard } from "./CalendarSourceCard";
import { GitHubSource, useGitHubSource } from "./GitHubSource";
import { LinearSourceCard } from "./LinearSourceCard";
import { RssSourceCard } from "./RssSourceCard";
import { WebhookSourceCard } from "./WebhookSourceCard";

import { FormPage } from "@/components/patterns/FormPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { ConnectionsPanel } from "@/connections/ui/ConnectionsPanel";
import type { Builder } from "@/domain/builderContract";
import { clientRequest } from "@/lib/http/clientRequest";
import { EmptyLine } from "@/profile/EmptyLine";

/** One part of the page: a hairline, its label, then its rows. */
function Part({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-1 border-t border-line pt-4"
    >
      <h2 id={id} className="pb-1 text-micro text-ink-3 uppercase">
        {label}
      </h2>
      {children}
    </section>
  );
}

/** Rows in the shape of the real ones while they load. */
function Waiting({ what }: { what: string }) {
  return (
    <div role="status" aria-label={`Loading ${what}`} className="flex flex-col">
      {[0, 1].map((row) => (
        <div key={row} className="flex flex-col gap-2 py-3">
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-3 w-80 max-w-full" />
        </div>
      ))}
    </div>
  );
}

/** Whether this builder already has an API key; null while it loads. */
function useHasApiKey() {
  const [has, setHas] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { builder } = await clientRequest<{ builder: Builder | null }>(
        "/api/builder",
        {},
        "Couldn’t load your key.",
      );
      setHas(Boolean(builder?.hasApiKey));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { has, failed, retry: () => void load() };
}

/**
 * /app/sources: everything that feeds your record, one row each. GitHub and
 * what it read, the agents that work from it, and the outside tools that
 * post into it.
 */
export function SourcesScreen() {
  const github = useGitHubSource();
  const key = useHasApiKey();
  return (
    <FormPage align="top" title="Sources">
      <div className="flex flex-col gap-6 pb-12">
        <Part id="sources-github" label="GitHub">
          {github.data ? (
            <GitHubSource source={github} data={github.data} />
          ) : github.error ? (
            <EmptyLine
              text={github.error}
              action="Try again"
              onAct={() => void github.load()}
            />
          ) : (
            <Waiting what="GitHub" />
          )}
        </Part>

        <Part id="sources-agents" label="Agents">
          {key.has !== null ? (
            <AgentSources hasApiKey={key.has} />
          ) : key.failed ? (
            <EmptyLine
              text="Couldn’t load your key."
              action="Try again"
              onAct={key.retry}
            />
          ) : (
            <Waiting what="your key" />
          )}
          {github.data ? (
            <AgentsSection
              agents={github.data.agents}
              onChange={() => void github.load()}
            />
          ) : null}
        </Part>

        <Part id="sources-tools" label="Tools">
          <ConnectionsPanel />
          <LinearSourceCard />
          <WebhookSourceCard collapsible />
          <CalendarSourceCard />
          <RssSourceCard collapsible />
        </Part>
      </div>
    </FormPage>
  );
}
