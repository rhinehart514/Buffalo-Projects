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

import type { Around } from "./around";
import { AroundYou } from "./AroundYou";
import { failed } from "./frame";
import { takeKeepHandoff } from "./keepHandoff";
import { useLeaving } from "./leaving";
import {
  ProjectsTable,
  stampOf,
  type Readings,
} from "./measures/ProjectsTable";
import { ImportPanel, WAYS, type Way } from "./panes";
import styles from "./ProjectsHome.module.css";

import { Link } from "@/components/common/Link";
import { PageBar } from "@/components/patterns/Instrument";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
import {
  addRepository,
  keepYourProject,
  readYourProjects,
  readYourReadings,
  type YourProjects,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { useAuthStore } from "@/stores/authStore";

/*
 * Projects, the signed-in home (12/14, the Instrument frame): the bar with
 * one blue "Add project", four figures across every project, then one table
 * of every project you are on, each column a chart of our own measures read
 * from its connected sources. Adding opens under the bar.
 */

type Yours =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly value: YourProjects | null }
  | { readonly status: "failed"; readonly error: string };

export function ProjectsHome({
  start,
  keep,
  add,
  around,
}: {
  /** What is open in Buffalo around every project: Tuesday night, deadlines. */
  around: Around;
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
  const [keeping, setKeeping] = useState(false);
  const [way, setWay] = useState<Way | null>(
    add === "github" ? "github" : null,
  );
  // The field and the ways in, under the bar: open when asked, when a
  // handoff or a typed idea arrives, and always while there is no project.
  const [adding, setAdding] = useState(Boolean(add || start.trim() || keep));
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
        setAdding(false);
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
      setAdding(false);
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
        setAdding(true);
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

  const open = adding || empty;
  const stamp = readings.status === "ready" ? stampOf(readings.value) : null;

  return (
    <div className={styles["page"]}>
      <PageBar
        title="Projects"
        purpose="Every project, measured from its sources"
        stamp={stamp}
        action={
          empty ? null : (
            <Button
              size="sm"
              aria-expanded={open}
              aria-controls="add-project"
              onClick={() => {
                setAdding(!open);
                if (!open) {
                  window.requestAnimationFrame(() => field.current?.focus());
                }
              }}
            >
              <Icon name="plus" size={16} />
              Add project
            </Button>
          )
        }
      />
      <div className={styles["body"]}>
        {open ? (
          <section
            id="add-project"
            className={styles["add"]}
            aria-label="Add a project"
          >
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
              <div
                className={styles["ways"]}
                role="group"
                aria-label="Add from"
              >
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
          </section>
        ) : null}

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
        {backBurner.length ? (
          <p className={styles["note"]}>
            Back burner:{" "}
            {backBurner.map((item, index) => (
              <span key={item.project.id}>
                {index ? ", " : null}
                <Link href={item.project.path}>{item.project.name}</Link>
              </span>
            ))}
          </p>
        ) : null}
        {all.length ? (
          <AroundYou around={around} className={styles["around"]} />
        ) : null}
      </div>
    </div>
  );
}
