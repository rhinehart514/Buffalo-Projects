"use client";

import { useEffect, useState } from "react";

import { SOURCES_HREF } from "./MeasuresOpen";
import styles from "./ProjectsTable.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Tag } from "@/components/ui/Tag";
import { Ellipsis, Lock } from "@/icons";
import { clientRequest } from "@/lib/http/clientRequest";
import { failed } from "@/profile/projects/frame";
import {
  HandOffSheet,
  type HandoffsRead,
} from "@/profile/projects/HandOffSheet";
import type { YourProject } from "@/profile/public/record/ownerActions";
import type { MyTeam } from "@/teams/client";

/*
 * A row's own actions (12/18), from the button at its end. What works today
 * comes first. "Around it" reaches the rest of the product from one project
 * (funding to apply to, events, jobs, programs that offer mentors): it is
 * for beta users only, so it is drawn blurred and holds no data until it
 * opens to someone.
 */

/** The page puts a project in a team (`inTeam`) or takes it out, with Undo. */
export type TeamMove = (
  item: YourProject,
  team: { readonly id: string; readonly name: string },
  inTeam: boolean,
) => void;

/** What "Around it" will reach; drawn, never read, until it opens. */
const AROUND = ["Funding to apply to", "Events", "Jobs", "Mentors"] as const;

export function RowMenu({
  item,
  onPeek,
  onHandOff,
  onBackBurner,
  teams = [],
  onTeam,
}: {
  item: YourProject;
  onPeek: () => void;
  onHandOff: () => void;
  /** Only its owner moves a project to the back burner. */
  onBackBurner?: (() => void) | undefined;
  /** The teams the person is on. */
  teams?: readonly MyTeam[];
  /** Only its owner puts a project in a team or takes it out. */
  onTeam?: TeamMove | undefined;
}) {
  const name = item.project.name;
  const inTeam = item.team;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={styles["menuButton"]}
          aria-label={`Actions for ${name}`}
        >
          <Ellipsis size={16} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={styles["menu"]}>
        <DropdownMenuItem onSelect={onPeek}>Open in Peek</DropdownMenuItem>
        <DropdownMenuItem render={<Link href={item.project.path} />}>
          Open the project
        </DropdownMenuItem>
        {item.role === "viewer" ? null : (
          <DropdownMenuItem onSelect={onHandOff}>
            Hand off a task
          </DropdownMenuItem>
        )}
        {onBackBurner ? (
          <DropdownMenuItem onSelect={onBackBurner}>
            Move to the back burner
          </DropdownMenuItem>
        ) : null}
        {item.role === "owner" ? (
          <DropdownMenuItem render={<Link href={SOURCES_HREF} />}>
            Connect a source
          </DropdownMenuItem>
        ) : null}
        {onTeam && teams.length ? (
          <>
            <DropdownMenuSeparator />
            {inTeam ? (
              <DropdownMenuItem onSelect={() => onTeam(item, inTeam, false)}>
                Take out of {inTeam.name}
              </DropdownMenuItem>
            ) : (
              teams.map((team) => (
                <DropdownMenuItem
                  key={team.id}
                  onSelect={() => onTeam(item, team, true)}
                >
                  Share with {team.name}
                </DropdownMenuItem>
              ))
            )}
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuGroupLabel className={styles["menuLabel"]}>
            Around {name}
            <Tag tone="muted" size="sm">
              <Lock size={12} aria-hidden="true" />
              Beta users only
            </Tag>
          </DropdownMenuGroupLabel>
          {/* Placeholders: drawn blurred, read by nobody, backed by no data. */}
          <div className={styles["menuLocked"]} aria-hidden="true">
            {AROUND.map((words) => (
              <span key={words}>{words}</span>
            ))}
          </div>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <p className={styles["menuSees"]}>
          Who sees it:{" "}
          {item.team
            ? `the ${item.team.name} team`
            : item.people.length > 1
              ? `the ${item.people.length} people on it`
              : "only you"}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Hand off a task on one project, opened from its row: reads who can take it, then the sheet. */
export function RowHandOff({
  projectId,
  onClose,
  onMade,
}: {
  projectId: string;
  onClose: () => void;
  onMade: () => void;
}) {
  const [read, setRead] = useState<HandoffsRead | null>(null);
  useEffect(() => {
    let live = true;
    clientRequest<HandoffsRead>(
      `/api/projects/${encodeURIComponent(projectId)}/handoffs?state=open`,
      { cache: "no-store" },
    )
      .then((value) => live && setRead(value))
      .catch(() => {
        if (live) {
          failed("That project's people didn't load. Try again.");
          onClose();
        }
      });
    return () => {
      live = false;
    };
  }, [projectId, onClose]);
  if (!read) {
    return null;
  }
  return (
    // A sheet mounts inside the screen's instrument frame.
    <div data-instrument="">
      <HandOffSheet
        projectId={projectId}
        read={read}
        onClose={onClose}
        onMade={onMade}
      />
    </div>
  );
}
