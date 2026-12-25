"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { LAST_DOOR_WORDS } from "./handoff";
import {
  countLine,
  doorByNumber,
  doorCalendarPath,
  doorName,
  insideLine,
  isPassDay,
  longWhen,
  nextDoor,
  nextDoorLine,
  releaseDoors,
  SEASON_JOIN_PATH,
  seasonDoors,
  tagKicker,
  tagSubline,
  todaysDoor,
  weekendNote,
  type SeasonDoor,
} from "./season";
import styles from "./SeasonCard.module.css";

import { Panel } from "@/components/patterns/Panel";
import { Button } from "@/components/ui/Button";
import { seasonFonts } from "@/fonts/season";
import {
  ArrowRight,
  BellRinging,
  BellSimple,
  CalendarPlus,
  Lock,
  MailOpen,
} from "@/icons";
import { cn } from "@/lib/utils";
import { doorItemAnchor, RELEASES_FEED_PATH } from "@/releases/releases";

export type SeasonView = "front" | "spread";

export interface SeasonCardProps {
  /** Buffalo date, YYYY-MM-DD. */
  today: string;
  view?: SeasonView;
  /** A door by its day of the month (15, 1, 5): its tag or its popover. */
  door?: number | null;
  onView?(this: void, view: SeasonView, door: number | null): void;
}

const ART = "/releases/season";
const ITEM_TONES = ["red", "green", "gold", "blue"] as const;

function Rocket({ className }: { className?: string }) {
  return (
    <Image
      src={`${ART}/door-rocket.svg`}
      alt=""
      width={87}
      height={89}
      className={className}
      unoptimized
    />
  );
}

/** The four-point star, drawn in public/releases/season/star.svg. */
function Star({ className }: { className?: string }) {
  return <span className={cn(styles["star"], className)} aria-hidden="true" />;
}

/**
 * Season's Launchings: the card on its own, sealed or open on the calendar,
 * with a door's tag or popover. No page chrome and no felt: the page or the
 * workspace that holds it brings those.
 */
export function SeasonCard({
  today,
  view = "front",
  door = null,
  onView,
}: SeasonCardProps) {
  const [own, setOwn] = useState<{ view: SeasonView; door: number | null }>({
    view,
    door,
  });
  const state = onView ? { view, door } : own;
  const go = (next: SeasonView, number: number | null) => {
    if (onView) {
      onView(next, number);
    } else {
      setOwn({ view: next, door: number });
    }
  };
  const doors = useMemo(() => seasonDoors(today), [today]);

  return (
    <div className={cn(styles["card"], seasonFonts)} data-view={state.view}>
      {state.view === "front" ? (
        <Front
          target={todaysDoor(doors, today)}
          doorCount={releaseDoors(doors).length}
          onOpen={() => go("spread", null)}
          onSkip={(number) => go("spread", number)}
        />
      ) : (
        <Spread
          today={today}
          doors={doors}
          active={doorByNumber(doors, state.door)}
          onDoor={(number) => go("spread", number)}
        />
      )}
    </div>
  );
}

function Front({
  target,
  doorCount,
  onOpen,
  onSkip,
}: {
  target: SeasonDoor;
  doorCount: number;
  onOpen: () => void;
  onSkip: (number: number) => void;
}) {
  const titleId = useId();
  return (
    <section className={styles["front"]} aria-labelledby={titleId}>
      <div className={styles["stage"]}>
        <Image
          src={`${ART}/envelope.webp`}
          alt=""
          width={640}
          height={470}
          className={styles["envelope"]}
          priority
        />
        <div className={styles["cover"]}>
          <Image
            src={`${ART}/card-front.webp`}
            alt=""
            width={520}
            height={720}
            className={styles["coverArt"]}
            priority
          />
          <h2 id={titleId} className={styles["coverTitle"]}>
            <span className={styles["coverScript"]}>Season&rsquo;s</span>
            <span className={styles["coverWord"]}>Launchings</span>
          </h2>
          <p className={styles["coverLine"]}>
            {doorCount} doors, one each weekday. Each opens when it ships.
          </p>
        </div>
      </div>
      <div className={styles["frontActions"]}>
        <Button
          variant="surface"
          type="button"
          className={styles["openButton"]}
          onClick={onOpen}
        >
          <MailOpen size={18} aria-hidden />
          Open the card
        </Button>
        <Button
          variant="surface"
          type="button"
          className={styles["skip"]}
          onClick={() => onSkip(target.number)}
        >
          Skip to today&rsquo;s door: {doorName(target)}
          <ArrowRight size={14} aria-hidden />
        </Button>
      </div>
    </section>
  );
}

