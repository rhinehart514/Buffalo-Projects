"use client";

import { useRouter } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { FirstStep } from "./FirstStep";
import { EditableName, projectFrame, whoseWords } from "./frame";
import { deleteWithUndo } from "./leaving";
import { measureViews } from "./measures/charts";
import { HealthOpen } from "./measures/HealthOpen";
import {
  LEAD_KEYS,
  MeasureFigure,
  ProjectLadder,
  ProjectTimeline,
  REST_KEYS,
  useProjectReadings,
} from "./measures/MeasuresOpen";
import { times, weekWord } from "./measures/words";
import { ProjectInspector } from "./panes";
import { AddFromBuffalo, ProjectAhead } from "./ProjectAhead";
import { ProjectHandoffs, useHandoffs } from "./ProjectHandoffs";
import { ProjectOrders } from "./ProjectOrders";
import { ProjectPhotos } from "./ProjectPhotos";
import room from "./ProjectRoom.module.css";
import styles from "./projects.module.css";
import { ProjectScout } from "./ProjectScout";
import { SOURCES_TAB } from "./ProjectsTabs";
import { useScout } from "./scoutClient";
import { WaitingSources, waitsUnread } from "./WaitingSource";

import { Link } from "@/components/common/Link";
import { CrosshairProvider, WeekBars } from "@/components/patterns/Chart";
import {
  BrandMark,
  FigureGrid,
  RecordRows,
  type RecordRowItem,
  type StageName,
} from "@/components/patterns/Instrument";
import {
  PageCover,
  PageSheet,
  SectionHead,
  type SourceStampProps,
} from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { FUNDING_FIT_LABELS } from "@/funding/fit";
import { Settings } from "@/icons";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { publicPageUrl } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { readMarks, sourceMark } from "@/profile/marks";
import {
  fetchYourProjects,
  PROJECTS,
  useYourProjects,
} from "@/profile/ownerData";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import { CompanyFacts } from "@/profile/public/record/CompanyFacts";
import {
  fundingOpenTo,
  relinkSource,
  renameProject,
  setProjectWords,
  unlinkSource,
  type ProgramOpenToIt,
  type YourProject,
} from "@/profile/public/record/ownerActions";
import { ownerToken, publishLines } from "@/profile/public/record/ownerClient";
import { ProjectPeople } from "@/profile/public/record/People";
import {
  ShareButton,
  SharePanel,
  SharingChip,
  useSharing,
} from "@/profile/public/record/Share";
import { ledeOf } from "@/profile/public/record/sharedProject";
import { sourceWord } from "@/profile/public/record/words";
import type { ProjectPage, PublicLine } from "@/projectRecord/publicRead";
import type { ProjectReadings } from "@/projectRecord/readings";
import { useAuthStore } from "@/stores/authStore";
import { readOwner } from "@/stores/ownerReads";
import { formatBuffaloDate } from "@/time/buffaloDate";

export interface OwnerControls {
  /** Read the owner's project again after a change the server made. */
  readonly reload: () => Promise<void>;
}

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * One of your projects: its name and the road from an idea to
 * getting paid, each stop dated from evidence. Under them, while
 * nothing has been read from it, the one thing to do first beside the money
 * open now; after that, one line through today, its last twelve weeks on the left and what is ahead
 * on the right (the jobs, events and money its people added, after what waits
 * on you), then handoffs, its orders, its photos and its five latest facts. The bar's blue
 * move adds from Buffalo; every measure, and Health, is one press away in a
 * sheet.
 * Settings (name, sources, people, sharing, facts, delete) open in another.
 * Someone on it who doesn't own it (its team, or its owners added them)
 * reads the same record with one quiet line of whose it is, and none of the
 * owner's controls: no settings, sharing, sources to add or lines to show.
 * Visitors never see this; they get ProjectView.
 */
