"use client";

import type { SourceConnector } from "@buffalo/schema";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";

import { removeYourSource, type YourSources } from "./actions";
import { byWeek, COVERAGE, evidenceByDay, filledCount } from "./coverage";
import { CoverageList, CoverageTable, type Opening } from "./CoverageMap";
import { SourceList, type ListedSource } from "./SourceList";
import { needsYou, SourcePanel } from "./SourcePanel";
import styles from "./sources.module.css";

import {
  CHART_DAYS,
  CHART_WEEKS,
  CrosshairProvider,
  DayStrip,
  SinceBullet,
  WeekBars,
} from "@/components/patterns/Chart";
import { Empty } from "@/components/patterns/Empty";
import {
  EmptySlot,
  Figure,
  LeadRow,
  PageBar,
} from "@/components/patterns/Instrument";
import { PageSheet } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { whyFailed } from "@/lib/http/whyFailed";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { kindMark, markWords, readMarks, sourceMarks } from "@/profile/marks";
import {
  fetchYourProjects,
  fetchYourSources,
  PROJECTS,
  readReadings,
  SOURCES,
  useReadings,
  useYourProjects,
  useYourSources,
} from "@/profile/ownerData";
import { dayWord, times, weekWord } from "@/profile/projects/measures/words";
import { ProjectsTabs, SOURCES_TAB } from "@/profile/projects/ProjectsTabs";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { AGENT_MCP_URL } from "@/projectRecord/connect";
import type { SourceRow } from "@/projectRecord/connectors/connect";
import type { SignInOutcome } from "@/projectRecord/connectors/signInOutcome";
import type { ProjectReadings } from "@/projectRecord/readings";
import { useAuthStore } from "@/stores/authStore";
import { readOwner } from "@/stores/ownerReads";
import { DAY_MS } from "@/time/duration";

/*
 * Sources, a tab of Projects (the coverage map on the Instrument frame): the
 * bar with one blue Connect a source, four figures (charts filled, what needs
 * you, sold, people reached), the map of every project's charts filled or
 * waiting on a source, then every source read nightly. A cell or row opens the
 * project's panel with the key field in place. A key is sealed on the server
 * and never shown again.
 */

const PHONE = "(max-width: 639px)";
/** The figure line's own height, so a chart never reaches the label above. */
const LEAD_CHART = 22;

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePhone(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

export interface ConnectAsk {
  readonly connector: string;
  readonly projectId: string;
}

type Loaded =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly error: string }
  | {
      readonly status: "ready";
      readonly projects: readonly YourProject[];
      readonly sources: YourSources;
    };

const NONE: Readonly<Record<string, ProjectReadings>> = {};

const SIGNED_IN: Readonly<
  Record<SignInOutcome, { readonly text: string; readonly detail?: string }>
> = {
  connected: { text: "Connected Square", detail: "Read every night." },
  cancelled: {
    text: "Square isn’t connected",
    detail: "You said no at Square.",
  },
  taken: {
    text: "Square isn’t connected",
    detail: "That account is already on another project.",
  },
  failed: {
    text: "Square didn’t connect",
    detail: "Nothing was kept. Try again.",
  },
};