function Spread({
  today,
  doors,
  active,
  onDoor,
}: {
  today: string;
  doors: SeasonDoor[];
  active: SeasonDoor | null;
  onDoor: (number: number | null) => void;
}) {
  const titleId = useId();
  const doorRefs = useRef(new Map<number, HTMLButtonElement>());
  const lastActive = useRef<number | null>(null);
  const tag = active?.state === "open" && active.release ? active : null;

  // Back on the calendar, focus returns to the door that was open.
  useEffect(() => {
    if (active) {
      lastActive.current = active.number;
    } else if (lastActive.current !== null) {
      doorRefs.current.get(lastActive.current)?.focus();
      lastActive.current = null;
    }
  }, [active]);

  useEffect(() => {
    if (!active) {
      return;
    }
    const close = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        onDoor(null);
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [active, onDoor]);

  return (
    <section className={styles["spreadWrap"]} aria-labelledby={titleId}>
      <div className={styles["spread"]}>
        <div className={styles["left"]}>
          <p className={styles["dear"]}>Dear Buffalo,</p>
          <p className={styles["note"]}>
            About 3,800 jobs came through Buffalo Projects this year. Next
            we&rsquo;re building for the people who make them. A release every
            weekday, each behind a door.
          </p>
          <p className={styles["signoff"]}>the Buffalo Projects team</p>
          <hr className={styles["divider"]} />
          <h3 className={styles["legendTitle"]}>How the doors work</h3>
          <ul className={styles["legend"]}>
            <li>
              <span className={styles["legendDoor"]} data-state="open">
                <Rocket className={styles["legendRocket"]} />
              </span>
              <span>
                <strong>Open</strong>
                Live now.
              </span>
            </li>
            <li>
              <span className={styles["legendDoor"]} data-state="tonight" />
              <span>
                <strong>Glowing</strong>
                Opens tonight.
              </span>
            </li>
            <li>
              <span className={styles["legendDoor"]} data-state="sealed" />
              <span>
                <strong>Sealed</strong>
                Not shipped yet.
              </span>
            </li>
          </ul>
          <p className={styles["ps"]}>
            P.S. Your agent can open them too: buffaloprojects.com/mcp
          </p>
          <div className={styles["subscribe"]}>
            <a
              className={styles["subscribeButton"]}
              href={`${RELEASES_FEED_PATH}.xml`}
            >
              <BellSimple size={15} aria-hidden />
              Get each door as it opens
            </a>
            <p className={styles["feeds"]}>
              <a href={`${RELEASES_FEED_PATH}.xml`}>RSS</a> ·{" "}
              <a href={`${RELEASES_FEED_PATH}.json`}>JSON</a> ·{" "}
              <span>buffalo://releases</span>
            </p>
          </div>
        </div>
        <div className={styles["right"]}>
          <header className={styles["calHead"]}>
            <h2 id={titleId} className={styles["calTitle"]}>
              <span className={styles["calScript"]}>Season&rsquo;s</span>
              <span className={styles["calWord"]}>Launchings</span>
            </h2>
            <p className={styles["count"]}>{countLine(doors)}</p>
          </header>
          <div className={styles["gridWrap"]}>
            <ol className={styles["grid"]}>
              {doors.map((door, index) => (
                <DoorCell
                  key={door.date}
                  door={door}
                  order={index}
                  today={today}
                  knocked={active === door && door.state !== "open"}
                  lit={tag === door}
                  onPress={() => onDoor(active === door ? null : door.number)}
                  onClose={() => onDoor(null)}
                  buttonRef={(node) => {
                    if (node) {
                      doorRefs.current.set(door.number, node);
                    } else {
                      doorRefs.current.delete(door.number);
                    }
                  }}
                />
              ))}
            </ol>
          </div>
        </div>
        {tag ? (
          <Tag
            door={tag}
            today={today}
            next={nextDoor(doors, tag)}
            onNext={(number) => onDoor(number)}
            onClose={() => onDoor(null)}
          />
        ) : null}
      </div>
    </section>
  );
}

function doorLabel(door: SeasonDoor): string {
  const when = longWhen(door.date);
  if (door.state === "open") {
    return door.release
      ? `Door ${door.number}, ${when}: open, ${insideLine(door.release)}`
      : `Door ${door.number}, ${when}: open`;
  }
  if (door.weekend) {
    return `Door ${door.number}, ${when}: weekend, no release`;
  }
  return door.state === "tonight"
    ? `Door ${door.number}, ${when}: opens tonight`
    : `Door ${door.number}, ${when}: sealed`;
}

function DoorCell({
  door,
  order,
  today,
  knocked,
  lit,
  onPress,
  onClose,
  buttonRef,
}: {
  door: SeasonDoor;
  /** Its place in the run: doors arrive one after another in this order. */
  order: number;
  today: string;
  knocked: boolean;
  lit: boolean;
  onPress: () => void;
  onClose: () => void;
  buttonRef: (node: HTMLButtonElement | null) => void;
}) {
  const [row, column, rows, columns] = door.area;
  const popoverId = useId();
  const open = door.state === "open";
  const big = rows > 1;
  const last = door.last;
  return (
    <li
      className={styles["cell"]}
      style={{
        gridArea: `${row} / ${column} / span ${rows} / span ${columns}`,
        animationDelay: `calc(var(--duration-stagger-row) * ${order})`,
      }}
      data-column={column}
      data-wide={columns > 1 ? "" : undefined}
    >
      {open && column === 1 && door.release ? (
        <span className={styles["swung"]} aria-hidden="true">
          <span className={styles["swungNumber"]}>{door.number}</span>
        </span>
      ) : null}
      <Button
        variant="surface"
        ref={buttonRef}
        type="button"
        className={styles["door"]}
        data-tone={door.tone}
        data-state={door.state}
        data-big={big ? "" : undefined}
        data-last={last ? "" : undefined}
        data-knocked={knocked ? "" : undefined}
        data-lit={lit ? "" : undefined}
        aria-label={doorLabel(door)}
        aria-expanded={knocked || lit}
        aria-controls={knocked ? popoverId : undefined}
        aria-haspopup="dialog"
        onClick={onPress}
      >
        {open && door.release ? (
          <>
            <Rocket className={styles["insideRocket"]} />
            <span className={styles["openDay"]}>
              {door.weekday} {door.number} · Day {door.day}
            </span>
            <span className={styles["openInside"]}>
              {insideLine(door.release)}
            </span>
          </>
        ) : (
          <>
            <span className={styles["doorTop"]}>
              <span className={styles["doorDay"]}>
                {door.weekend ? `${door.weekday} · Off` : door.weekday}
              </span>
              {door.state === "tonight" ? (
                <span className={styles["tonight"]}>Tonight</span>
              ) : null}
              {big || last ? <Star className={styles["doorStar"]} /> : null}
            </span>
            {last ? (
              <span className={styles["lastText"]}>
                <span className={styles["lastNumber"]}>{LAST_DOOR_WORDS}</span>
                <span className={styles["lastLine"]}>
                  {open
                    ? "Open: you're an early builder"
                    : "Tuesday nights are back"}
                </span>
              </span>
            ) : (
              <span
                className={styles["doorNumber"]}
                data-month={door.number < 15 ? "" : undefined}
              >
                {door.number < 15 ? `Jan ${door.number}` : door.number}
              </span>
            )}
            {door.state === "sealed" && !last ? (
              <span className={styles["knob"]} />
            ) : null}
          </>
        )}
      </Button>
      {knocked ? (
        <>
          {!last ? (
            <span className={styles["knock"]} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          ) : null}
          <Popover id={popoverId} door={door} today={today} onClose={onClose} />
        </>
      ) : null}
    </li>
  );
}

function Popover({
  id,
  door,
  today,
  onClose,
}: {
  id: string;
  door: SeasonDoor;
  today: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  useEffect(() => {
    ref.current?.focus();
  }, []);
  if (door.last) {
    return (
      <Panel
        ref={ref}
        id={id}
        returnFocus={false}
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles["lastPopover"]}
      >
        <p id={titleId} className={styles["lastPopoverTitle"]}>
          {longWhen(door.date).replace(/^(\w{3})\w*/u, "$1")} · Tuesday nights
          are back
        </p>
        <p className={styles["lastPopoverNote"]}>
          The last door. After it, releases keep coming every week.
        </p>
        <a
          className={styles["calendarButton"]}
          href={doorCalendarPath(door)}
          download
        >
          <CalendarPlus size={14} aria-hidden />
          Add to calendar
        </a>
        <Button
          variant="surface"
          type="button"
          className={styles["srClose"]}
          onClick={onClose}
        >
          Close
        </Button>
      </Panel>
    );
  }
  if (door.weekend) {
    return (
      <Panel
        ref={ref}
        id={id}
        returnFocus={false}
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles["popover"]}
      >
        <p className={styles["popoverKicker"]}>
          <Lock size={16} aria-hidden />
          {longWhen(door.date)} · weekend
        </p>
        <p id={titleId} className={styles["popoverTitle"]}>
          Weekends off
        </p>
        <p className={styles["popoverSays"]}>{weekendNote(door.date)}</p>
        <Button
          variant="surface"
          type="button"
          className={styles["srClose"]}
          onClick={onClose}
        >
          Close
        </Button>
      </Panel>
    );
  }
  const status = door.date === today ? "opens tonight" : "still sealed";
  return (
    <Panel
      ref={ref}
      id={id}
      returnFocus={false}
      aria-labelledby={titleId}
      tabIndex={-1}
      className={styles["popover"]}
    >
      <p className={styles["popoverKicker"]}>
        <Lock size={16} aria-hidden />
        {longWhen(door.date)} · {status}
      </p>
      <p id={titleId} className={styles["popoverTitle"]}>
        Opens the day it ships
      </p>
      <p className={styles["popoverSays"]}>No title until it&rsquo;s live.</p>
      <a className={styles["nudge"]} href={doorCalendarPath(door)} download>
        <BellRinging size={15} aria-hidden />
        Nudge me when it opens
      </a>
      <p className={styles["agentOption"]}>
        Or let your agent watch buffalo://releases
      </p>
      <Button
        variant="surface"
        type="button"
        className={styles["srClose"]}
        onClick={onClose}
      >
        Close
      </Button>
    </Panel>
  );
}

