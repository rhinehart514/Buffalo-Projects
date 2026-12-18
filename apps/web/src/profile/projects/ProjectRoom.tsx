"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { FirstStep } from "./FirstStep";
import { EditableName, projectFrame, whoseWords } from "./frame";
import { deleteWithUndo } from "./leaving";
import { CrosshairProvider, measureViews } from "./measures/charts";
import { HealthOpen } from "./measures/HealthOpen";
import {
  LEAD_KEYS,
  MeasureFigure,
  ProjectLadder,
  ProjectTimeline,
  REST_KEYS,
  SOURCES_HREF,
  useProjectReadings,
} from "./measures/MeasuresOpen";
import { ProjectInspector } from "./panes";
import { ProjectHandoffs } from "./ProjectHandoffs";
import room from "./ProjectRoom.module.css";
import styles from "./projects.module.css";
import { WaitingSources } from "./WaitingSource";

import { Link } from "@/components/common/Link";
import {
  BrandMark,
  Figure,
  FigureGrid,
  LeadRow,
  PageBar,
  RecordRows,
  type RecordRowItem,
  type StageName,
} from "@/components/patterns/Instrument";
import { say } from "@/components/patterns/Say/say";
import { Sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import type { FundingFitState } from "@/funding/fit";
import { Settings } from "@/icons";
import { publicPageUrl } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { kindMark, kindMarks } from "@/profile/marks";
import {
  fetchYourProjects,
  PROJECTS,
  useYourProjects,
} from "@/profile/ownerData";
import { readOwner } from "@/profile/ownerReads";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import { CompanyFacts } from "@/profile/public/record/CompanyFacts";
import {
  fundingOpenTo,
  relinkSource,
  renameProject,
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
} from "@/profile/public/record/Share";
import { sourceWord } from "@/profile/public/record/words";
import type { ProjectPage, PublicLine } from "@/projectRecord/publicRead";
import { useAuthStore } from "@/stores/authStore";
import { formatBuffaloDate } from "@/time/buffaloDate";

export interface OwnerControls {
  /** Read the owner's project again after a change the server made. */
  readonly reload: () => Promise<void>;
}

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * One of your projects (12/14, the Instrument frame): the bar with the one
 * move that fills its next Stage rung, four figures, the Stage ladder dated
 * from evidence (rungs not reached name the source that fills them), twelve
 * weeks a lane per kind of evidence, the rest of its measures, then five
 * rows of its record and its sources. Peek draws the same pieces smaller.
 * Settings (name, sources, people, sharing, facts, delete) open in a sheet.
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
    () => mine && !page.project.sources.some((source) => !source.confirm),
  );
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

  async function rename(name: string): Promise<boolean> {
    const result = await renameProject(
      await ownerToken(),
      project.id,
      name,
    ).catch(() => ({ ok: false as const, error: "Couldn’t rename it." }));
    if (!result.ok) {
      failed(result.error);
      return false;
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
    document.title = document.title.replace(project.name, result.value.name);
    return true;
  }

  function remove() {
    deleteWithUndo(project, { onUndo: () => router.push(project.path) });
    router.push("/projects");
  }

  // The link is how people join and how anyone else reads it: one pane.
  const people = (
    <>
      <ProjectPeople projectId={project.id} />
      <SharePanel projectId={project.id} name={project.name} />
    </>
  );

  const { programs, read: readFunding } = useFundingOpen(project.id);
  const readings = useProjectReadings(project.id);

  const own = (
    <>
      <FundingOpen programs={programs} />
      <section className={styles["pane"]} id="company-facts">
        <h3 className={styles["paneHead"]}>Company facts</h3>
        <CompanyFacts projectId={project.id} onSaved={readFunding} />
      </section>
      <section className={styles["pane"]}>
        <Button variant="ghost" size="xs" onClick={remove}>
          Delete this project
        </Button>
      </section>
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

  const stage = project.stage as StageName;
  const r = readings.read.status === "ready" ? readings.read.value : null;
  const measured = Boolean(r && r.connected.length);
  const stamp =
    r && measured
      ? { from: markWordsOf(r.connected), checkedAt: r.checkedAt }
      : null;
  const views = r ? measureViews(r) : [];
  const view = (key: string) => views.find((each) => each.key === key);
  // Nothing it is connected to counts work (a site only says it is up):
  // Health stands alone and the rows of dashes go; What holds its health
  // back already asks for the source once.
  const counts = views.some((each) => each.key !== "health" && !each.empty);
  const leadKeys = counts
    ? LEAD_KEYS
    : LEAD_KEYS.filter((key) => key === "health");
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

  // An idea is the same card /projects shows right after it starts: its
  // Stage and one question, where it lives. Measures, facts and sources
  // arrive with its first source.
  if (stepping) {
    return (
      <div className={room["page"]}>
        <PageBar
          crumbs={[{ label: "Projects", href: "/projects" }]}
          title={project.name}
          purpose=""
          tools={tools}
        />
        {item ? (
          <FirstStep
            item={item.value}
            onAdded={again}
            onDone={() => setStepping(false)}
          />
        ) : null}
        {settingsSheet}
      </div>
    );
  }

  return (
    <div className={room["page"]}>
      <PageBar
        crumbs={[{ label: "Projects", href: "/projects" }]}
        title={project.name}
        purpose={
          measured && mine ? "Where it stands, from what it’s connected to" : ""
        }
        stamp={stamp}
        beside={
          mine ? (
            <SharingChip projectId={project.id} name={project.name} />
          ) : (
            // Whose it is stays in the bar on a phone too, where purpose hides.
            <span className={room["whose"]}>{whose}</span>
          )
        }
        tools={tools}
        action={
          mine ? (
            <NextRung stage={stage} onAttach={() => openSettings(true)} />
          ) : null
        }
      />
      <CrosshairProvider>
        <div className={room["stack"]}>
          {readings.read.status === "loading" ? (
            <LeadRow label="This project" busy>
              {LEAD_KEYS.map((key) => (
                <Figure
                  key={key}
                  label={nameOf(key)}
                  empty={<Skeleton variant="block" />}
                />
              ))}
            </LeadRow>
          ) : readings.read.status === "failed" ? (
            <p className={room["note"]} role="status">
              The measures didn’t load.{" "}
              <Button variant="link" size="xs" onClick={readings.again}>
                Try again
              </Button>
            </p>
          ) : r && measured ? (
            <LeadRow label="This project">
              {leadKeys.map((key) => {
                const each = view(key);
                return each ? (
                  <MeasureFigure
                    key={key}
                    view={each}
                    height={40}
                    title={project.name}
                  />
                ) : null;
              })}
            </LeadRow>
          ) : null}
          <section
            className={cn(room["band"], room["ladder"])}
            aria-label="Stage"
          >
            <ProjectLadder stage={stage} r={r ?? undefined} />
          </section>
          <div className={room["body"]}>
            {r && measured ? (
              <>
                <section className={room["band"]}>
                  <HealthOpen
                    health={r.health}
                    fixes={
                      mine
                        ? {
                            projectId: project.id,
                            onAdded: again,
                            onConnect: () => openSettings(true),
                          }
                        : null
                    }
                  />
                </section>
                <section className={room["band"]} aria-label="Twelve weeks">
                  <ProjectTimeline r={r} height={20} title={project.name} />
                </section>
                {counts ? (
                  <FigureGrid label="More measures">
                    {REST_KEYS.map((key) => {
                      const each = view(key);
                      return each ? (
                        <MeasureFigure
                          key={key}
                          view={each}
                          height={40}
                          title={project.name}
                        />
                      ) : null;
                    })}
                  </FigureGrid>
                ) : null}
              </>
            ) : null}
            <ProjectHandoffs
              projectId={project.id}
              canHand={mine || page.role === "contributor"}
            />
            <div className={room["split"]}>
              <section className={room["part"]} aria-labelledby="facts-head">
                <h2 id="facts-head" className={room["partHead"]}>
                  <span>Facts</span>
                  {project.lines.length > records.length ||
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
                  ) : null}
                </h2>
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
              <section className={room["part"]} aria-labelledby="sources-head">
                <h2 id="sources-head" className={room["partHead"]}>
                  <span>Sources</span>
                </h2>
                <ul className={room["sources"]}>
                  {project.sources
                    .filter((source) => !source.confirm)
                    .map((source) => {
                      const mark = kindMark(source.kind);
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
                {mine ? (
                  <WaitingSources
                    projectId={project.id}
                    sources={project.sources}
                    onChecked={again}
                    onRemove={(source) => void unlink(source)}
                  />
                ) : null}
              </section>
            </div>
          </div>
        </div>
      </CrosshairProvider>
      {settingsSheet}
    </div>
  );
}

function nameOf(key: string): string {
  return key === "days"
    ? "Days worked"
    : key === "pace"
      ? "Pace"
      : key === "happened"
        ? "Went live"
        : "Agent help";
}

function markWordsOf(kinds: Parameters<typeof kindMarks>[0]): string {
  const words = kindMarks(kinds).map((mark) => mark.label);
  return words.length > 1
    ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
    : (words[0] ?? "your sources");
}

/**
 * The bar's one blue move, and the only place the page asks for a source:
 * the one that fills the next Stage rung. A repo or a site is added here;
 * people using it and payments connect on Sources. On a phone it is its
 * icon, so the name keeps the bar.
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
      ? "Add its repo"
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
      <Icon name="plus" size={16} />
      <span className={room["actWord"]}>{word}</span>
    </>
  );
  return stage === "idea" || stage === "building" ? (
    <Button size="sm" onClick={onAttach}>
      {inner}
    </Button>
  ) : (
    <ButtonLink
      href={SOURCES_HREF}
      render={<Link href={SOURCES_HREF} />}
      size="sm"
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
        ? kindMark(line.source.kind)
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

/**
 * What a program's stated rules say of this project, never "eligible": the
 * rules it states fit what's known, or one fact would decide it.
 */
const FIT_WORDS: Readonly<Record<FundingFitState, string>> = {
  open: "Stated rules fit",
  unknown: "Needs one answer",
  "not-for-you": "Doesn't meet a stated rule",
};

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
}: {
  programs: readonly ProgramOpenToIt[] | "unread" | null;
}) {
  return (
    <section className={styles["pane"]} aria-busy={programs === null}>
      <h3 className={styles["paneHead"]}>Funding</h3>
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
        <ul className={cn(styles["list"], styles["programs"])}>
          {programs.slice(0, PROGRAMS).map((program) => (
            <li key={program.id}>
              <span>
                <Link href={program.path} className={styles["noteName"]}>
                  {program.name}
                </Link>
                <small>{program.organizer}</small>
              </span>
              <span className={styles["figure"]}>
                {program.submitted ? "Applied" : FIT_WORDS[program.fit]}
              </span>
            </li>
          ))}
        </ul>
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
