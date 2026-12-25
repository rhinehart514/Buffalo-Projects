"use client";

import {
  SeasonHost,
  SeasonSidebarItem,
  useSeasonReplacesNew,
} from "./season/SeasonHost";
import { SidebarShipped } from "./whatsNew/WhatsNew";

/*
 * What the site's shell shows of releases. The shell mounts these two and
 * knows nothing about a season, so one can end without a change there.
 */

/** The shipped-daily rows. `onOpen` runs as a row opens what it opens. */
export function ReleasesRail({
  onOpen,
}: {
  onOpen?: (() => void) | undefined;
}) {
  return (
    <SidebarShipped
      extra={<SeasonSidebarItem onOpen={onOpen} />}
      hideNew={useSeasonReplacesNew()}
      onOpen={onOpen}
    />
  );
}

/** What the rows open, and the pop-up that greets a new ship day. */
export function ReleasesHost({
  greet,
}: {
  /** Whether the pop-up may open by itself on this page. */
  greet: boolean;
}) {
  return <SeasonHost greet={greet} />;
}
