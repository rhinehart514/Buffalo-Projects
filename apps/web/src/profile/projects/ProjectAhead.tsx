"use client";

import { rememberTarget, useAdded } from "./addedClient";
import styles from "./ProjectAhead.module.css";
import { AheadAsk, type AheadItem, WeekAhead } from "./WeekAhead";

import { Link } from "@/components/common/Link";
import { SectionHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Icon } from "@/components/ui/Icon";
import { X } from "@/icons";
import { missingWords } from "@/listings/missing";
import { daysSince, partyName } from "@/profile/public/record/handoffWords";
import type { ProgramOpenToIt } from "@/profile/public/record/ownerActions";
import type { AddedItem } from "@/projectRecord/added";
import type { People } from "@/projectRecord/contracts";
import type { HandoffRead } from "@/projectRecord/handoffStore";
import { dayWords, todayIso } from "@/time/buffaloDate";

const WEEKS = 4;

/** Where the things a project can hold are listed. */
const FROM_BUFFALO = [
  ["Events", "/events"],
  ["Jobs", "/jobs"],
  ["Funding", "/funding"],
] as const;

/** The lists to add from, with this project as the one their pages offer. */
export function FromBuffaloItems({ projectId }: { projectId: string }) {
  return FROM_BUFFALO.map(([word, href]) => (
    <DropdownMenuItem
      key={href}
      onSelect={() => rememberTarget(projectId)}
      render={<Link href={href} />}
    >
      {word}
    </DropdownMenuItem>
  ));
}

/** The project's one blue move: go find what it needs. On a phone, its icon. */
export function AddFromBuffalo({ projectId }: { projectId: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm">
          <Icon name="plus" size={16} />
          <span className={styles["word"]}>Add from Buffalo</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <FromBuffaloItems projectId={projectId} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * How an added thing stands now, for its card: what changed since it was
 * added, or that we can't check it and when it was last seen.
 */
export function standingOf(
  item: AddedItem,
): Pick<AheadItem, "news" | "unsure"> {
  switch (item.state) {
    case "open":
      return { news: null, unsure: null };
    case "moved":
      return { news: "New date", unsure: null };
    case "gone":
      return {
        news: missingWords({ state: "closed", at: null }),
        unsure: null,
      };
    case "unchecked":
      return {
        news: null,
        unsure: missingWords({
          state: "unchecked",
          seenAt: item.seenAt ?? null,
        }),
      };
  }
}

/**
 * What is ahead for a project: the jobs, events and money its people added,
 * in the week each happens or closes, after whatever waits on you. Everyone
 * on it sees the same cards; a viewer has no way to take one off.
 */
export function ProjectAhead({
  projectId,
  name,
  canAdd,
  yours,
  people,
  programs,
  fitWord,
  hideEmpty = false,
}: {
  projectId: string;
  name: string;
  canAdd: boolean;
  /** Handoffs whose next move is yours. */
  yours: readonly HandoffRead[];
  people: People;
  /** Open programs with what their stated rules say of this project, once read. */
  programs: readonly ProgramOpenToIt[];
  fitWord: (program: ProgramOpenToIt) => string | null;
  /** An idea with nothing added says nothing here; the cover has the way in. */
  hideEmpty?: boolean;
}) {
  const { items, failed, change } = useAdded(projectId);
  const now = new Date();
  const cards: AheadItem[] = (items ?? []).map((item) => {
    const program = programs.find((each) => each.path === item.path);
    return {
      ...item,
      ...standingOf(item),
      note: program ? fitWord(program) : null,
    };
  });
  const nothing = items !== null && !items.length && !yours.length;
  if (nothing && hideEmpty) {
    return null;
  }
  return (
    <section className={styles["ahead"]} aria-labelledby="ahead-head">
      <SectionHead id="ahead-head" title="Ahead" />
      {failed ? (
        <p className={styles["none"]} role="status">
          What you added didn’t load. Reload to try again.
        </p>
      ) : nothing ? (
        <p className={styles["none"]}>
          Nothing added yet.
          {canAdd
            ? ` Open an event, a job or a program and press “Add to ${name}”.`
            : ""}
        </p>
      ) : (
        <WeekAhead
          label={`What is ahead for ${name}, by week`}
          today={todayIso(now)}
          weeks={WEEKS}
          items={cards}
          quietEnd
          first={
            yours.length
              ? yours.map((handoff) => (
                  <AheadAsk
                    key={handoff.id}
                    title={handoff.ask}
                    facts={
                      handoff.checkIn
                        ? `${handoff.checkIn.accepted ? "Your next step" : "Suggested"} from the ${dayWords(handoff.checkIn.on)} check-in`
                        : `${partyName(handoff.from, people)} asked, ${agoWords(daysSince(handoff.updatedAt, now))}`
                    }
                    move={
                      <ButtonLink
                        size="sm"
                        className={styles["take"]}
                        href={`/h/${handoff.id}`}
                        render={<Link href={`/h/${handoff.id}`} />}
                      >
                        Open it
                      </ButtonLink>
                    }
                  />
                ))
              : null
          }
          end={(item) =>
            canAdd ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Take ${item.title} off ${name}`}
                onClick={() => void change(item.path, false, name)}
              >
                <X size={14} aria-hidden="true" />
              </Button>
            ) : null
          }
        />
      )}
    </section>
  );
}

function agoWords(days: number): string {
  return days < 1 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}
