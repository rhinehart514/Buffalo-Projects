"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";

import {
  connectYourSource,
  readYourSources,
  removeYourSource,
  type ConnectorOffer,
  type YourSources,
} from "./actions";
import styles from "./sources.module.css";

import { Empty } from "@/components/patterns/Empty";
import { IndexPage } from "@/components/patterns/IndexPage";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Row, Rows } from "@/components/ui/Rows";
import { NativeSelect } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { SourceRow } from "@/projectRecord/connectors/connect";
import { describeAge } from "@/record/freshness";
import { useAuthStore } from "@/stores/authStore";

/*
 * Sources: everything a person brought across their projects, what each one
 * fills in a project's charts, and how its nightly read is going. Connecting
 * one takes a read-only key; it is never shown again.
 */

const CRUMBS = [{ label: "Your projects", href: "/projects" }] as const;

const STATE_WORD: Record<SourceRow["state"], string> = {
  reading: "Reading",
  failing: "Failing",
  reconnect: "Needs reconnecting",
  waiting: "Not connected",
  "not-connected": "Not connected",
  idle: "Not read",
};

function readLine(row: SourceRow, now: number): string {
  const age = describeAge(row.lastReadAt, now);
  if (row.state === "reading") {
    return age ? `Read ${age.ago}` : "First read tonight";
  }
  return STATE_WORD[row.state];
}

function fillsLine(fills: readonly string[]): string {
  return fills.length ? `Fills ${fills.join(", ")}` : "Fills nothing yet";
}

export interface ConnectAsk {
  readonly connector: string;
  readonly projectId: string;
}

export function SourcesHome({ ask }: { ask: ConnectAsk | null }) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [data, setData] = useState<YourSources | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<{
    offer: ConnectorOffer;
    projectId: string | null;
  } | null>(null);
  const asked = useRef(false);
  // The shell's own overlay layer, outside the page's stacking context, so a
  // phone's drawer rises over the search dock instead of under it.
  const [overlays, setOverlays] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setOverlays(
      [...document.querySelectorAll<HTMLElement>("[data-instrument]")].find(
        (layer) => !layer.closest("main"),
      ) ?? null,
    );
  }, []);

  const load = useCallback(async () => {
    try {
      const result = await readYourSources(await ownerToken());
      if (result.ok) {
        setData(result.value);
        setProblem(null);
      } else {
        setProblem(result.error);
      }
    } catch (error) {
      setProblem(
        error instanceof Error ? error.message : "Couldn’t read your sources.",
      );
    }
  }, []);

  useEffect(() => {
    if (uid) {
      void load();
    }
  }, [uid, load]);

  // A consent link from an agent opens the connect sheet on its project.
  useEffect(() => {
    if (!data || !ask || asked.current) {
      return;
    }
    asked.current = true;
    const offer = data.offers.find((o) => o.connector === ask.connector);
    if (offer) {
      setConnecting({ offer, projectId: ask.projectId });
    }
  }, [data, ask]);

  if (initialized && !uid) {
    return (
      <IndexPage
        crumbs={CRUMBS}
        title="Sources"
        summary="Where the numbers in your projects come from."
      >
        <Empty
          variant="gated"
          title="Sign in to see your sources"
          description="Sources are private to you and the people on your projects."
          action={{
            href: `/signin?redirect=${encodeURIComponent(
              ask
                ? `/sources?connect=${ask.connector}&project=${ask.projectId}`
                : "/sources",
            )}`,
            label: "Sign in",
          }}
        />
      </IndexPage>
    );
  }

  const now = Date.now();
  const owned = data?.projects.filter((p) => p.owner) ?? [];
  const byProject = (data?.projects ?? [])
    .map((project) => ({
      project,
      rows: (data?.sources ?? []).filter((s) => s.projectId === project.id),
    }))
    .filter((group) => group.rows.length > 0);
  const count = data?.sources.length ?? 0;

  const remove = async (row: SourceRow) => {
    const result = await removeYourSource(
      await ownerToken(),
      row.projectId,
      row.sourceId,
    );
    if (!result.ok) {
      say({
        look: "toast",
        tone: "failed",
        text: result.error,
        keep: true,
        irreversible: true,
      });
      return;
    }
    say({
      look: "toast",
      text: `Removed ${row.label}`,
      detail: row.last4 ? "Its key is deleted." : undefined,
      irreversible: true,
    });
    await load();
  };

  return (
    <IndexPage
      crumbs={CRUMBS}
      title="Sources"
      summary={
        data
          ? `${count} ${count === 1 ? "source" : "sources"} across ${data.projects.length} ${data.projects.length === 1 ? "project" : "projects"}. Every chart reads only what a source says, read by us every night.`
          : "Where the numbers in your projects come from."
      }
    >
      {problem ? (
        <Empty
          variant="error"
          title="Your sources didn’t load"
          description={problem}
          action={
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      ) : !data ? (
        <div className={styles["loading"]} aria-busy="true">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-6 w-1/3" />
        </div>
      ) : (
        <div className={styles["stack"]}>
          {data.projects.length === 0 ? (
            <Empty
              title="Start a project first"
              description="A source belongs to a project. Start one, then bring what it reads."
              action={{ href: "/projects", label: "Your projects" }}
            />
          ) : null}
          {byProject.map(({ project, rows }) => (
            <Rows key={project.id} label={project.name}>
              {rows.map((row) => (
                <Row
                  key={row.sourceId}
                  lead={row.label}
                  detail={[
                    fillsLine(row.fills),
                    row.last4 ? `key ending ${row.last4}` : null,
                    row.state === "reading" || row.state === "idle"
                      ? readLine(row, now)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  note={
                    row.state === "reading" || row.state === "idle"
                      ? undefined
                      : `${STATE_WORD[row.state]}. ${row.reason ?? ""}`.trim()
                  }
                  action={
                    row.canChange ? (
                      <span className={styles["actions"]}>
                        {row.connector &&
                        row.state !== "reading" &&
                        row.state !== "waiting" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              const offer = data.offers.find(
                                (o) => o.connector === row.connector,
                              );
                              if (offer) {
                                setConnecting({
                                  offer,
                                  projectId: row.projectId,
                                });
                              }
                            }}
                          >
                            Reconnect
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void remove(row)}
                        >
                          Remove
                        </Button>
                      </span>
                    ) : null
                  }
                  weight={row.state === "idle" ? 0.6 : 1}
                />
              ))}
            </Rows>
          ))}
          {data.projects.length > 0 ? (
            <Rows label="Connect a source">
              {data.offers.map((offer) => (
                <Row
                  key={offer.connector}
                  lead={offer.name}
                  detail={`${fillsLine(offer.fills)} · with a read-only key`}
                  action={
                    owned.length ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setConnecting({ offer, projectId: null })
                        }
                      >
                        Connect
                      </Button>
                    ) : null
                  }
                />
              ))}
              {data.comingSoon.map((soon) => (
                <Row
                  key={soon.name}
                  lead={soon.name}
                  detail={`${fillsLine(soon.fills)} · not available yet`}
                  weight={0.6}
                />
              ))}
            </Rows>
          ) : null}
          {data.projects.length > 0 && owned.length === 0 ? (
            <p className={styles["note"]}>
              Only a project’s owners connect sources.
            </p>
          ) : null}
          {data.projects.length > 0 ? (
            <p className={styles["note"]}>
              Your agent can connect these too: give it a key with the sources
              scope and it calls buffalo.connect, or it sends you a link to
              finish here. A number an agent only reports is never charted.
            </p>
          ) : null}
        </div>
      )}
      {connecting && data && overlays
        ? createPortal(
            <ConnectSheet
              offer={connecting.offer}
              projects={owned}
              projectId={connecting.projectId}
              canStoreKeys={data.canStoreKeys}
              onClose={() => setConnecting(null)}
              onConnected={async (label, last4) => {
                setConnecting(null);
                say({
                  look: "toast",
                  text: `Connected ${label}`,
                  detail: `Key ending ${last4}. We read it every night.`,
                  irreversible: true,
                });
                await load();
              }}
            />,
            overlays,
          )
        : null}
    </IndexPage>
  );
}

