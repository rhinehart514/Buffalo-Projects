"use client";

import { useState } from "react";

import { useAdded, useAddTarget, whoSees } from "./addedClient";
import styles from "./AddToProject.module.css";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Check, ChevronDown, Plus } from "@/icons";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { cn } from "@/lib/utils";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { withPicks } from "@/projectRecord/added";

/** Your projects as a menu, each with who sees what is added to it. */
export function ProjectMenu({
  projects,
  onChoose,
  startHref,
}: {
  projects: readonly YourProject[];
  onChoose: (projectId: string) => void;
  startHref: string;
}) {
  return (
    <DropdownMenuContent align="end" className={styles["menu"]}>
      {projects.map((each) => (
        <DropdownMenuItem
          key={each.project.id}
          onSelect={() => onChoose(each.project.id)}
        >
          <span className={styles["name"]}>{each.project.name}</span>
          <span className={styles["who"]}>
            {each.people.length > 1
              ? `Team of ${each.people.length}`
              : "Only you"}
          </span>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem render={<Link href={startHref} />}>
        <span className={styles["name"]}>New project</span>
        <span className={styles["who"]}>Only you</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

/**
 * "Add to a project" on a job, an event or a funding program. Signed out, or
 * with no project yet, it starts a private one with this in it. Otherwise it
 * names the project it goes to and who will see it, before the press.
 */
export function AddToProject({
  path,
  className,
}: {
  /** The page's own address: `/jobs/<slug>`, `/events/<id>`, `/funding/<id>`. */
  path: string;
  /** Placement only. */
  className?: string;
}) {
  const { projects, target, choose } = useAddTarget();
  const { items, change } = useAdded(target?.project.id ?? null);
  const [working, setWorking] = useState(false);
  const start = withPicks(PROJECTS_PATH, [path]);

  if (!target) {
    return (
      <div className={cn(styles["add"], className)}>
        <ButtonLink
          variant="secondary"
          className={styles["fill"]}
          href={start}
          render={<Link href={start} />}
        >
          <Plus size={16} aria-hidden="true" />
          Add to a project
        </ButtonLink>
        <p className={styles["note"]}>
          Starts a private project with this in it
        </p>
      </div>
    );
  }
  const name = target.project.name;
  const on = items?.some((item) => item.path === path) ?? false;
  const move = async (add: boolean) => {
    setWorking(true);
    await change(path, add, name);
    setWorking(false);
  };
  return (
    <div className={cn(styles["add"], className)}>
      <div className={styles["pair"]}>
        <Button
          variant="secondary"
          className={styles["fill"]}
          aria-pressed={on}
          disabled={working}
          onClick={() => void move(!on)}
        >
          {on ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Plus size={16} aria-hidden="true" />
          )}
          <span className={styles["name"]}>
            {on ? `In ${name}` : `Add to ${name}`}
          </span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              className={styles["choose"]}
              aria-label="Choose another project"
            >
              <ChevronDown size={14} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <ProjectMenu
            projects={projects}
            onChoose={choose}
            startHref={start}
          />
        </DropdownMenu>
      </div>
      <p className={styles["note"]}>{whoSees(target)}</p>
    </div>
  );
}