export function ProjectRoom({
  page,
  owner,
}: {
  page: ProjectPage;
  owner: OwnerControls;
}) {
  const router = useRouter();
  // Only its owner changes it; anyone else on it reads and records.
  const mine = page.isOwner;
  const [project, setProject] = useState(page.project);
  useEffect(() => setProject(page.project), [page.project]);
  // Its row in Your projects, from the cache every signed-in page shares.
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const yours = useYourProjects(uid).value;
  const held = useMemo(() => {
    const index = (yours?.projects ?? []).findIndex(
      (each) => each.project.id === page.project.id,
    );
    const value = yours?.projects[index];
    return value ? { value, index } : null;
  }, [yours, page.project.id]);
  const [item, setItem] = useState<{
    readonly value: YourProject;
    readonly index: number;
  } | null>(held);
  useEffect(() => setItem(held), [held]);
  const [attaching, setAttaching] = useState(false);

  const readItem = useCallback(
    () =>
      uid
        ? readOwner(uid, PROJECTS, fetchYourProjects, { force: true })
        : Promise.resolve(),
    [uid],
  );

  const reload = useCallback(() => {
    void Promise.all([owner.reload(), readItem()]).catch(() => undefined);
  }, [owner, readItem]);

  const [settings, setSettings] = useState(false);
  // No source of its own yet: the idea's card, until its first source lands
  // and the person moves on to its measures.
  const [stepping, setStepping] = useState(
    () => mine && page.project.sources.every(waitsUnread),
  );
  const [measures, setMeasures] = useState(false);
  const [allLines, setAllLines] = useState(false);

  const frame = useMemo(
    () =>
      item ? { ...projectFrame(item.value, item.index), href: null } : null,
    [item],
  );

  async function show(line: PublicLine, published: boolean) {
    const swap = (to: boolean) =>
      setProject((current) => ({
        ...current,
        lines: current.lines.map((each) =>
          each.id === line.id ? { ...each, published: to } : each,
        ),
      }));
    swap(published);
    try {
      await publishLines(project.id, [line.id], published);
    } catch (error) {
      swap(!published);
      failed(error instanceof Error ? error.message : "Couldn’t change that.");
    }
  }

  async function unlink(source: YourProject["project"]["sources"][number]) {
    const result = await unlinkSource(
      await ownerToken(),
      project.id,
      source,
    ).catch(() => ({ ok: false as const, error: "Couldn’t unlink it." }));
    if (!result.ok) {
      failed(result.error);
      return;
    }
    reload();
    say({
      look: "toast",
      tone: "done",
      text: `${source.label} unlinked`,
      undo: () =>
        void ownerToken()
          .then((again) => relinkSource(again, project.id, result.value))
          .then((back) => {
            if (!back.ok) {
              failed(back.error);
              return;
            }
            reload();
          }),
    });
  }

  const sharing = useSharing();

  /**
   * A description that only repeated the name wasn't on its link; under a new
   * name it is, so with the link on, say what just started showing.
   */
  function sayIfItsLinkShowsMore(name: string) {
    const words = ledeOf({ ...project, name });
    const on = sharing.all?.find((each) => each.projectId === project.id)?.link;
    if (!on || !words || ledeOf(project)) {
      return;
    }
    say({
      look: "toast",
      text: "Its link shows its description now",
      detail: words,
      action: {
        label: "Take it off",
        onClick: () =>
          void ownerToken()
            .then((token) =>
              setProjectWords(token, project.id, "", project.description),
            )
            .then((done) => (done.ok ? reload() : failed(done.error)))
            .catch(() => failed("Couldn’t take it off.")),
      },
      irreversible: true,
    });
  }

  async function rename(
    name: string,
    seen: string,
  ): Promise<{ readonly saved: boolean; readonly now?: string }> {
    const result = await renameProject(
      await ownerToken(),
      project.id,
      name,
      seen,
    ).catch(() => ({
      ok: false as const,
      error: "Couldn’t rename it.",
      conflict: undefined,
    }));
    if (!result.ok) {
      if (result.conflict?.now) {
        reload();
        return { saved: false, now: result.conflict.now };
      }
      failed(result.error);
      return { saved: false };
    }
    setProject((current) => ({ ...current, name: result.value.name }));
    setItem((current) =>
      current
        ? {
            ...current,
            value: {
              ...current.value,
              project: { ...current.value.project, name: result.value.name },
            },
          }
        : current,
    );
    sayIfItsLinkShowsMore(result.value.name);
    document.title = document.title.replace(project.name, result.value.name);
    return { saved: true };
  }

  function remove() {
    deleteWithUndo(project, { onUndo: () => router.push(project.path) });
    router.push(PROJECTS_PATH);
  }

  // The link is how people join and how anyone else reads it: one pane.
  const people = (
    <>
      <ProjectPeople
        projectId={project.id}
        name={project.name}
        onLeft={() => {
          void readItem().catch(() => undefined);
          router.push(PROJECTS_PATH);
        }}
        onTakenOff={() => {
          void sharing.again();
          reload();
        }}
      />
      <SharePanel projectId={project.id} name={project.name} />
    </>
  );

  const { programs, read: readFunding } = useFundingOpen(project.id);
  const readings = useProjectReadings(project.id);
  const handoffs = useHandoffs(uid, project.id);
  // Someone following a plan needs it first, not "where does it live?".
  const planned = Boolean(useScout(project.id).view?.plan);

  // An idea has nothing to measure yet, so what's open to it and the facts
  // that decide it are on the page; once it is built they move to settings.
  const idea = mine && (stepping || project.stage === "idea");
  const facts = <CompanyFacts projectId={project.id} onSaved={readFunding} />;
  const funding = idea ? (
    <div className={room["money"]}>
      <FundingOpen programs={programs} tiles />
      <Collapsible.Root id="company-facts">
        <Collapsible.Trigger
          render={
            <Button variant="secondary" size="sm">
              See which fit you
            </Button>
          }
        />
        <Collapsible.Panel className={room["facts"]}>{facts}</Collapsible.Panel>
      </Collapsible.Root>
    </div>
  ) : (
    <>
      <FundingOpen programs={programs} />
      <section className={styles["pane"]} id="company-facts">
        <h3 className={styles["paneHead"]}>Company facts</h3>
        {facts}
      </section>
    </>
  );
  const own = (
    <>
      {idea ? null : funding}
      {page.canDelete ? (
        <section className={styles["pane"]}>
          <Button variant="ghost" size="xs" onClick={remove}>
            Delete this project
          </Button>
        </section>
      ) : null}
    </>
  );
  // Until the canvas's read of this project arrives, its own panes stand alone.
  const panes = frame ? (
    <ProjectInspector
      item={item?.value ?? null}
      frame={frame}
      mcpUrl={publicPageUrl("/api/agent/mcp")}
      attaching={attaching}
      onAdded={() => {
        setAttaching(false);
        reload();
        readings.again();
      }}
      people={people}
      extra={own}
      titled={false}
      onUnlink={(source) => void unlink(source)}
    />
  ) : (
    <>
      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>People</h3>
        {people}
      </section>
      {own}
    </>
  );

  const openSettings = (attach: boolean) => {
    setAttaching(attach);
    setSettings(true);
  };

  const stage = project.stage;
  const r = readings.read.status === "ready" ? readings.read.value : null;
  const measured = Boolean(r && r.connected.length);
  const stamp =
    r && measured ? { from: markWordsOf(r), checkedAt: r.checkedAt } : null;
  const views = r ? measureViews(r) : [];
  const view = (key: string) => views.find((each) => each.key === key);
  // Nothing it is connected to counts work (a site only says it is up):
  // Health stands alone and the rows of dashes go; What holds its health
  // back already asks for the source once.
  const counts = views.some((each) => each.key !== "health" && !each.empty);
  const leadKeys = counts
    ? LEAD_KEYS
    : LEAD_KEYS.filter((key) => key === "health");
  const healthView = view("health");
  // Nothing counts its work: what is known is whether it is up.
  const health = healthView ? (
    <MeasureFigure view={healthView} height={40} title={project.name} />
  ) : null;
  const records = recordRows(project.lines);
  const again = () => {
    reload();
    readings.again();
  };

  const settingsSheet =
    settings && mine ? (
      <div data-instrument="">
        <Sheet
          title="Project settings"
          onClose={() => {
            setSettings(false);
            setAttaching(false);
          }}
        >
          <div className={room["settings"]}>
            <section className={styles["pane"]}>
              <h3 className={styles["paneHead"]}>Name</h3>
              <EditableName name={project.name} onRename={rename} />
            </section>
            {panes}
          </div>
        </Sheet>
      </div>
    ) : null;
  const gear = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Project settings"
      aria-expanded={settings}
      onClick={() => openSettings(false)}
    >
      <Settings size={16} aria-hidden="true" />
    </Button>
  );

  // Share sits beside the gear; the chip by the name opens the same panel.
  const canAdd = mine || page.role === "contributor";
  const ahead = (
    <ProjectAhead
      projectId={project.id}
      name={project.name}
      canAdd={canAdd}
      yours={handoffs.yours}
      people={handoffs.value?.people ?? {}}
      programs={Array.isArray(programs) ? programs : []}
      fitWord={fitWord}
      hideEmpty={idea}
    />
  );
  const photos = (
    <ProjectPhotos projectId={project.id} canAdd={canAdd} owner={mine} />
  );
  const tools = mine ? (
    <>
      {gear}
      <ShareButton projectId={project.id} name={project.name} />
    </>
  ) : null;
  // Whose it is and its team, when it isn't yours.
  const whose = mine
    ? null
    : whoseWords({
        role: page.role ?? "viewer",
        ownerName: page.builder.name,
        team: item?.value.team ?? null,
      });

  const scoutPart = (
    <ProjectScout
      projectId={project.id}
      name={project.name}
      className={room["stepAhead"]}
    />
  );
  // An idea is the same card /projects shows right after it starts: its
  // Stage and one question, where it lives. Measures, facts and sources
  // arrive with its first source.
  const cover = (stamped: SourceStampProps | null) => (
    <div className={room["cover"]}>
      <PageCover
        crumbs={[{ label: "Projects", href: PROJECTS_PATH }]}
        title={project.name}
        beside={
          mine ? (
            <SharingChip projectId={project.id} name={project.name} />
          ) : (
            <span className={room["whose"]}>{whose}</span>
          )
        }
        stamp={stamped}
        actions={
          <>
            {tools}
            {canAdd ? <AddFromBuffalo projectId={project.id} /> : null}
          </>
        }
      >
        <section aria-label="Stage" className={room["road"]}>
          <ProjectLadder
            stage={stage}
            r={r ?? undefined}
            next={
              mine && !stepping ? (
                <NextRung stage={stage} onAttach={() => openSettings(true)} />
              ) : null
            }
          />
        </section>
      </PageCover>
    </div>
  );
  if (stepping) {
    return (
      <div className={room["page"]}>
        {cover(null)}
        <PageSheet>
          {planned ? scoutPart : null}
          <div className={room["first"]}>
            {item ? (
              <FirstStep
                item={item.value}
                named
                onAdded={again}
                onDone={() => setStepping(false)}
              />
            ) : (
              <Skeleton variant="block" className={room["firstLoading"]} />
            )}
            {funding}
          </div>
          <div className={room["stepAhead"]}>{ahead}</div>
          {planned ? null : scoutPart}
          <ProjectOrders projectId={project.id} className={room["stepAhead"]} />
          <div className={room["stepAhead"]}>{photos}</div>
          {settingsSheet}
        </PageSheet>
      </div>
    );
  }

  const past =
    readings.read.status === "loading" ? (
      <Past>
        <Skeleton variant="block" className={room["pastLoading"]} />
      </Past>
    ) : readings.read.status === "failed" ? (
      <Past>
        <p className={room["note"]} role="status">
          The measures didn’t load.{" "}
          <Button variant="link" size="xs" onClick={readings.again}>
            Try again
          </Button>
        </p>
      </Past>
    ) : r && measured ? (
      <Past
        aside={
          <Button variant="ghost" size="xs" onClick={() => setMeasures(true)}>
            All measures
          </Button>
        }
      >
        {counts ? <PastWeeks r={r} /> : health}
      </Past>
    ) : null;

  return (
    <div className={room["page"]}>
      {cover(stamp)}
      <PageSheet>
        <CrosshairProvider>
          <div className={room["stack"]}>
            <div className={room["line"]} data-past={past ? "" : undefined}>
              {past}
              {ahead}
            </div>
            {idea ? funding : null}
            <ProjectHandoffs
              projectId={project.id}
              canHand={canAdd}
              held={handoffs}
            />
            <ProjectScout projectId={project.id} name={project.name} />
            <ProjectOrders projectId={project.id} />
            {photos}
            <section className={room["part"]} aria-labelledby="facts-head">
              <SectionHead
                id="facts-head"
                title="Facts"
                aside={
                  project.lines.length > records.length ||
                  project.lines.some((line) => line.publishable) ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      aria-expanded={allLines}
                      onClick={() => setAllLines(!allLines)}
                    >
                      {allLines
                        ? "Latest five"
                        : `All ${project.lines.length.toLocaleString("en-US")}`}
                    </Button>
                  ) : null
                }
              />
              {project.lines.length === 0 ? (
                <p className={room["none"]}>
                  <span aria-hidden="true">–</span>
                  <span className="sr-only">Nothing yet</span>
                </p>
              ) : allLines ? (
                <AllLines
                  lines={project.lines}
                  onShow={mine ? (line, to) => void show(line, to) : null}
                />
              ) : (
                <RecordRows label="Latest facts" rows={records} />
              )}
            </section>
            {mine ? (
              <WaitingSources
                projectId={project.id}
                sources={project.sources}
                onChecked={again}
                onRemove={(source) => void unlink(source)}
              />
            ) : null}
          </div>
        </CrosshairProvider>
        {measures && r ? (
          <div data-instrument="">
            <Sheet
              title="All measures"
              width="wide"
              onClose={() => setMeasures(false)}
            >
              <CrosshairProvider>
                <div className={cn(sheet["body"], room["measures"])}>
                  <FigureGrid label="Measures" columns={2}>
                    {(counts ? [...leadKeys, ...REST_KEYS] : leadKeys).map(
                      (key) => {
                        const each = view(key);
                        return each ? (
                          <MeasureFigure
                            key={key}
                            view={each}
                            height={40}
                            title={project.name}
                          />
                        ) : null;
                      },
                    )}
                  </FigureGrid>
                  <section>
                    <HealthOpen
                      health={r.health}
                      fixes={
                        mine
                          ? {
                              projectId: project.id,
                              onAdded: again,
                              onConnect: () => {
                                setMeasures(false);
                                openSettings(true);
                              },
                            }
                          : null
                      }
                    />
                  </section>
                  <section aria-label="Twelve weeks">
                    <ProjectTimeline r={r} height={20} title={project.name} />
                  </section>
                  <section
                    className={room["part"]}
                    aria-labelledby="sources-head"
                  >
                    <SectionHead id="sources-head" title="Sources" />
                    <ul className={room["sources"]}>
                      {project.sources
                        .filter((source) => !source.confirm)
                        .map((source) => {
                          const mark = sourceMark(source);
                          return (
                            <li key={`${source.kind}-${source.label}`}>
                              <BrandMark name={mark.name} label={mark.label} />
                              {source.url ? (
                                <a
                                  href={source.url}
                                  rel="nofollow noopener noreferrer"
                                  target="_blank"
                                >
                                  {source.label}
                                </a>
                              ) : (
                                <span>{source.label}</span>
                              )}
                            </li>
                          );
                        })}
                    </ul>
                  </section>
                </div>
              </CrosshairProvider>
            </Sheet>
          </div>
        ) : null}
        {settingsSheet}
      </PageSheet>
    </div>
  );
}

