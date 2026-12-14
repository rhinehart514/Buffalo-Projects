"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { failed } from "./frame";
import { takeKeepHandoff } from "./keepHandoff";
import { useLeaving } from "./leaving";
import { ProjectsTable, type Readings } from "./measures/ProjectsTable";
import { ImportPanel, WAYS, type Way } from "./panes";
import styles from "./ProjectsHome.module.css";

import { Link } from "@/components/common/Link";
import { PageCrumbs } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
import {
  addRepository,
  keepYourProject,
  readWaitingOnYou,
  readYourProjects,
  readYourReadings,
  type YourProjects,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { WaitingHandoff } from "@/projectRecord/handoffStore";
import { useAuthStore } from "@/stores/authStore";

/*
 * Projects, the signed-in home (12/14): what you are building, what is
 * waiting on you, then one table of every project you are on, each column a
 * chart of our own measures read from its connected sources.
 */

type Yours =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly value: YourProjects | null }
  | { readonly status: "failed"; readonly error: string };

export function ProjectsHome({
  start,
  keep,
  add,
}: {
  /** Back from GitHub sign-in: open the import on its repositories. */
  add: string;
  /** Typed somewhere else (/check, a link): run it as if typed here. */
  start: string;
  /** Typed before signing in with GitHub: kept now only after that handoff. */
  keep: string;
}) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [said, setSaid] = useState(start);
  const [yours, setYours] = useState<Yours>({ status: "loading" });
  const [readings, setReadings] = useState<Readings>({ status: "loading" });
  const [waiting, setWaiting] = useState<readonly WaitingHandoff[]>([]);
  const [keeping, setKeeping] = useState(false);
  const [way, setWay] = useState<Way | null>(
    add === "github" ? "github" : null,
  );
  const ran = useRef(false);
  const field = useRef<HTMLInputElement>(null);

  const readMeasures = useCallback(async (ids: readonly string[]) => {
    if (!ids.length) {
      setReadings({ status: "ready", value: {} });
      return;
    }
    const read = await readYourReadings(await ownerToken(), ids).catch(() => ({
      ok: false as const,
    }));
    setReadings(
      read.ok ? { status: "ready", value: read.value } : { status: "failed" },
    );
  }, []);

  const load = useCallback(async () => {
    const token = await ownerToken();
    let result = await readYourProjects(token);
    // A new account may not have its Builder yet: make it, then read again.
    if ((!result.ok || result.value === null) && (await ensureOwnBuilder())) {
      result = await readYourProjects(await ownerToken());
    }
    setYours(
      result.ok
        ? { status: "ready", value: result.value }
        : { status: "failed", error: result.error },
    );
    // What waits on you is its own read: a miss leaves the strip as it was.
    void readWaitingOnYou(token)
      .then((read) => {
        if (read.ok) {
          setWaiting(read.value.waiting);
        }
      })
      .catch(() => undefined);
    if (result.ok) {
      void readMeasures(
        (result.value?.projects ?? [])
          .filter((item) => item.project.status !== "paused")
          .map((item) => item.project.id),
      );
    }
  }, [readMeasures]);

  const keepIt = useCallback(
    async (text: string) => {
      setKeeping(true);
      try {
        const kept = await keepYourProject(await ownerToken(), text);
        if (!kept.ok) {
          failed(kept.error);
          return;
        }
        setSaid("");
        say({
          look: "toast",
          text: "Kept. Only you see it.",
          irreversible: true,
        });
        await load();
      } catch (error) {
        failed(error instanceof Error ? error.message : "Couldn’t keep it.");
      } finally {
        setKeeping(false);
      }
    },
    [load],
  );

  /** A repository or site address, read right away into a private project. */
  const addAddress = useCallback(
    async (address: string) => {
      const added = await addRepository(
        await ownerToken(),
        address.trim(),
      ).catch(() => ({ ok: false as const, error: "Couldn’t add it." }));
      if (!added.ok) {
        failed(added.error);
        return;
      }
      say({
        look: "toast",
        text: "Added. Only you see it.",
        irreversible: true,
      });
      setWay(null);
      await load();
    },
    [load],
  );

  useEffect(() => {
    if (!initialized || !uid) {
      return;
    }
    void load().catch(() =>
      setYours({ status: "failed", error: "Your projects didn’t load." }),
    );
    if (ran.current) {
      return;
    }
    ran.current = true;
    if (keep) {
      if (takeKeepHandoff(keep)) {
        void keepIt(keep).then(() => router.replace("/projects"));
      } else {
        // A link someone sent: put the words in the field and let them choose.
        setSaid(keep);
        router.replace("/projects");
        field.current?.focus();
        say({
          look: "toast",
          text: "Press Add to keep it as your project.",
          irreversible: true,
        });
      }
    } else if (start.trim().length >= 3) {
      void keepIt(start.trim());
    }
  }, [initialized, uid, keep, start, load, keepIt, router]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const words = said.trim();
    if (words.length >= 3) {
      void keepIt(words);
    }
  };

  const leaving = useLeaving();
  const all = useMemo(
    () =>
      yours.status === "ready" && yours.value
        ? yours.value.projects.filter((item) => !leaving.has(item.project.id))
        : [],
    [yours, leaving],
  );
  // The back burner (status paused) leaves the main table; its record stays.
  const projects = useMemo(
    () => all.filter((item) => item.project.status !== "paused"),
    [all],
  );
  const backBurner = useMemo(
    () => all.filter((item) => item.project.status === "paused"),
    [all],
  );
  const reading = yours.status === "loading";
  const empty = yours.status === "ready" && all.length === 0;

  return (
    <div className={styles["page"]}>
      <PageCrumbs
        crumbs={[]}
        title="Projects"
        figures={
          reading
            ? []
            : [
                {
                  value: projects.length,
                  label: projects.length === 1 ? "project" : "projects",
                },
              ]
        }
      />
      <div className={styles["body"]}>
        <form className={styles["ask"]} onSubmit={submit}>
          <Input
            ref={field}
            name="said"
            value={said}
            onChange={(event) => setSaid(event.target.value)}
            aria-label="What are you building? An idea in a sentence, or a link to what you made"
            placeholder="What are you building? An idea, or a link to what you made"
            // The shell gives ⌘K and / to this field instead of its search.
            data-shell-bar=""
            maxLength={500}
            autoComplete="off"
          />
          <Button type="submit" disabled={keeping}>
            Add
          </Button>
          <div className={styles["ways"]} role="group" aria-label="Add from">
            {WAYS.filter((item) => item.way !== "idea").map((item) => (
              <Button
                key={item.way}
                type="button"
                variant={way === item.way ? "secondary" : "ghost"}
                size="xs"
                aria-pressed={way === item.way}
                aria-label={item.label}
                onClick={() => setWay(way === item.way ? null : item.way)}
              >
                {item.icon}
                {item.short}
              </Button>
            ))}
          </div>
        </form>
        {way !== null || empty ? (
          <div className={styles["import"]}>
            <ImportPanel
              signedIn={Boolean(uid)}
              ready={yours.status === "ready"}
              focus={way}
              onAddress={addAddress}
              onClose={empty ? null : () => setWay(null)}
              bare={empty}
            />
          </div>
        ) : null}

        <section className={styles["waiting"]} aria-labelledby="waiting-on-you">
          <h2 id="waiting-on-you" className={styles["waitingTitle"]}>
            Waiting on you
          </h2>
          {waiting.length ? (
            <ol className={styles["waitingList"]}>
              {waiting.map((item) => (
                <li key={item.id} className={styles["waitingItem"]}>
                  <a href={`/h/${item.id}`}>{item.ask}</a>
                  <span className={styles["waitingMeta"]}>
                    {item.projectName} ·{" "}
                    {item.consent?.status === "pending"
                      ? "Needs your approval"
                      : item.stateWords}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles["waitingNone"]}>Nothing is waiting on you.</p>
          )}
        </section>

        {yours.status === "failed" ? (
          <p className={styles["note"]} role="status">
            {yours.error}{" "}
            <Button variant="link" size="xs" onClick={() => void load()}>
              Try again
            </Button>
          </p>
        ) : null}
        {reading ? (
          <p className={styles["note"]} role="status">
            Opening your projects…
          </p>
        ) : null}
        {projects.length ? (
          <ProjectsTable
            projects={projects}
            readings={readings}
            onRetry={() =>
              void readMeasures(projects.map((item) => item.project.id))
            }
          />
        ) : null}
        {projects.length ? (
          <p className={styles["note"]}>
            Twelve weeks, Buffalo time. Every chart reads what a connected
            source wrote; nothing is typed. Rows grey after 14 days without
            progress.
          </p>
        ) : null}
        {backBurner.length ? (
          <p className={styles["note"]}>
            On the back burner, its sources not read nightly:{" "}
            {backBurner.map((item, index) => (
              <span key={item.project.id}>
                {index ? ", " : null}
                <Link href={item.project.path}>{item.project.name}</Link>
              </span>
            ))}
            .
          </p>
        ) : null}
      </div>
    </div>
  );
}
