"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { FrameBody, projectFrame } from "./frame";
import { markLeaving } from "./leaving";
import { ProjectInspector } from "./panes";
import styles from "./projects.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { canvasFonts } from "@/fonts/funnel";
import { publicPageUrl } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { checkedAgo } from "@/profile/public/components/checkedAgo";
import { CompanyFacts } from "@/profile/public/record/CompanyFacts";
import {
  readYourProjects,
  relinkSource,
  unlinkSource,
  type YourProject,
} from "@/profile/public/record/ownerActions";
import {
  deleteProjectLater,
  ownerToken,
  publishLines,
} from "@/profile/public/record/ownerClient";
import { ProjectPeople } from "@/profile/public/record/People";
import { ShareLink } from "@/profile/public/record/Share";
import { factLabel, sourceWord } from "@/profile/public/record/words";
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

  const frame = useMemo(
    () =>
      item ? { ...projectFrame(item.value, item.index), href: null } : null,
    [item],
  );

  /** Show or hide a row: one line, or every line a repeated row folds. */
  async function show(ids: readonly string[], published: boolean) {
    const swap = (to: boolean) =>
      setProject((current) => ({
        ...current,
        lines: current.lines.map((each) =>
          ids.includes(each.id) ? { ...each, published: to } : each,
        ),
      }));
    swap(published);
    try {
      await publishLines(project.id, [...ids], published);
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

  const share = (
    <section className={styles["pane"]}>
      <h3 className={styles["paneHead"]}>Share</h3>
      <ShareLink projectId={project.id} name={project.name} />
    </section>
  );

  const own = (
    <>
      {project.facts.length > 0 ? (
        <section className={styles["pane"]}>
          <h3 className={styles["paneHead"]}>Read from its sources</h3>
          <ul className={styles["list"]}>
            {project.facts.map((fact) => (
              <li key={fact.id} data-tone="">
                <span>
                  {fact.value}
                  {fact.unit ? ` ${fact.unit}` : ""}
                  <small>
                    {factLabel(fact.name)} · {sourceWord(fact.source)} ·{" "}
                    {checkedAgo(fact.checkedAt)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className={styles["pane"]}>
        <h3 className={styles["paneHead"]}>Company facts</h3>
        <CompanyFacts projectId={project.id} />
      </section>
      {share}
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
      }}
      people={<ProjectPeople projectId={project.id} />}
      extra={own}
      titled={false}
      onUnlink={(source) => void unlink(source)}
    />
  ) : (
    own
  );

  return (
    <main className={cn(canvasFonts, styles["page"], styles["room"])}>
      {frame ? <h1 className={styles["hidden"]}>{project.name}</h1> : null}
      <div className={styles["roomMain"]}>
        <nav className={styles["roomTrail"]} aria-label="Breadcrumb">
          <Link href="/projects" className={styles["chip"]}>
            <b>Your projects</b>
            <span>only you see them</span>
          </Link>
        </nav>
        <div className={styles["roomFrame"]}>
          {frame ? (
            <FrameBody frame={frame} onPaste={() => setAttaching(true)} />
          ) : (
            <h1 className={styles["name"]}>{project.name}</h1>
          )}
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
            <div className={styles["days"]}>
              {daysOf(project.lines).map((day) => (
                <section key={day.key} className={styles["dayBlock"]}>
                  <p className={styles["dayHead"]}>
                    <b>{day.label}</b>
                    <span>{day.counts}</span>
                  </p>
                  <ol className={styles["lines"]}>
                    {day.rows.map(({ line, times, publishable }) => (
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
                        {publishable.length > 0 ? (
                          <Switch
                            checked={publishable.every(
                              (each) => each.published,
                            )}
                            label={
                              times > 1
                                ? `Show all ${times} “${line.title}” to people you share it with`
                                : `Show “${line.title}” to people you share it with`
                            }
                            onChange={(next) =>
                              void show(
                                publishable.map((each) => each.id),
                                next,
                              )
                            }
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
          )}
        </section>
      </div>
      <aside className={styles["inspector"]} aria-label="This project">
        {panes}
      </aside>
    </main>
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
    rows: { line: PublicLine; times: number; publishable: PublicLine[] }[];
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
      if (line.publishable) {
        same.publishable.push(line);
      }
    } else {
      day.rows.push({
        line,
        times: 1,
        publishable: line.publishable ? [line] : [],
      });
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
