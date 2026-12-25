"use client";

import { handoffPartySchema, handoffStateSchema } from "@buffalo/schema";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import styles from "./ProjectsTable.module.css";

import { Link } from "@/components/common/Link";
import { Age, Metric, NoValue } from "@/components/patterns/Cells";
import {
  ChartRow,
  ChartTable,
  RowHead,
} from "@/components/patterns/Instrument";
import { Button } from "@/components/ui/Button";
import { Face, type FacePerson } from "@/components/ui/Face";
import { initials } from "@/components/ui/initials";
import { Skeleton } from "@/components/ui/Skeleton";
import { Bot } from "@/icons";
import {
  handoffsKey,
  readHandoffs,
  type HandoffsRead,
} from "@/profile/ownerData";
import { peopleSchema, type People } from "@/projectRecord/contracts";
import {
  laneName,
  lanesOf,
  type Lane,
  type LaneHandoff,
} from "@/projectRecord/lanes";
import { ESCALATE_DAYS } from "@/projectRecord/queue";
import {
  type OwnerRead,
  peekOwnerRead,
  useHeldReads,
} from "@/stores/ownerReads";

// The board by person: a lane for each person and agent holding a
// move on the projects in view, read from each project's open handoffs,
// which everyone on that project can already open. Moves, never hours.

// A party as the list reads it: someone outside shows by name and handle
// only, never the stored link hash, so the stored schema can't parse it.
const partyViewSchema = z.union([
  handoffPartySchema,
  z.object({
    kind: z.literal("outside"),
    name: z.string(),
    handle: z.string().nullable(),
  }),
]);

/** What a project's open handoffs read answers, as the People board parses it. */
export const openSchema = z.object({
  handoffs: z.array(
    z.object({
      id: z.string(),
      projectId: z.string(),
      projectName: z.string(),
      ask: z.string(),
      state: handoffStateSchema,
      from: partyViewSchema,
      to: partyViewSchema,
      updatedAt: z.string(),
    }),
  ),
  people: peopleSchema,
});

type Read =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly open: readonly LaneHandoff[];
      readonly people: People;
    };

/** What is held for these projects; one that failed or can't be parsed is left out. */
function heldOpen(
  held: readonly OwnerRead<HandoffsRead>[],
  reading: boolean,
): Read {
  if (held.some((each) => !each.at && (reading || !each.error))) {
    return { status: "loading" };
  }
  const read = held.flatMap((each) => {
    const parsed = openSchema.safeParse(each.value);
    return parsed.success ? [parsed.data] : [];
  });
  if (held.length && !read.length) {
    return { status: "failed" };
  }
  return {
    status: "ready",
    open: read.flatMap((each) => each.handoffs),
    people: read.reduce<People>(
      (all, each) => ({ ...all, ...each.people }),
      {},
    ),
  };
}