function Past({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={room["past"]} aria-labelledby="past-head">
      <SectionHead id="past-head" title="Last 12 weeks" aside={aside} />
      {children}
    </section>
  );
}

/** Days worked a week, with the days something went live in blue in front. */
function PastWeeks({ r }: { r: ProjectReadings }) {
  const worked = r.measures.weekDays;
  const live = r.measures.happened.map((week) => week.live);
  const sum = (days: readonly number[]) => days.reduce((a, b) => a + b, 0);
  const said = [
    `${times(sum(worked), "day")} worked`,
    `live on ${times(sum(live), "day")}`,
  ];
  return (
    <div>
      <WeekBars
        label={`${said.join(", ")}, by week.`}
        values={live}
        behind={worked}
        height={104}
        tip={(week) => ({
          when: weekWord(r.from, week),
          value: `${times(worked[week] ?? 0, "day")} worked${live[week] ? `, live on ${times(live[week] ?? 0, "day")}` : ""}`,
        })}
      />
      <p className={room["key"]}>
        <span>{said[0]}</span>
        {sum(live) ? <span data-live="">{said[1]}</span> : null}
      </p>
    </div>
  );
}

function markWordsOf(r: ProjectReadings): string {
  const words = readMarks(r).map((mark) => mark.label);
  return words.length > 1
    ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
    : (words[0] ?? "your sources");
}

