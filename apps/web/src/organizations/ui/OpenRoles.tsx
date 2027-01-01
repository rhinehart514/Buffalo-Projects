"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";

import {
  rolesSentence,
  type OpenRole,
  type OpenRolesRead,
} from "../openRolesRead";

import styles from "./OpenRoles.module.css";
import { RoleSheet } from "./RoleSheet";

import { Button } from "@/components/ui/Button";
import { shortPay } from "@/jobs/shortPay";
import { formatBuffaloDate } from "@/time/buffaloDate";

const ROWS_SHOWN = 30;

/**
 * Where a role is, without the country every Buffalo listing repeats:
 * "Buffalo, NY, USA; Chicago, IL, USA" reads "Buffalo, NY; Chicago, IL", and
 * "Depew, NY, US, 14043" reads "Depew, NY".
 */
export function placeLabel(place: string): string {
  return place.replace(
    /,\s*(?:USA|US|United States)(?:,\s*\d{5})?(?=\s*(?:;|$))/gu,
    "",
  );
}

/** The day a posting says it went up, as /jobs rows write it ("Dec 20"). */
const postedLabel = (role: OpenRole): string =>
  role.postedAt
    ? formatBuffaloDate(role.postedAt, { month: "short", year: undefined })
    : "—";

/** A record id as an id attribute: no whitespace. */
const rowId = (role: OpenRole): string => role.id.replace(/\s+/gu, "_");

/** Newest posting first; one that gives no date goes by how long we have seen it. */
function newestFirst(left: OpenRole, right: OpenRole): number {
  return (
    (right.postedAt ?? "").localeCompare(left.postedAt ?? "") ||
    (left.days ?? Infinity) - (right.days ?? Infinity) ||
    left.title.localeCompare(right.title)
  );
}

/**
 * An employer's open roles, newest first: what, where, pay and when it was
 * posted. Press a row for the role itself, beside the list.
 */
export function OpenRoles({
  read,
  moreHref = null,
}: {
  readonly read: OpenRolesRead;
  /** The employer's jobs page, for pay and locations across every opening. */
  readonly moreHref?: string | null;
}) {
  const ids = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shown, setShown] = useState(ROWS_SHOWN);
  const opener = useRef<HTMLElement | null>(null);
  const rows = useMemo(() => [...read.roles].sort(newestFirst), [read.roles]);
  const selected = read.roles.find((role) => role.id === selectedId) ?? null;

  const choose = useCallback((role: OpenRole, from: HTMLElement | null) => {
    opener.current = from;
    setSelectedId(role.id);
  }, []);
  const close = useCallback(() => {
    setSelectedId(null);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (selectedId === null) {
      return;
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedId, close]);

  const listed = rows.slice(0, shown);

  return (
    <section className={styles["board"]} aria-labelledby="organization-jobs">
      <h2 id="organization-jobs" className={styles["sentence"]}>
        {rolesSentence(read)}
      </h2>

      <ol className={styles["list"]}>
        {listed.map((role) => (
          <li key={role.id}>
            <a
              className={styles["row"]}
              href={role.href}
              aria-labelledby={`${ids}-${rowId(role)}-title`}
              aria-describedby={`${ids}-${rowId(role)}-detail`}
              data-selected={role.id === selectedId || undefined}
              aria-haspopup="dialog"
              onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                // A plain click opens the sheet; a new-tab click still reaches the posting.
                if (
                  event.button === 0 &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey
                ) {
                  event.preventDefault();
                  choose(role, event.currentTarget);
                }
              }}
            >
              <span
                id={`${ids}-${rowId(role)}-title`}
                className={styles["title"]}
              >
                {role.title}
              </span>
              <span id={`${ids}-${rowId(role)}-detail`} hidden>
                {[
                  role.place,
                  role.pay,
                  role.said,
                  role.postedAt ? `Posted ${postedLabel(role)}` : null,
                ]
                  .filter(Boolean)
                  .join(". ")}
              </span>
              <span className={styles["place"]}>{placeLabel(role.place)}</span>
              {role.said ? (
                <span className={styles["said"]}>{role.said}</span>
              ) : null}
              <span className={styles["pay"]}>
                {role.pay ? shortPay(role.pay) : null}
              </span>
              <span className={styles["age"]}>{postedLabel(role)}</span>
            </a>
          </li>
        ))}
      </ol>
      <div className={styles["after"]}>
        {rows.length > shown ? (
          <Button
            variant="surface"
            className={styles["quiet"]}
            onClick={() => setShown(rows.length)}
          >
            Show {(rows.length - shown).toLocaleString("en-US")} more
          </Button>
        ) : null}
        {moreHref ? (
          <a className={styles["more"]} href={moreHref}>
            Pay and locations for jobs at {read.organizationName}
          </a>
        ) : null}
      </div>

      {selected ? (
        <RoleSheet
          key={selected.id}
          role={selected}
          read={read}
          onClose={close}
        />
      ) : null}
    </section>
  );
}
