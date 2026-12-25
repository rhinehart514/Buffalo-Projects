"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import styles from "./ProjectsTable.module.css";

import { Audience } from "@/components/patterns/Audience";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { NativeSelect } from "@/components/ui/Select";
import { clientRequest } from "@/lib/http/clientRequest";
import { teamClient, type MyTeam } from "@/teams/client";

// Whose board this is (12/16): Mine, private to the person and computed in
// their browser from what they can already read, or one Team's, the same
// projects and moves every member of it can open. Nothing here grants or
// stores anything.

export type Scope =
  | { readonly kind: "me" }
  | { readonly kind: "team"; readonly id: string };

const teamTableSchema = z.object({
  people: z.array(z.object({ uid: z.string(), name: z.string() })),
  rows: z.array(z.object({ project: z.object({ id: z.string() }) })),
});

export interface TeamView {
  readonly people: readonly { readonly uid: string; readonly name: string }[];
  readonly projectIds: ReadonlySet<string>;
}

type Load<T> =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly value: T }
  | { readonly status: "failed" };

/** The teams the person is on; empty until read, and when they have none. */
export function useMyTeams(uid: string | null): readonly MyTeam[] {
  const [teams, setTeams] = useState<readonly MyTeam[]>([]);
  useEffect(() => {
    if (!uid) {
      return undefined;
    }
    let live = true;
    teamClient
      .mine()
      .then((value) => live && setTeams(value))
      .catch(() => live && setTeams([]));
    return () => {
      live = false;
    };
  }, [uid]);
  return teams;
}

/** One team's people and projects, read when the board turns to it. */
export function useTeamView(teamId: string | null): Load<TeamView> | null {
  const [view, setView] = useState<{
    readonly id: string;
    readonly load: Load<TeamView>;
  } | null>(null);
  useEffect(() => {
    if (!teamId) {
      return undefined;
    }
    let live = true;
    clientRequest<unknown>(
      `/api/teams/${encodeURIComponent(teamId)}?fields=names`,
      { cache: "no-store" },
    )
      .then((raw) => {
        const table = teamTableSchema.parse(raw);
        if (live) {
          setView({
            id: teamId,
            load: {
              status: "ready",
              value: {
                people: table.people,
                projectIds: new Set(table.rows.map((row) => row.project.id)),
              },
            },
          });
        }
      })
      .catch(() => live && setView({ id: teamId, load: { status: "failed" } }));
    return () => {
      live = false;
    };
  }, [teamId]);
  if (!teamId) {
    return null;
  }
  return view?.id === teamId ? view.load : { status: "loading" };
}

/**
 * Above the board: what it shows (projects or people), whose it is (yours,
 * or one team's), and who else sees that. Four teams or more pick from a list.
 */
export function BoardBar({
  lens,
  onLens,
  scope,
  onScope,
  teams,
  people,
}: {
  lens: "projects" | "people";
  /** Left out while nobody else is on these projects: there is one view. */
  onLens: ((lens: "projects" | "people") => void) | undefined;
  scope: Scope;
  onScope: (scope: Scope) => void;
  teams: readonly MyTeam[];
  /** On a team: how many people are on it. */
  people?: number | undefined;
}) {
  const value = scope.kind === "team" ? scope.id : "me";
  const choose = (next: string) =>
    onScope(next === "me" ? { kind: "me" } : { kind: "team", id: next });
  const options = [
    { value: "me", label: "Mine" },
    ...teams.map((team) => ({ value: team.id, label: team.name })),
  ];
  return (
    <div className={styles["boardBar"]}>
      {onLens ? (
        <SegmentedControl
          label="Show"
          className={styles["boardSegment"]}
          options={[
            { value: "projects", label: "Projects" },
            { value: "people", label: "People" },
          ]}
          value={lens}
          onValueChange={onLens}
        />
      ) : null}
      {teams.length === 0 ? null : options.length <= 4 ? (
        <SegmentedControl
          label="Whose"
          className={styles["boardSegment"]}
          options={options}
          value={value}
          onValueChange={choose}
        />
      ) : (
        <NativeSelect
          aria-label="Whose"
          value={value}
          onChange={(event) => choose(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      )}
      <span className={styles["boardAudience"]}>
        {scope.kind === "me" ? (
          <Audience
            kind="me"
            detail={
              lens === "people"
                ? "everyone’s moves on your projects"
                : "every project you’re on"
            }
          />
        ) : (
          <Audience
            kind="team"
            people={people}
            detail="these projects and their moves"
          />
        )}
      </span>
    </div>
  );
}
