// What a person typed in the Projects command field (⌘K or /), mapped to one
// action by fixed rules (docs/product.md, 12/14): no model reads it, nothing
// is guessed beyond matching a project's name. Pure, so tests hold it.

export interface IntentProject {
  readonly id: string;
  readonly name: string;
  /** On the back burner (status paused). */
  readonly backBurner: boolean;
}

/** The services a person connects with a key on Sources. */
export const KEY_SERVICES = ["stripe", "plausible"] as const;
export type KeyService = (typeof KEY_SERVICES)[number];

export type Intent =
  | { readonly kind: "filter"; readonly text: string }
  | { readonly kind: "quiet"; readonly days: number }
  | { readonly kind: "moving" }
  | {
      readonly kind: "connect";
      readonly service: KeyService;
      readonly project: IntentProject;
    }
  | {
      readonly kind: "backBurner";
      readonly project: IntentProject;
      readonly on: boolean;
    }
  | { readonly kind: "open"; readonly project: IntentProject }
  | { readonly kind: "peek"; readonly project: IntentProject }
  | { readonly kind: "add"; readonly text: string };

export interface Suggestion {
  readonly intent: Intent;
  /** What it does, in the person's words: "Connect Stripe to RodentRadar". */
  readonly label: string;
}

const SERVICE_NAMES: Readonly<Record<KeyService, string>> = {
  stripe: "Stripe",
  plausible: "Plausible",
};

/** Lowercase words, punctuation dropped: "RodentRadar-rat index" → "rodentradar rat index". */
export function words(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * How well typed words name a project, 0 when they don't: the whole name,
 * then the name run together ("rodentradar" in "RodentRadar rat index"),
 * then every typed word starting one of its words.
 */
export function nameScore(typed: string, name: string): number {
  const t = words(typed);
  const n = words(name);
  if (!t) {
    return 0;
  }
  if (t === n) {
    return 100;
  }
  const tight = t.replace(/ /g, "");
  const nameTight = n.replace(/ /g, "");
  if (nameTight.startsWith(tight)) {
    return 80;
  }
  if (nameTight.includes(tight) && tight.length >= 3) {
    return 60;
  }
  const nameWords = n.split(" ");
  if (t.split(" ").every((w) => nameWords.some((nw) => nw.startsWith(w)))) {
    return 40;
  }
  return 0;
}

/** The project these words name best; the first listed wins a tie. */
export function matchProject(
  typed: string,
  projects: readonly IntentProject[],
): IntentProject | null {
  let best: IntentProject | null = null;
  let top = 0;
  for (const project of projects) {
    const score = nameScore(typed, project.name);
    if (score > top) {
      best = project;
      top = score;
    }
  }
  return best;
}

const QUIET =
  /^(?:show )?quiet(?: (?:over|for|more than|past|at least))?(?: (\d{1,3}))?(?: ?(?:d|days?))?(?: or more)?$/u;
const MOVING = /^(?:show )?(?:moving|active)(?: this week)?$/u;
const CONNECT_TO =
  /^(?:connect|add|link) (stripe|plausible) (?:to|for|on) (.+)$/u;
const CONNECT_WITH = /^(?:connect|link) (.+?) (?:to|with) (stripe|plausible)$/u;
const BURNER_ON =
  /^(?:back ?burner|put on (?:the )?back ?burner|pause|shelve) (.+)$/u;
const BURNER_OFF =
  /^(?:bring back|unpause|resume|take off (?:the )?back ?burner) (.+)$/u;
const OPEN = /^(?:open|go to) (.+)$/u;
const PEEK = /^(?:peek|look at|show) (.+)$/u;
const ADD = /^(?:add|new|start) (.+)$/u;

/**
 * Every action the typed words map to, best first. Enter runs the first.
 * Plain words that name no action filter the rows by name.
 */
export function suggest(
  typed: string,
  projects: readonly IntentProject[],
): readonly Suggestion[] {
  const said = words(typed);
  if (!said) {
    return [];
  }
  const out: Suggestion[] = [];
  const quiet = QUIET.exec(said);
  if (quiet) {
    const days = Number(quiet[1] ?? 14);
    out.push({
      intent: { kind: "quiet", days },
      label: `Show projects quiet ${days} days or more`,
    });
  }
  if (MOVING.test(said)) {
    out.push({
      intent: { kind: "moving" },
      label: "Show projects moving this week",
    });
  }
  const to = CONNECT_TO.exec(said);
  const withService = CONNECT_WITH.exec(said);
  const connect = to
    ? { service: to[1] as KeyService, name: to[2]! }
    : withService
      ? { service: withService[2] as KeyService, name: withService[1]! }
      : null;
  if (connect) {
    const project = matchProject(
      connect.name,
      projects.filter((p) => !p.backBurner),
    );
    if (project) {
      out.push({
        intent: { kind: "connect", service: connect.service, project },
        label: `Connect ${SERVICE_NAMES[connect.service]} to ${project.name}`,
      });
    }
  }
  const on = BURNER_ON.exec(said);
  if (on) {
    const project = matchProject(
      on[1]!,
      projects.filter((p) => !p.backBurner),
    );
    if (project) {
      out.push({
        intent: { kind: "backBurner", project, on: true },
        label: `Move ${project.name} to the back burner`,
      });
    }
  }
  const off = BURNER_OFF.exec(said);
  if (off) {
    const project = matchProject(
      off[1]!,
      projects.filter((p) => p.backBurner),
    );
    if (project) {
      out.push({
        intent: { kind: "backBurner", project, on: false },
        label: `Bring ${project.name} back from the back burner`,
      });
    }
  }
  const open = OPEN.exec(said);
  const peek = PEEK.exec(said);
  for (const [match, kind] of [
    [peek, "peek"],
    [open, "open"],
  ] as const) {
    const project = match
      ? matchProject(
          match[1]!,
          projects.filter((p) => !p.backBurner),
        )
      : null;
    if (project) {
      out.push({
        intent: { kind, project },
        label: `${kind === "peek" ? "Peek at" : "Open"} ${project.name}`,
      });
    }
  }
  const add = ADD.exec(said);
  if (add) {
    out.push({
      intent: { kind: "add", text: typed.trim().replace(/^\S+\s+/u, "") },
      label: `Add “${typed.trim().replace(/^\S+\s+/u, "")}” as a project`,
    });
  }
  if (!out.length) {
    const project = matchProject(
      said,
      projects.filter((p) => !p.backBurner),
    );
    out.push({
      intent: { kind: "filter", text: typed.trim() },
      label: `Show projects named “${typed.trim()}”`,
    });
    if (project) {
      out.push({
        intent: { kind: "peek", project },
        label: `Peek at ${project.name}`,
      });
    }
  }
  return out;
}
