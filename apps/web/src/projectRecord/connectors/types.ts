import type {
  EventInput,
  KeyConnector,
  SignInConnector,
  SourceConnector,
} from "@buffalo/schema";

/** What reading needs from the outside world; tests pass their own. */
export interface ConnectorDeps {
  readonly fetch?: typeof fetch;
  /** Waits between tries when a service says its answer isn't ready. */
  readonly wait?: (ms: number) => Promise<void>;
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
  /**
   * Set by a source that gives totals and may change one later (a refund):
   * every clientId this read asked about, so a total that moved is corrected
   * and one that is gone goes, instead of the first figure standing for good.
   */
  readonly covers?: readonly string[];
}

/** What every source read with something its owner gave it can do. */
export interface SourceReader {
  readonly connector: SourceConnector;
  readonly name: string;
  /** What it fills in a project's table, in the charts' words. */
  readonly fills: readonly string[];
  readonly read: (
    key: string,
    site: string | null,
    cursor: ReadCursor,
    now: Date,
    deps: ConnectorDeps,
  ) => Promise<ConnectorRead>;
}

/** A source connected by signing in at the service: what we hold runs out. */
export interface SignInConnectorDef extends SourceReader {
  readonly connector: SignInConnector;
  /** One line on what saying yes there lets us read. */
  readonly howTo: string;
  /** What to hold instead when it is due, or null while it still stands. */
  readonly renew: (
    key: string,
    now: Date,
    deps: ConnectorDeps,
  ) => Promise<string | null>;
  /**
   * End what we hold at the service itself. `whole` ends the person's yes;
   * without it only this one token stops. Throws when the service didn't.
   */
  readonly end: (
    key: string,
    whole: boolean,
    deps: ConnectorDeps,
  ) => Promise<void>;
}

export interface KeyConnectorDef extends SourceReader {
  readonly connector: KeyConnector;
  /** One line on which key to make, for a builder who has never made one. */
  readonly howTo: string;
  readonly needsSite: boolean;
  /** Checks the key reads and is read-only; returns the one thing it names. */
  readonly identify: (
    key: string,
    site: string | null,
    deps: ConnectorDeps,
  ) => Promise<{ readonly ref: string; readonly label: string }>;
}

/** Twelve weeks back on the first read: the window every chart shares. */
export const FIRST_READ_DAYS = 84;
const TIMEOUT_MS = 15_000;

export function moneyWords(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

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