export function SourcesHome({
  ask,
  signedIn = null,
}: {
  ask: ConnectAsk | null;
  signedIn?: SignInOutcome | null;
}) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  // Nothing above this page asks who a signed-out visitor is, so it asks:
  // without this they wait on the loading rows and never reach "Sign in".
  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);
  const phone = usePhone();
  const [opening, setOpening] = useState<Opening | null>(null);
  const asked = useRef(false);
  // The shell's own overlay layer, outside the page's stacking context, so a
  // phone's sheet rises over the search dock instead of under it.
  const [overlays, setOverlays] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setOverlays(
      [...document.querySelectorAll<HTMLElement>("[data-instrument]")].find(
        (layer) => !layer.closest("main"),
      ) ?? null,
    );
  }, []);

  // Your projects, sources and readings come from the cache every signed-in
  // page shares: shown at once when held, read again behind them.
  const projectsRead = useYourProjects(uid);
  const sourcesRead = useYourSources(uid);
  const loaded = useMemo<Loaded>(() => {
    if (sourcesRead.value === undefined) {
      return sourcesRead.error
        ? { status: "failed", error: sourcesRead.error }
        : { status: "loading" };
    }
    if (projectsRead.value === undefined && !projectsRead.error) {
      return { status: "loading" };
    }
    return {
      status: "ready",
      // Only an owner connects a project's sources: a teammate's project
      // stays on Projects, never here.
      projects: (projectsRead.value?.projects ?? []).filter(
        (item) => item.project.status !== "archived" && item.role === "owner",
      ),
      sources: sourcesRead.value,
    };
  }, [
    projectsRead.value,
    projectsRead.error,
    sourcesRead.value,
    sourcesRead.error,
  ]);
  const readingIds = useMemo(
    () =>
      loaded.status === "ready"
        ? loaded.projects
            .filter((item) => item.project.status !== "paused")
            .map((item) => item.project.id)
        : [],
    [loaded],
  );
  useEffect(() => {
    if (uid && readingIds.length) {
      void readReadings(uid, readingIds);
    }
  }, [uid, readingIds]);
  const shown = useReadings(uid, readingIds);
  const held = loaded.status === "ready" ? shown : null;
  const read: Readonly<Record<string, ProjectReadings>> | null =
    held === null || held.status === "loading"
      ? null
      : held.status === "ready"
        ? held.value
        : NONE;

  const load = useCallback(async () => {
    if (!uid) {
      return;
    }
    await Promise.all([
      readOwner(uid, PROJECTS, fetchYourProjects, { force: true }),
      readOwner(uid, SOURCES, fetchYourSources, { force: true }),
    ]);
    if (readingIds.length) {
      await readReadings(uid, readingIds, null, { force: true });
    }
  }, [uid, readingIds]);

  // An agent's consent link opens the panel on its project, key field ready.
  // Back from a service's own sign-in, the page says how that went instead,
  // and opens the panel again only when there is something left to do.
  useEffect(() => {
    if (loaded.status !== "ready" || asked.current || !(ask ?? signedIn)) {
      return;
    }
    asked.current = true;
    if (signedIn) {
      say({
        look: "toast",
        tone: signedIn === "failed" ? "failed" : undefined,
        ...SIGNED_IN[signedIn],
        irreversible: true,
      });
      // Said once: a reload or a shared address doesn't say it again.
      window.history.replaceState(null, "", SOURCES_TAB);
    }
    const offer = loaded.sources.offers.find(
      (each) => each.connector === ask?.connector,
    );
    if (ask && offer && signedIn !== "connected") {
      setOpening({
        projectId: ask.projectId,
        connector: offer.connector,
        asked: !signedIn,
      });
    }
  }, [loaded, ask, signedIn]);

  if (initialized && !uid) {
    return (
      <div className={styles["page"]}>
        <PageBar title="Projects" purpose="What we check for each project" />
        <PageSheet>
          <Empty
            variant="gated"
            title="Sign in to see your sources"
            description="Sources are private to you and the people on your projects."
            action={{
              href: `/signin?redirect=${encodeURIComponent(
                ask
                  ? `${SOURCES_TAB}&connect=${ask.connector}&project=${ask.projectId}`
                  : SOURCES_TAB,
              )}`,
              label: "Sign in",
            }}
          />
        </PageSheet>
      </div>
    );
  }

  const ready = loaded.status === "ready" ? loaded : null;
  const projects = ready?.projects ?? [];
  const data = ready?.sources ?? null;
  const owners = new Set(
    (data?.projects ?? []).filter((p) => p.owner).map((p) => p.id),
  );
  const ownedProjects = projects.filter((item) => owners.has(item.project.id));
  const readings = read ?? NONE;

  const stampRows = (data?.sources ?? []).filter((row) => row.lastReadAt);
  const stamp = stampRows.length
    ? {
        from: markWords(sourceMarks(stampRows)),
        checkedAt:
          stampRows
            .map((row) => row.lastReadAt)
            .filter((at): at is string => at !== null)
            .sort()
            .at(-1) ?? null,
      }
    : null;

  // Two services sell: the person picks theirs.
  const square = data?.offers.some((o) => o.connector === "square") ?? false;
  const firstOwned = ownedProjects[0]?.project.id ?? null;
  const connectAction = ownedProjects.length ? (
    <Button
      size="sm"
      onClick={() =>
        setOpening({ projectId: null, connector: square ? null : "stripe" })
      }
    >
      Connect a source
    </Button>
  ) : null;

  const opened = opening
    ? (projects.find((item) => item.project.id === opening.projectId) ?? null)
    : null;

  const remove = async (row: SourceRow) => {
    const result = await ownerToken()
      .then((token) => removeYourSource(token, row.projectId, row.sourceId))
      .catch(() => ({
        ok: false as const,
        error: `Couldn’t remove ${row.label}. Try again.`,
      }));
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
      detail: row.last4
        ? "Its key is deleted."
        : row.connector
          ? "We can no longer read it."
          : undefined,
      irreversible: true,
    });
    await load();
  };

  return (
    <CrosshairProvider>
      <div className={styles["page"]}>
        <PageBar
          title="Projects"
          purpose="What we check for each project"
          beside={<ProjectsTabs current="sources" />}
          stamp={stamp}
          action={connectAction}
        />
        <PageSheet>
          {loaded.status === "failed" ? (
            <Empty
              variant="error"
              title="Your sources didn’t load"
              description={whyFailed(loaded.error)}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void load()}
                >
                  Try again
                </Button>
              }
            />
          ) : !ready || !data ? (
            <div className={styles["loading"]} aria-busy="true">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-6 w-1/3" />
            </div>
          ) : projects.length === 0 ? (
            <Empty
              title="Sources belong to a project, and you don’t have one yet."
              description={`Start one here, or let your agent do it: add ${AGENT_MCP_URL} to Claude or ChatGPT and say “start my projects on Buffalo Projects.”`}
              action={{ href: PROJECTS_PATH, label: "Start a project" }}
            />
          ) : (
            <>
              <Lead
                projects={projects}
                read={read}
                rows={data.sources}
                onConnect={(connector) =>
                  setOpening({ projectId: firstOwned, connector })
                }
                canConnect={ownedProjects.length > 0}
                square={square}
              />
              {phone ? (
                <CoverageList
                  projects={projects}
                  read={readings}
                  loading={read === null}
                  owners={owners}
                  onOpen={setOpening}
                />
              ) : (
                <CoverageTable
                  projects={projects}
                  read={readings}
                  loading={read === null}
                  owners={owners}
                  open={opening?.projectId ?? null}
                  onOpen={setOpening}
                />
              )}
              <SourceList
                sources={listed(data.sources, readings)}
                paths={Object.fromEntries(
                  projects.map((item) => [item.project.id, item.project.path]),
                )}
                phone={phone}
                onOpen={setOpening}
              />
              <p className={styles["agentLine"]}>
                Your agent connects these with <code>buffalo.connect</code>, or
                sends you a link to finish here.
              </p>
            </>
          )}
        </PageSheet>
      </div>
      {opening && data && (phone ? overlays : true)
        ? (() => {
            const panel = (
              <SourcePanel
                item={opened}
                projects={ownedProjects}
                r={opened ? readings[opened.project.id] : undefined}
                rows={
                  opened
                    ? data.sources.filter(
                        (row) => row.projectId === opened.project.id,
                      )
                    : []
                }
                offers={data.offers}
                connector={opening.connector}
                asked={Boolean(opening.asked)}
                owner={opened ? owners.has(opened.project.id) : false}
                canStoreKeys={data.canStoreKeys}
                phone={phone}
                onPick={(projectId, connector) =>
                  setOpening({ projectId, connector, asked: opening.asked })
                }
                onClose={() => setOpening(null)}
                onConnected={async (label, last4) => {
                  setOpening(null);
                  say({
                    look: "toast",
                    text: `Connected ${label}`,
                    detail: `Key ending ${last4}. Read every night.`,
                    irreversible: true,
                  });
                  await load();
                }}
                onRemove={remove}
              />
            );
            return phone && overlays ? createPortal(panel, overlays) : panel;
          })()
        : null}
    </CrosshairProvider>
  );
}

