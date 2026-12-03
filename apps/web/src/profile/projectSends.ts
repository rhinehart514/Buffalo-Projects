// Who a project went to, one line each: when it was sent, whether they opened
// it, and the link that is theirs. Pure: read from the row the profile
// composed, so nothing here is counted twice or invented.

import { ANYONE, person, type PersonRef } from "./modelShared";
import type { ProjectRow } from "./tableModel";

export interface ProjectSend {
  readonly key: string;
  readonly person: PersonRef;
  /** "Nov 15", as the record says it was sent; null for the general link. */
  readonly sent: string | null;
  readonly opens: number;
  /** The instant of their latest open. */
  readonly lastOpen: string | null;
  /** True when that was within the hour. */
  readonly fresh: boolean;
  /** The exchange whose link can be copied again, while it still opens. */
  readonly link: string | null;
}

const SENT_TO = /, sent to (.+)$/;
const SENT_ON = /· sent ([A-Z][a-z]{2} \d{1,2})/;

/**
 * Everyone the project was sent to, with who opened it first (latest open
 * first), then the ones it waits on. The general link shows only once
 * someone opened it through it.
 */
export function projectSends(
  row: Pick<ProjectRow, "openers" | "waiting" | "sharedLines">,
): ProjectSend[] {
  const sends: ProjectSend[] = [];
  const covered = new Set<string>();
  for (const line of row.sharedLines) {
    const name = SENT_TO.exec(line.lead)?.[1];
    if (!name || name === ANYONE) {
      continue;
    }
    const opener = row.openers.find((item) => item.exchangeId === line.id);
    const waiting = row.waiting.find((item) => item.name === name);
    covered.add(line.id);
    sends.push({
      key: line.id,
      person: opener?.person ?? waiting ?? person(name, undefined),
      sent: SENT_ON.exec(line.detail ?? "")?.[1] ?? null,
      opens: opener?.opens ?? 0,
      lastOpen: opener?.at ?? null,
      fresh: opener?.fresh ?? false,
      link: line.linkFor ?? null,
    });
  }
  for (const opener of row.openers) {
    if (covered.has(opener.exchangeId)) {
      continue;
    }
    sends.push({
      key: opener.exchangeId,
      person: opener.person,
      sent: null,
      opens: opener.opens,
      lastOpen: opener.at,
      fresh: opener.fresh,
      link: null,
    });
  }
  return sends.sort(
    (a, b) =>
      Number(Boolean(b.lastOpen)) - Number(Boolean(a.lastOpen)) ||
      (b.lastOpen ?? "").localeCompare(a.lastOpen ?? ""),
  );
}