function Tag({
  door,
  today,
  next,
  onNext,
  onClose,
}: {
  door: SeasonDoor;
  today: string;
  next: SeasonDoor | null;
  onNext: (number: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const { day, release } = door;
  useEffect(() => {
    ref.current?.focus();
  }, [door]);
  // Tab stays inside the tag while it is out.
  useEffect(() => {
    const trap = (event: globalThis.KeyboardEvent) => {
      const layer = ref.current;
      if (event.key !== "Tab" || !layer) {
        return;
      }
      const focusable = layer.querySelectorAll<HTMLElement>("a, button");
      const first = focusable[0];
      const lastOne = focusable[focusable.length - 1];
      const at = document.activeElement;
      if (event.shiftKey && (at === first || at === layer)) {
        event.preventDefault();
        lastOne?.focus();
      } else if (!event.shiftKey && at === lastOne) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, []);
  if (!release || day === null) {
    return null;
  }
  return (
    <>
      <div className={styles["scrim"]} aria-hidden="true" onClick={onClose} />
      {/* A Panel, not a Sheet: the tag stays inside the card so it keeps the
          card's own sizes and paper, and holds Tab itself (the trap above). */}
      <Panel
        ref={ref}
        returnFocus={false}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles["tagLayer"]}
      >
        <article className={styles["tag"]}>
          <span className={styles["tagHole"]} aria-hidden="true" />
          <span className={styles["tagString"]} aria-hidden="true" />
          <header className={styles["tagHead"]}>
            <p className={styles["tagKicker"]}>{tagKicker(door)}</p>
            <h3 id={titleId} className={styles["tagTitle"]}>
              {release.name ?? `Day ${day}`}
            </h3>
            <p className={styles["tagSub"]}>
              {tagSubline(release.items.length)}
            </p>
          </header>
          <ol className={styles["items"]}>
            {release.items.map((item, index) => {
              const [action] = item.links;
              return (
                <li
                  key={item.id}
                  className={styles["item"]}
                  id={doorItemAnchor(day, item)}
                >
                  <span
                    className={styles["itemNumber"]}
                    data-tone={ITEM_TONES[index % ITEM_TONES.length]}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div className={styles["itemText"]}>
                    <h4 className={styles["itemTitle"]}>{item.title}</h4>
                    <p className={styles["itemSays"]}>{item.says}</p>
                    <p className={styles["agentLine"]}>
                      <Rocket className={styles["agentMark"]} />
                      Your agent: {item.agents}
                    </p>
                  </div>
                  {action ? (
                    <a className={styles["itemButton"]} href={action.href}>
                      {action.label}
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {isPassDay(today) ? null : (
            <aside className={styles["optIn"]}>
              <Star className={styles["optInStar"]} />
              <div className={styles["optInText"]}>
                <p className={styles["optInTitle"]}>Be an early builder</p>
                <p className={styles["optInNote"]}>
                  Sign up before {LAST_DOOR_WORDS}. After that, new capabilities
                  reach you first.
                </p>
              </div>
              <a className={styles["countMeIn"]} href={SEASON_JOIN_PATH}>
                Count me in
              </a>
            </aside>
          )}
        </article>
        <div className={styles["tagFooter"]}>
          {next ? (
            <Button
              variant="surface"
              type="button"
              className={styles["nextDoor"]}
              onClick={() => onNext(next.number)}
            >
              {nextDoorLine(next, today)}
              <ArrowRight size={16} aria-hidden />
            </Button>
          ) : null}
          <Button
            variant="surface"
            type="button"
            className={styles["back"]}
            onClick={onClose}
          >
            Back to the calendar
          </Button>
        </div>
      </Panel>
    </>
  );
}
