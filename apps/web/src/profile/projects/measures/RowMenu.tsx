"use client";

import { useEffect } from "react";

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
import { Ellipsis } from "@/icons";
import {
  handoffsKey,
  readHandoffs,
  useHeldReads,
  type HandoffsRead,
} from "@/profile/ownerData";
import { failed } from "@/profile/projects/frame";
import { HandOffSheet } from "@/profile/projects/HandOffSheet";
import { FromBuffaloItems } from "@/profile/projects/ProjectAhead";
import { SOURCES_TAB } from "@/profile/projects/ProjectsTabs";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { useAuthStore } from "@/stores/authStore";
import { peekOwnerRead } from "@/stores/ownerReads";
import type { MyTeam } from "@/teams/client";

/*
 * A row's own actions (12/18), from the button at its end. What works today
 * comes first; "Add from Buffalo" opens the lists with this project as the
 * one their pages add to.
 */

/** The page puts a project in a team (`inTeam`) or takes it out, with Undo. */
export type TeamMove = (
  item: YourProject,
  team: { readonly id: string; readonly name: string },
  inTeam: boolean,
) => void;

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
          <DropdownMenuItem render={<Link href={SOURCES_TAB} />}>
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
        {item.role === "viewer" ? null : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuGroupLabel>Add from Buffalo</DropdownMenuGroupLabel>
              <FromBuffaloItems projectId={item.project.id} />
            </DropdownMenuGroup>
          </>
        )}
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
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const key = handoffsKey(projectId, "open");
  useHeldReads();
  const read = peekOwnerRead<HandoffsRead>(uid, key).value;
  useEffect(() => {
    if (!uid) {
      return;
    }
    let live = true;
    void readHandoffs(uid, projectId, "open").then(() => {
      if (live && !peekOwnerRead<HandoffsRead>(uid, key).value) {
        failed("That project's people didn't load. Try again.");
        onClose();
      }
    });
    return () => {
      live = false;
    };
  }, [uid, projectId, key, onClose]);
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