/** Each source with the days it wrote evidence, needs-you first. */
function listed(
  rows: readonly SourceRow[],
  read: Readonly<Record<string, ProjectReadings>>,
): ListedSource[] {
  return rows.map((row) => {
    const r = read[row.projectId];
    return {
      row,
      days: r?.sourceDays[row.sourceId] ?? null,
      from: r?.from ?? null,
    };
  });
}

/* ---------- the lead row ---------- */

function Lead({
  projects,
  read,
  rows,
  canConnect,
  square,
  onConnect,
}: {
  projects: readonly YourProject[];
  read: Readonly<Record<string, ProjectReadings>> | null;
  rows: readonly SourceRow[];
  canConnect: boolean;
  /** Square can be connected too, so Sold asks which one. */
  square: boolean;
  onConnect: (connector: SourceConnector | null) => void;
}) {
  const measured = useMemo(
    () =>
      read
        ? projects.flatMap((item) => {
            const r = read[item.project.id];
            return r ? [r] : [];
          })
        : [],
    [projects, read],
  );

  if (!read) {
    return (
      <LeadRow label="Across your sources" busy>
        {["Charts filled", "Needs you", "Sold", "People reached"].map(
          (label) => (
            <Figure
              key={label}
              label={label}
              empty={<Skeleton variant="block" />}
            />
          ),
        )}
      </LeadRow>
    );
  }

  const from = measured[0]?.from ?? null;
  const total = projects.length * COVERAGE.length;
  const filled = projects.reduce(
    (sum, item) => sum + filledCount(read[item.project.id]?.connected ?? []),
    0,
  );
  const daily = evidenceByDay(measured, CHART_DAYS);
  const pieces = daily.reduce((a, b) => a + b, 0);

  const needing = rows.filter(needsYou);
  const readAts = rows
    .filter((row) => !needsYou(row) && row.lastReadAt)
    .map((row) => Date.parse(row.lastReadAt ?? ""))
    .filter(Number.isFinite);
  const stalest = readAts.length ? Math.min(...readAts) : null;
  const staleDays =
    stalest === null
      ? null
      : Math.max(0, Math.floor((Date.now() - stalest) / DAY_MS));

  const paying = measured.filter((r) => r.connected.includes("payments"));
  const sold = byWeek(
    Array.from({ length: CHART_DAYS }, (_, d) =>
      paying.reduce((sum, r) => sum + (r.lanes.sold[d] ?? 0), 0),
    ),
    CHART_WEEKS,
  );
  const soldAll = sold.reduce((a, b) => a + b, 0);
  const sellers = readMarks(
    ...paying.map(({ square }) => ({
      connected: ["payments" as const],
      square,
    })),
  );
  // Stripe counts payments; Square counts orders.
  const sale = paying.some((r) => r.square) ? "sale" : "payment";

  const counting = measured.filter((r) => r.connected.includes("analytics"));
  const reached = byWeek(
    Array.from({ length: CHART_DAYS }, (_, d) =>
      counting.reduce((sum, r) => sum + (r.reached[d] ?? 0), 0),
    ),
    CHART_WEEKS,
  );
  const reachedAll = reached.reduce((a, b) => a + b, 0);

  const connect = (connector: SourceConnector | null, name: string) =>
    canConnect ? (
      <Button
        variant="secondary"
        size="xs"
        onClick={() => onConnect(connector)}
      >
        Connect {name}
      </Button>
    ) : null;

  return (
    <LeadRow label="Across your sources">
      <Figure
        label="Charts filled"
        value={String(filled)}
        unit={`of ${total}`}
        chart={
          from ? (
            <DayStrip
              label={`Charts filled: ${filled} of ${total} read a source; ${times(pieces, "piece")} of evidence read in twelve weeks.`}
              values={daily}
              scaled
              height={LEAD_CHART}
              tip={(d) => ({
                when: dayWord(from, d),
                value: daily[d]
                  ? times(daily[d] ?? 0, "piece") + " read"
                  : "Nothing read",
              })}
            />
          ) : null
        }
      />
      <Figure
        label="Needs you"
        value={String(needing.length)}
        unit={needing.length ? markWords(sourceMarks(needing)) : "sources"}
        tone={needing.length ? "warn" : undefined}
        chart={
          <SinceBullet
            label={
              staleDays === null
                ? "Nothing read yet."
                : `The longest since a source was read: ${times(staleDays, "day")}.`
            }
            days={staleDays}
            after={2}
            max={14}
            height={LEAD_CHART}
            tip={
              staleDays === null
                ? null
                : {
                    when: "Longest since a read",
                    value: `${times(staleDays, "day")} · amber at 2`,
                  }
            }
          />
        }
      />
      <Figure
        label="Sold"
        value={String(soldAll)}
        unit={`${sale}s, 12 weeks`}
        empty={
          paying.length || !from ? undefined : (
            <EmptySlot
              sources={[
                kindMark("payments"),
                ...(square
                  ? [{ name: "square" as const, label: "Square" }]
                  : []),
              ]}
              action={
                square ? connect(null, "sales") : connect("stripe", "Stripe")
              }
            />
          )
        }
        chart={
          from ? (
            <WeekBars
              label={`Sold: ${times(soldAll, sale)} in twelve weeks, from ${markWords(sellers)}.`}
              values={sold}
              height={LEAD_CHART}
              tip={(w) => ({
                when: weekWord(from, w),
                value: times(sold[w] ?? 0, sale),
              })}
            />
          ) : null
        }
      />
      <Figure
        label="People reached"
        value={reachedAll.toLocaleString("en-US")}
        unit="in 12 weeks"
        empty={
          counting.length || !from ? undefined : (
            <EmptySlot
              sources={[{ name: "plausible", label: "Plausible" }]}
              action={connect("plausible", "Plausible")}
            />
          )
        }
        chart={
          from ? (
            <WeekBars
              label={`People reached: ${times(reachedAll, "person", "people")} in twelve weeks, from Plausible.`}
              values={reached}
              height={LEAD_CHART}
              tip={(w) => ({
                when: weekWord(from, w),
                value: times(reached[w] ?? 0, "person", "people"),
              })}
            />
          ) : null
        }
      />
    </LeadRow>
  );
}