/**
 * In the ladder's next rung, the only place the page asks for a source: the one that
 * fills the next rung. Any address is added here; people using it and
 * payments connect on Sources.
 */
function NextRung({
  stage,
  onAttach,
}: {
  stage: StageName;
  onAttach: () => void;
}) {
  const word =
    stage === "idea"
      ? "Add its address"
      : stage === "building"
        ? "Add its site"
        : stage === "live"
          ? "Count people using it"
          : stage === "used"
            ? "Connect payments"
            : null;
  if (word === null) {
    return null;
  }
  const inner = (
    <>
      <Icon name="plus" size={12} />
      <span className={room["nextWord"]}>{word}</span>
    </>
  );
  return stage === "idea" || stage === "building" ? (
    <Button
      variant="ghost"
      size="xs"
      className={room["next"]}
      onClick={onAttach}
    >
      {inner}
    </Button>
  ) : (
    <ButtonLink
      href={SOURCES_TAB}
      render={<Link href={SOURCES_TAB} />}
      variant="ghost"
      size="xs"
      className={room["next"]}
    >
      {inner}
    </ButtonLink>
  );
}

const LIVE_KINDS = new Set(["deploy", "release"]);

/** The newest fact of each of the last five days it moved. */
function recordRows(lines: readonly PublicLine[]): readonly RecordRowItem[] {
  const rows: RecordRowItem[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const key = formatBuffaloDate(line.at, { month: "short", year: undefined });
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    rows.push({
      id: line.id,
      at: line.at,
      title: line.title,
      href: line.url,
      live: LIVE_KINDS.has(line.kind),
      mark: line.source
        ? sourceMark(line.source)
        : { name: "source", label: "a source" },
    });
    if (rows.length === 5) {
      break;
    }
  }
  return rows;
}

