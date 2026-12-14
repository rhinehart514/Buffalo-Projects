"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { FrameBody, projectFrame } from "./frame";
import { markLeaving } from "./leaving";
import { MeasuresOpen, useProjectReadings } from "./measures/MeasuresOpen";
import { ProjectInspector } from "./panes";
import styles from "./projects.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { initials } from "@/components/ui/initials";
import { Switch } from "@/components/ui/Switch";
import { canvasFonts } from "@/fonts/funnel";
import { FUNDING_FIT_LABELS } from "@/funding/fit";
import { publicPageUrl } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import { CompanyFacts } from "@/profile/public/record/CompanyFacts";
import {
  fundingOpenTo,
  readYourProjects,
  relinkSource,
  renameProject,
  unlinkSource,
  type ProgramOpenToIt,
  type YourProject,
} from "@/profile/public/record/ownerActions";
import {
  deleteProjectLater,
  ownerToken,
  publishLines,
} from "@/profile/public/record/ownerClient";
import { ProjectPeople } from "@/profile/public/record/People";
import { ShareLink } from "@/profile/public/record/Share";
import { sourceWord } from "@/profile/public/record/words";
import type { ProjectPage, PublicLine } from "@/projectRecord/publicRead";
import { formatBuffaloDate } from "@/time/buffaloDate";

export interface OwnerControls {
  /** Read the owner's project again after a change the server made. */
  readonly reload: () => Promise<void>;
}

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/**
 * Inside one of your projects: the canvas's frame, opened. The same frame
 * heads it, what happened runs beneath it, and the inspector keeps the same
 * panes it has on the canvas, with this page's own People, facts, sharing
 * and delete. Visitors never see this; they get ProjectView.
 */
export function ProjectRoom({
  page,
  owner,
}: {
  page: ProjectPage;
  owner: OwnerControls;
}) {
  const router = useRouter();
  const [project, setProject] = useState(page.project);
  useEffect(() => setProject(page.project), [page.project]);
  const [item, setItem] = useState<{
    readonly value: YourProject;
    readonly index: number;
  } | null>(null);
  const [attaching, setAttaching] = useState(false);

  const readItem = useCallback(async () => {
    const result = await readYourProjects(await ownerToken());
    if (!result.ok || !result.value) {
      return;
    }
    const index = result.value.projects.findIndex(
      (each) => each.project.id === page.project.id,
    );
    const value = result.value.projects[index];
    setItem(value ? { value, index } : null);
  }, [page.project.id]);

  useEffect(() => {
    void readItem().catch(() => undefined);
  }, [readItem]);

  const reload = useCallback(() => {
    void Promise.all([owner.reload(), readItem()]).catch(() => undefined);
  }, [owner, readItem]);

  const goTo = (id: string) =>
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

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
    const later = deleteProjectLater(project.id);
    markLeaving(project.id, true);
    say({
      look: "toast",
      tone: "done",
      text: `${project.name} deleted`,
      detail: "Its sources can be added again.",
      undo: () => {
        later.undo();
        markLeaving(project.id, false);
        router.push(project.path);
      },
    });
    // Once deleted it stays marked: it's gone, and the canvas's next read agrees.
    later.done.catch(() => {
      markLeaving(project.id, false);
      failed(`Couldn’t delete ${project.name}.`);
    });
    router.push("/projects");
  }

  // The link is how people join and how anyone else reads it: one pane.
  const people = (
    <>
      <ProjectPeople projectId={project.id} />
      <ShareLink projectId={project.id} name={project.name} />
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

  return (
    <main className={cn(canvasFonts, styles["page"], styles["room"])}>
      {frame ? <h1 className={styles["hidden"]}>{project.name}</h1> : null}
      <div className={styles["roomMain"]}>
        <nav className={styles["roomTrail"]} aria-label="Breadcrumb">
          <Link href="/projects" className={styles["chip"]}>
            <b>{project.name}</b>
            <span>
              {item
                ? `${item.value.people.length} ${item.value.people.length === 1 ? "person" : "people"} · ${item.value.agents.length} ${item.value.agents.length === 1 ? "agent" : "agents"}`
                : "Your projects"}
            </span>
          </Link>
          {item ? (
            <span className={styles["faces"]} aria-hidden="true">
              {item.value.people.slice(0, 5).map((person) => (
                <Face
                  key={person.uid}
                  size={24}
                  person={{
                    name: person.name,
                    initials: initials(person.name),
                    photo: person.photo,
                  }}
                />
              ))}
            </span>
          ) : null}
          <Button size="sm" onClick={() => goTo("people")}>
            Invite
          </Button>
        </nav>
        <div className={styles["roomFrame"]}>
          {frame ? (
            <FrameBody
              frame={frame}
              onPaste={() => {
                setAttaching(true);
                goTo("sources");
              }}
              onRename={rename}
            />
          ) : (
            <h1 className={styles["name"]}>{project.name}</h1>
          )}
        </div>
        <div className={styles["roomMeasures"]}>
          <MeasuresOpen
            read={readings.read}
            again={readings.again}
            onConnect={() => {
              setAttaching(true);
              goTo("sources");
            }}
          />
        </div>
        <section className={styles["timeline"]} aria-label="What happened">
          <p className={styles["noteLabel"]}>
            What happened · {project.lines.length}
          </p>
          {project.lines.length === 0 ? (
            <p className={styles["quiet"]}>
              Nothing read yet. Add its repository or site and its history lands
              here, each line with where it came from.
            </p>
          ) : (
            <>
              {project.lines.some((line) => line.publishable) ? (
                <p className={styles["quiet"]}>
                  Switch a line on and people you send the link to see it.
                  Everything else stays yours.
                </p>
              ) : null}
              <div className={styles["days"]}>
                {daysOf(project.lines).map((day) => (
                  <section key={day.key} className={styles["dayBlock"]}>
                    <p className={styles["dayHead"]}>
                      <b>{day.label}</b>
                      <span>{day.counts}</span>
                    </p>
                    <ol className={styles["lines"]}>
                      {day.rows.map(({ line, times }) => (
                        <li
                          key={line.id}
                          data-sourced={line.sourced ? "" : undefined}
                        >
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
                              {sourceWord(line.source)} ·{" "}
                              {checkedAgo(line.checkedAt)}
                            </small>
                          </span>
                          {line.publishable && times === 1 ? (
                            <Switch
                              checked={line.published}
                              label={`Show “${line.title}” to people you share it with`}
                              onChange={(next) => void show(line, next)}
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
            </>
          )}
        </section>
      </div>
      <aside className={styles["inspector"]} aria-label="This project">
        {panes}
      </aside>
    </main>
  );
}

const PROGRAMS = 5;

/**
 * The programs open on /funding today that this project's company facts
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
      <h3 className={styles["paneHead"]}>Funding open to it</h3>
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
                {program.submitted
                  ? "Applied"
                  : FUNDING_FIT_LABELS[program.fit]}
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
