"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import styles from "./HomeWeek.module.css";

import { SectionHead } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Input } from "@/components/ui/Input";
import { eventsHref } from "@/events/eventsAddress";
import { bringHref, ideaHref } from "@/funding/routeLink";
import { Check, ChevronDown, Plus } from "@/icons";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import type { AroundItem } from "@/listings/item";
import {
  useAdded,
  useAddTarget,
  whoSees,
} from "@/profile/projects/addedClient";
import { ProjectMenu } from "@/profile/projects/AddToProject";
import { WeekAhead } from "@/profile/projects/WeekAhead";
import { PICKS_MAX, withPicks } from "@/projectRecord/added";
import { bringList, repoFullName } from "@/projectRecord/repoName";

/*
 * Home's one move: say what you're making, with whatever you picked below in
 * it. Picks live on this page and ride in the start link; nothing is stored
 * until the person keeps the project. Someone with a project already adds to
 * it straight away, and the heading says which one and who sees it.
 */

interface Picks {
  readonly picked: readonly string[];
  readonly toggle: (path: string) => void;
}

const PicksContext = createContext<Picks>({
  picked: [],
  toggle: () => undefined,
});

export function HomePicks({ children }: { children: ReactNode }) {
  const [picked, setPicked] = useState<readonly string[]>([]);
  const value = useMemo(
    () => ({
      picked,
      toggle: (path: string) =>
        setPicked((current) =>
          current.includes(path)
            ? current.filter((each) => each !== path)
            : [...current, path].slice(-PICKS_MAX),
        ),
    }),
    [picked],
  );
  return <PicksContext value={value}>{children}</PicksContext>;
}

export function HomeStart() {
  const router = useRouter();
  const { picked } = use(PicksContext);
  const [typed, setTyped] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const said = typed.trim();
    const words = said.split(/[\s,]+/u).filter(Boolean);
    const href =
      words.length && words.every((word) => repoFullName(word))
        ? bringHref(bringList(said), null, {})
        : said.length >= 3
          ? ideaHref(said, null, {})
          : PROJECTS_PATH;
    router.push(withPicks(href, picked));
  };
  return (
    // Before the script runs it is a plain form that lands on the same start.
    <form action={PROJECTS_PATH} className={styles["start"]} onSubmit={submit}>
      <label htmlFor="home-idea" className="sr-only">
        What you are making, in a sentence or a GitHub repository
      </label>
      <Input
        id="home-idea"
        name="idea"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        placeholder="What are you making?"
        maxLength={500}
        autoComplete="off"
      />
      <Button type="submit">
        {picked.length ? `Start with ${picked.length}` : "Start"}
      </Button>
    </form>
  );
}

export function HomeNext({
  items,
  today,
  weeks,
  perWeek,
}: {
  items: readonly AroundItem[];
  today: string;
  weeks: number;
  perWeek: number;
}) {
  const { picked, toggle } = use(PicksContext);
  const { projects, target, choose } = useAddTarget();
  const { items: added, change } = useAdded(target?.project.id ?? null);
  const isOn = (path: string) =>
    target
      ? (added?.some((each) => each.path === path) ?? false)
      : picked.includes(path);
  return (
    <section aria-labelledby="home-next" className={styles["section"]}>
      <SectionHead
        id="home-next"
        title="Next up for builders"
        aside={
          target ? (
            <span className={styles["adds"]}>
              + adds to
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="xs">
                    {target.project.name}
                    <ChevronDown size={12} aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <ProjectMenu
                  projects={projects}
                  onChoose={choose}
                  startHref={PROJECTS_PATH}
                />
              </DropdownMenu>
              <span>{whoSees(target)}</span>
            </span>
          ) : (
            <span className={styles["adds"]} aria-live="polite">
              {picked.length
                ? `${picked.length} picked`
                : "Press + to put one in your project"}
            </span>
          )
        }
      />
      <WeekAhead
        label="Coming up for builders, by week"
        today={today}
        weeks={weeks}
        perWeek={perWeek}
        items={items}
        more={(start) =>
          eventsHref({
            week: start > today ? start : null,
            only: "builders",
          })
        }
        end={(item) => {
          const on = isOn(item.path);
          return (
            <Button
              variant={on ? "primary" : "ghost"}
              size="icon"
              aria-pressed={on}
              aria-label={`Add ${item.title} to ${target?.project.name ?? "your project"}`}
              onClick={() =>
                target
                  ? void change(item.path, !on, target.project.name)
                  : toggle(item.path)
              }
            >
              {on ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Plus size={14} aria-hidden="true" />
              )}
            </Button>
          );
        }}
      />
    </section>
  );
}