/**
 * Every line, a day at a time, each with the switch that shows it to people
 * you share the project with. Opened from the record's "All".
 */
function AllLines({
  lines,
  onShow,
}: {
  lines: readonly PublicLine[];
  /** The owner's switch for each line; null for anyone else on it. */
  onShow: ((line: PublicLine, published: boolean) => void) | null;
}) {
  return (
    <div className={styles["days"]}>
      {daysOf(lines).map((day) => (
        <section key={day.key} className={styles["dayBlock"]}>
          <p className={styles["dayHead"]}>
            <b>{day.label}</b>
            <span>{day.counts}</span>
          </p>
          <ol className={styles["lines"]}>
            {day.rows.map(({ line, times }) => (
              <li key={line.id} data-sourced={line.sourced ? "" : undefined}>
                <span className={styles["figure"]}>{line.kind}</span>
                <span>
                  {line.url ? (
                    <a
                      href={line.url}
                      rel="nofollow noopener noreferrer"
                      target="_blank"
                    >
                      {line.title}
                    </a>
                  ) : (
                    line.title
                  )}
                  {times > 1 ? (
                    <em className={styles["times"]}> ×{times}</em>
                  ) : null}
                  <small>
                    {sourceWord(line.source)} · {checkedAgo(line.checkedAt)}
                  </small>
                </span>
                {onShow && line.publishable && times === 1 ? (
                  <Switch
                    checked={line.published}
                    label={`Show “${line.title}” to people you share it with`}
                    onChange={(next) => onShow(line, next)}
                  />
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

const PROGRAMS = 5;
const TILES = 6;

/**
 * What a program's stated rules say of this project, never "eligible"; null
 * while the project has no company fact to go on.
 */
const fitWord = (program: ProgramOpenToIt) =>
  program.submitted
    ? "Applied"
    : program.fit && FUNDING_FIT_LABELS[program.fit];

/**
 * The programs open on Funding today that this project's company facts
 * don't rule out: the same read its agents get. Held by the room, so it
 * survives the panes moving into the inspector, and read again whenever a
 * company fact is kept.
 */
function useFundingOpen(projectId: string) {
  const [programs, setPrograms] = useState<
    readonly ProgramOpenToIt[] | "unread" | null
  >(null);
  const [asked, setAsked] = useState(0);
  const read = useCallback(() => setAsked((count) => count + 1), []);
  useEffect(() => {
    let live = true;
    void ownerToken()
      .then((token) => fundingOpenTo(token, projectId))
      .catch(() => ({ ok: false as const }))
      .then((result) => {
        if (live) {
          setPrograms(result.ok ? result.value : "unread");
        }
      });
    return () => {
      live = false;
    };
  }, [projectId, asked]);
  return { programs, read };
}

/** Read only; each program opens on /funding. */
function FundingOpen({
  programs,
  tiles = false,
}: {
  programs: readonly ProgramOpenToIt[] | "unread" | null;
  /** On an idea's own page, where the money is most of what there is. */
  tiles?: boolean;
}) {
  return (
    <section
      className={tiles ? room["open"] : styles["pane"]}
      aria-busy={programs === null}
    >
      {tiles ? (
        <SectionHead title="Money open now" />
      ) : (
        <h3 className={styles["paneHead"]}>Funding</h3>
      )}
      {programs === null ? (
        <p className={styles["quiet"]}>Reading what’s open today…</p>
      ) : programs === "unread" ? (
        <p className={styles["quiet"]}>
          Couldn’t read what’s open right now. Everything open is on Funding.
        </p>
      ) : programs.length === 0 ? (
        <p className={styles["quiet"]}>
          Nothing open today fits its company facts.
        </p>
      ) : (
        <>
          {!tiles && programs.every((program) => program.fit === null) ? (
            <p className={styles["quiet"]}>
              Fill in the company facts to see which fit.
            </p>
          ) : null}
          <ul
            className={
              tiles ? room["tiles"] : cn(styles["list"], styles["programs"])
            }
          >
            {programs.slice(0, tiles ? TILES : PROGRAMS).map((program) => (
              <li key={program.id}>
                <span>
                  <Link href={program.path} className={styles["noteName"]}>
                    {program.name}
                  </Link>
                  <small>{program.organizer}</small>
                  {program.checkFirst?.length ? (
                    <small className={styles["checkFirst"]}>
                      {program.checkFirst.join(" ")}
                    </small>
                  ) : null}
                </span>
                {fitWord(program) ? (
                  <span className={styles["figure"]}>{fitWord(program)}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href="/funding" className={styles["more"]}>
        {programs !== null &&
        programs !== "unread" &&
        programs.length > PROGRAMS
          ? `All ${programs.length} on Funding`
          : "Everything open on Funding"}
      </Link>
    </section>
  );
}

const PLURAL: Partial<Record<PublicLine["kind"], string>> = {
  commit: "commits",
  deploy: "deploys",
  release: "releases",
  reading: "readings",
  measure: "measures",
  check: "checks",
  order: "orders",
};

/**
 * What happened, a day at a time: each day says what kind of work it was in
 * counts, and the same line repeated that day (six deploys) shows once with
 * how many times.
 */
function daysOf(lines: readonly PublicLine[]) {
  const days: {
    key: string;
    label: string;
    counts: string;
    rows: { line: PublicLine; times: number }[];
  }[] = [];
  for (const line of lines) {
    const key = formatBuffaloDate(line.at, { month: "short", year: undefined });
    let day = days.at(-1);
    if (day?.key !== key) {
      day = {
        key,
        label: formatBuffaloDate(line.at, {
          weekday: "short",
          month: "short",
          year: undefined,
        }),
        counts: "",
        rows: [],
      };
      days.push(day);
    }
    const same = day.rows.find((row) => row.line.title === line.title);
    if (same) {
      same.times += 1;
    } else {
      day.rows.push({ line, times: 1 });
    }
  }
  for (const day of days) {
    const tally = new Map<string, number>();
    for (const { line, times } of day.rows) {
      const word = PLURAL[line.kind] ?? "notes";
      tally.set(word, (tally.get(word) ?? 0) + times);
    }
    day.counts = [...tally]
      .map(([word, n]) => `${n} ${n === 1 ? word.replace(/s$/u, "") : word}`)
      .join(" · ");
  }
  return days;
}