function ConnectSheet({
  offer,
  projects,
  projectId,
  canStoreKeys,
  onClose,
  onConnected,
}: {
  offer: ConnectorOffer;
  projects: readonly { id: string; name: string }[];
  projectId: string | null;
  canStoreKeys: boolean;
  onClose: () => void;
  onConnected: (label: string, last4: string) => Promise<void>;
}) {
  const [project, setProject] = useState(
    projects.find((p) => p.id === projectId)?.id ?? projects[0]?.id ?? "",
  );
  const [key, setKey] = useState("");
  const [site, setSite] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!project || key.trim().length < 8) {
      setError("Paste the key first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await connectYourSource(await ownerToken(), project, {
        connector: offer.connector,
        key: key.trim(),
        site: offer.needsSite ? site.trim() : undefined,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKey("");
      await onConnected(result.value.label, result.value.last4);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn’t connect it.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      title={`Connect ${offer.name}`}
      locked={saving}
      initialFocus={first}
      onClose={onClose}
    >
      <form className={sheet["composer"]} onSubmit={(e) => void submit(e)}>
        <div className={sheet["body"]}>
          <p className={styles["howTo"]}>{offer.howTo}</p>
          {projects.length > 1 ? (
            <label className={sheet["line"]}>
              <span className={sheet["label"]}>Project</span>
              <NativeSelect
                value={project}
                onChange={(e) => setProject(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : null}
          <label className={sheet["line"]}>
            <span className={sheet["label"]}>
              {offer.connector === "stripe"
                ? "Restricted key"
                : "Stats API key"}
            </span>
            <Input
              ref={first}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={
                offer.connector === "stripe" ? "rk_live_…" : "Paste the key"
              }
            />
          </label>
          {offer.needsSite ? (
            <label className={sheet["line"]}>
              <span className={sheet["label"]}>Site in Plausible</span>
              <Input
                value={site}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setSite(e.target.value)}
                placeholder="example.com"
              />
            </label>
          ) : null}
          {!canStoreKeys ? (
            <p className={sheet["problem"]} role="alert">
              Buffalo Projects can’t store keys safely yet, so sources can’t be
              connected. Nothing you need to do.
            </p>
          ) : null}
          {error ? (
            <p className={sheet["problem"]} role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Read-only. Stored sealed; you’ll only see its last four characters.
            Remove it any time.
          </p>
          <Button type="submit" disabled={!canStoreKeys || saving}>
            {saving ? "Connecting…" : "Connect"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