/** Every open handoff on these projects, read again as the board opens. */
function useOpenHandoffs(
  uid: string,
  projectIds: readonly string[],
): { read: Read; retry: () => void } {
  const [reading, setReading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const key = projectIds.join(",");
  const ids = useMemo(() => (key ? key.split(",") : []), [key]);
  const keys = useMemo(() => ids.map((id) => handoffsKey(id, "open")), [ids]);
  const held = useHeldReads(keys, () =>
    keys.map((each) => peekOwnerRead<HandoffsRead>(uid, each)),
  );
  useEffect(() => {
    let live = true;
    setReading(true);
    void Promise.all(ids.map((id) => readHandoffs(uid, id, "open"))).then(
      () => live && setReading(false),
    );
    return () => {
      live = false;
    };
  }, [uid, ids, attempt]);
  return {
    read: heldOpen(held, reading),
    retry: () => setAttempt((n) => n + 1),
  };
}

const COLUMNS = [
  { key: "holding", label: "Their moves", unit: "open now" },
  { key: "oldest", label: "Oldest", unit: "waiting" },
  { key: "fromYou", label: "You asked", unit: "of their moves" },
  { key: "forThem", label: "They asked", unit: "of your moves" },
  { key: "projects", label: "On", unit: "projects" },
] as const;

function faceOf(lane: Lane, people: People, uid: string): FacePerson {
  const name = laneName(lane.who, people, uid);
  if (lane.who.kind === "person") {
    const person = people[lane.who.uid];
    if (person) {
      return { name, initials: person.initials, photo: person.photo };
    }
  }
  if (lane.who.kind === "you") {
    const you = people[uid];
    return { name, initials: you?.initials ?? "Y", photo: you?.photo ?? null };
  }
  return { name, initials: initials(name), photo: null };
}

export function PeopleBoard({
  uid,
  projectIds,
  within,
  phone,
}: {
  uid: string;
  projectIds: readonly string[];
  /** A team's members: only their lanes show. Null: everyone on your projects. */
  within: ReadonlySet<string> | null;
  phone: boolean;
}) {
  const { read, retry } = useOpenHandoffs(uid, projectIds);
  const [open, setOpen] = useState<string | null>(null);
  if (read.status === "loading") {
    return <Skeleton variant="block" />;
  }
  if (read.status === "failed") {
    return (
      <p className={styles["note"]} role="status">
        Who holds what didn’t load.{" "}
        <Button variant="link" size="xs" onClick={retry}>
          Try again
        </Button>
      </p>
    );
  }
  const { people } = read;
  const lanes = lanesOf(read.open, uid, new Date(), within);
  if (!lanes.length) {
    return (
      <p className={styles["note"]} role="status">
        Nothing is handed off on these projects right now.
      </p>
    );
  }
  const head = (lane: Lane, toggle?: () => void) => (
    <RowHead
      glyph={
        lane.who.kind === "agent" ? (
          <Bot size={18} aria-hidden="true" />
        ) : (
          <Face person={faceOf(lane, people, uid)} size={22} />
        )
      }
      name={
        toggle ? (
          <Button
            variant="surface"
            className={styles["laneToggle"]}
            aria-expanded={open === lane.key}
            onClick={toggle}
          >
            {laneName(lane.who, people, uid)}
          </Button>
        ) : (
          laneName(lane.who, people, uid)
        )
      }
      note={
        // On a phone every ask is listed under the head; don't say it twice.
        !phone && lane.holding[0] ? (
          <span className={styles["laneNote"]}>{lane.holding[0].ask}</span>
        ) : null
      }
    />
  );
  const list = (lane: Lane) => (
    <ul className={styles["laneItems"]}>
      {lane.holding.map((item) => (
        <li key={item.id}>
          <Link href={`/h/${item.id}`}>{item.ask}</Link>
          <span className={styles["laneProject"]}>{item.projectName}</span>
          <Age days={item.ageDays} after={ESCALATE_DAYS} />
        </li>
      ))}
    </ul>
  );
  if (phone) {
    return (
      <ul className={styles["phoneRows"]} aria-label="Who holds what">
        {lanes.map((lane) => (
          <li key={lane.key} className={styles["phoneLane"]}>
            {head(lane)}
            <p className={styles["phoneLaneLine"]}>
              <Metric value={lane.holding.length} unit="open" />
              {lane.holding[0] ? (
                <Age days={lane.holding[0].ageDays} after={ESCALATE_DAYS} />
              ) : null}
            </p>
            {list(lane)}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ChartTable caption="Who holds which moves" head="Person" columns={COLUMNS}>
      {lanes.flatMap((lane) => {
        const expanded = open === lane.key;
        const toggle = () => setOpen(expanded ? null : lane.key);
        const row = (
          <ChartRow
            key={lane.key}
            rowId={lane.key}
            selected={expanded}
            onOpen={toggle}
            head={head(lane, toggle)}
          >
            <td>
              <Metric value={lane.holding.length} />
            </td>
            <td>
              {lane.holding[0] ? (
                <Age days={lane.holding[0].ageDays} after={ESCALATE_DAYS} />
              ) : (
                <NoValue why="Nothing open" />
              )}
            </td>
            <td>
              {lane.who.kind === "you" ? (
                <NoValue why="Your own lane" />
              ) : (
                <Metric value={lane.fromYou} />
              )}
            </td>
            <td>
              {lane.who.kind === "person" ? (
                <Metric value={lane.forThem} />
              ) : (
                <NoValue why="Only teammates ask you" />
              )}
            </td>
            <td>
              <span className={styles["laneProjects"]}>
                {lane.projects.join(", ")}
              </span>
            </td>
          </ChartRow>
        );
        return expanded
          ? [
              row,
              <tr key={`${lane.key}:items`} className={styles["laneOpen"]}>
                <td colSpan={COLUMNS.length + 1}>{list(lane)}</td>
              </tr>,
            ]
          : [row];
      })}
    </ChartTable>
  );
}
