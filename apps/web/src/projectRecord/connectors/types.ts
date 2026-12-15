import type { EventInput, KeyConnector } from "@buffalo/schema";

/** What reading needs from the outside world; tests pass their own. */
export interface ConnectorDeps {
  readonly fetch?: typeof fetch;
}

/** Where the last read left off, kept beside the sealed key. */
export type ReadCursor = Readonly<Record<string, string | number>>;

/** A source's state as the person sees it. */
export type ReadState = "reading" | "failing" | "reconnect" | "waiting";

/**
 * A read that didn't go through, with the plain reason a builder reads.
 * reconnect means the key itself stopped working; failing may pass.
 */
export class SourceReadFailed extends Error {
  constructor(
    readonly state: "failing" | "reconnect",
    readonly reason: string,
  ) {
    super(reason);
    this.name = "SourceReadFailed";
  }
}

/** A key that was refused before anything was stored, with what to do instead. */
export class KeyRefused extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "KeyRefused";
  }
}

export interface ConnectorRead {
  /** Events the source itself stands behind; the caller adds sourceId. */
  readonly inputs: readonly EventInput[];
  readonly cursor: ReadCursor;
}

export interface KeyConnectorDef {
  readonly connector: KeyConnector;
  readonly name: string;
  /** What it fills in a project's table, in the charts' words. */
  readonly fills: readonly string[];
  /** One line on which key to make, for a builder who has never made one. */
  readonly howTo: string;
  readonly needsSite: boolean;
  /** Checks the key reads and is read-only; returns the one thing it names. */
  readonly identify: (
    key: string,
    site: string | null,
    deps: ConnectorDeps,
  ) => Promise<{ readonly ref: string; readonly label: string }>;
  readonly read: (
    key: string,
    site: string | null,
    cursor: ReadCursor,
    now: Date,
    deps: ConnectorDeps,
  ) => Promise<ConnectorRead>;
}

/** Twelve weeks back on the first read: the window every chart shares. */
export const FIRST_READ_DAYS = 84;
const TIMEOUT_MS = 15_000;

export async function fetchJson(
  deps: ConnectorDeps,
  url: string,
  init: RequestInit,
  name: string,
): Promise<{ status: number; body: unknown }> {
  const run = deps.fetch ?? fetch;
  let response: Response;
  try {
    response = await run(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new SourceReadFailed(
      "failing",
      `${name} didn't answer. We'll try again tonight.`,
    );
  }
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

/** The Buffalo calendar day, yyyy-mm-dd. */
export function buffaloDay(instant: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}
