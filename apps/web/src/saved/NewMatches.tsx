"use client";

import { type PointerEvent, useCallback, useRef, useState } from "react";

import styles from "./Saved.module.css";
import { dayWord } from "./words";

import { Link } from "@/components/common/Link";
import { SectionHead } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Freshness } from "@/components/ui/Freshness";
import { BookmarkSimple, X } from "@/icons";
import { savedIdOf } from "@/next-steps/savedId";
import type { WeekApi } from "@/profile/week/weekApi";
import type { WeekRow, WeekSearch } from "@/week/contracts";

/** How far a row travels before letting go acts on it. */
const SWIPE_ACT_PX = 96;

const failed = (text: string) =>
  say({ look: "toast", tone: "failed", text, irreversible: true });

/** What a row's bookmark saves: the job or event on it, else its map item. */
const savedAs = (row: WeekRow) => savedIdOf(row.path) ?? row.itemId;

/**
 * Each saved search's last two weeks, newest first, with what is new since
 * the person last looked marked. Save a row, or say it isn't for you and it
 * stays gone.
 */
export function NewMatches({
  api,
  searches,
  sinceAt,
  saved,
  onSave,
  now,
}: {
  api: WeekApi;
  searches: readonly WeekSearch[];
  /** When they last looked, in ms: rows first seen later are new. */
  sinceAt: number;
  saved: ReadonlySet<string>;
  onSave: (id: string, title: string) => void;
  now: number;
}) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const hide = useCallback(
    async (row: WeekRow) => {
      const show = () =>
        setHidden((current) => {
          const next = new Set(current);
          next.delete(row.key);
          return next;
        });
      setHidden((current) => new Set(current).add(row.key));
      try {
        await api.change({ action: "hide", key: row.key });
      } catch {
        show();
        failed("Couldn’t hide that. Try again.");
        return;
      }
      say({
        look: "toast",
        tone: "done",
        text: `${row.title}: not for you. It won’t come back.`,
        undo: () => {
          show();
          void api
            .change({ action: "unhide", key: row.key })
            .catch(() => failed("Couldn’t bring it back. Try again."));
        },
      });
    },
    [api],
  );

  return searches.map((search) => {
    const rows = search.rows.filter((row) => !hidden.has(row.key));
    const isNew = (row: WeekRow) => Date.parse(row.firstSeenAt) > sinceAt;
    const fresh = rows.filter(isNew).length;
    const id = `saved-search-${search.id}`;
    return (
      <section
        key={search.id}
        className={styles["section"]}
        aria-labelledby={id}
      >
        <SectionHead
          id={id}
          title={search.query}
          aside={fresh ? `${fresh.toLocaleString("en-US")} new` : null}
        />
        {rows.length ? (
          <ul className={styles["rows"]}>
            {rows.map((row) => (
              <SwipeRow
                key={row.key}
                row={row}
                fresh={isNew(row)}
                saved={saved.has(savedAs(row))}
                now={now}
                onSave={() => onSave(savedAs(row), row.title)}
                onHide={() => void hide(row)}
              />
            ))}
          </ul>
        ) : (
          <p className={styles["quiet"]}>Nothing new in the last two weeks.</p>
        )}
      </section>
    );
  });
}

interface Drag {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  axis: "x" | "y" | null;
}

/**
 * One new match. Swipe right (or press the bookmark) to save it, left (or
 * press the cross) for "not for me". The row follows the finger; let go
 * past the line and it acts, short of it and it settles back.
 */
function SwipeRow({
  row,
  fresh,
  saved,
  now,
  onSave,
  onHide,
}: {
  row: WeekRow;
  fresh: boolean;
  saved: boolean;
  now: number;
  onSave: () => void;
  onHide: () => void;
}) {
  const [dx, setDx] = useState(0);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) {
      return;
    }
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      axis: null,
    };
    moved.current = false;
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const at = drag.current;
    if (!at || at.id !== event.pointerId) {
      return;
    }
    const x = event.clientX - at.x;
    const y = event.clientY - at.y;
    if (at.axis === null) {
      if (Math.abs(x) < 8 && Math.abs(y) < 8) {
        return;
      }
      at.axis = Math.abs(x) > Math.abs(y) ? "x" : "y";
      if (at.axis === "x") {
        // Keeps the drag when the finger leaves the row; a pointer the
        // browser no longer tracks can't be captured, and the drag goes on.
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* not capturable */
        }
      }
    }
    if (at.axis === "x") {
      moved.current = true;
      setDx(Math.max(-160, Math.min(160, x)));
    }
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const at = drag.current;
    drag.current = null;
    if (!at || at.id !== event.pointerId || at.axis !== "x") {
      return;
    }
    if (dx >= SWIPE_ACT_PX) {
      onSave();
    } else if (dx <= -SWIPE_ACT_PX) {
      onHide();
    }
    setDx(0);
  };

  const side = dx > 0 ? "save" : dx < 0 ? "hide" : null;
  const armed = Math.abs(dx) >= SWIPE_ACT_PX;
  return (
    <li className={styles["swipe"]} data-side={side ?? undefined}>
      <div
        className={styles["under"]}
        aria-hidden
        data-armed={armed ? "" : undefined}
      >
        <span>
          <BookmarkSimple />
          {saved ? "Unsave" : "Save"}
        </span>
        <span>
          Not for me
          <X />
        </span>
      </div>
      <div
        className={styles["row"]}
        style={dx ? { transform: `translateX(${dx}px)` } : undefined}
        data-dragging={dx ? "" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null;
          setDx(0);
        }}
        onClickCapture={(event) => {
          if (moved.current) {
            event.preventDefault();
            event.stopPropagation();
            moved.current = false;
          }
        }}
      >
        <span className={styles["mark"]}>
          {fresh ? (
            <Freshness state="new" size="sm" label="New since you looked" />
          ) : null}
        </span>
        <div className={styles["text"]}>
          <Link href={row.path} className={styles["title"]} draggable={false}>
            {row.title}
          </Link>
          <span className={styles["meta"]}>
            {[row.organization, ...row.details].join(" · ")}
          </span>
        </div>
        <span className={styles["when"]}>{dayWord(row.firstSeenAt, now)}</span>
        <div className={styles["actions"]}>
          <Button
            size="icon"
            variant="ghost"
            aria-pressed={saved}
            aria-label={
              saved ? `Remove ${row.title} from Saved` : `Save ${row.title}`
            }
            onClick={onSave}
          >
            <BookmarkSimple weight={saved ? "fill" : "regular"} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Not for me: ${row.title}`}
            onClick={onHide}
          >
            <X />
          </Button>
        </div>
      </div>
    </li>
  );
}
