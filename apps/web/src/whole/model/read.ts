/** Plain words to a Thing. `read` needs no AI; `readWithClaude` sharpens it, and every id and value it returns is checked. */
import type { Card, Data, Thing, Track, You } from "../contract";

import { cap, clip, esc, isoOf } from "./data";

import { readRequest } from "@/intent/read";
import { amount, plainWords } from "@/intent/said";
import { normalize } from "@/intent/words";
import { madeIn, negated, saysRole, wantsWork, workIn } from "@/intent/work";

/** An hourly wage they named, from an hour's pay or a year's. */
function pay(t: string): number | undefined {
  const said = amount(plainWords(t));
  if (!said || (said.unit === "hour" && said.n < 10)) {
    return undefined;
  }
  const v = said.n > 1000 ? Math.floor((said.n / 2080) * 100) / 100 : said.n;
  return v >= 10 && v <= 150 ? v : undefined;
}
const years0 = (t: string) =>
  /\b\d{1,2}\+? ?(?:years?|yrs?) (?:of |in |as )/.test(t);
export function parse(data: Data, text: string): { track: Track; you: You } {
  const t = normalize(text),
    wage = pay(t),
    { topics: made, makes, goods, tech, own } = madeIn(t),
    topics = new Set(made),
    named = workIn(t);
  // "solar e-ink sign" is a made thing; "camera" is not photography.
  if (/\bsign\b/.test(t) && topics.has("hardware")) {
    topics.add("manufacturing");
  }
  if (
    own ||
    /\b(my|own) (shop|business)\b|\bbusiness\b|\bcompany\b|\bclients?\b/.test(t)
  ) {
    topics.add("business");
  }

  const role = saysRole(t);
  let track: Track;
  if (
    wantsWork(t, wage !== undefined) ||
    readRequest(text, { today: data.today, towns: data.towns }).want === "job"
  ) {
    track = "work";
  } else if (goods && !(tech && topics.has("software"))) {
    track = "sell";
  } else if (tech) {
    track = "make";
  } else if (
    /\bsell|\bshop\b|\bmarkets?\b|\bmake .{0,20}(money|extra)|side hustle/.test(
      t,
    ) &&
    !/\bidea\b/.test(t)
  ) {
    track = "sell";
    topics.add("goods");
  } else {
    track = "idea";
  }
  if (track === "work" && (own || topics.has("business") || goods)) {
    topics.add("business");
  }
  if (track === "work" && !own && !/\bmy own\b|\bbusiness\b/.test(t)) {
    topics.delete("business");
  }
  if (
    track === "idea" &&
    /\bidea\b|don'?t know|not sure|something|someday/.test(t)
  ) {
    topics.add("startup");
  }

  if (/\beast side\b/.test(t)) {
    topics.add("eastside");
  }
  if (
    /\b(mwbe|wbe|mbe|minority[- ]owned|woman[- ]owned|women[- ]owned)\b/.test(t)
  ) {
    topics.add("mwbe");
  }
  if (/\bcontract(s|ing)\b/.test(t)) {
    topics.add("contracts");
  }
  if (
    /\b(expand|second location|grow my|more equipment|hire)/.test(t) &&
    track !== "work"
  ) {
    topics.add("expand");
  }

  const you: You = {};
  const towns: string[] = data["towns"];
  const town = [...towns]
    .sort((a, b) => b.length - a.length)
    .find(
      (x) =>
        !/^buffalo$/i.test(x) &&
        new RegExp(`\\b${esc(x.toLowerCase())}\\b`).test(t),
    );
  if (town) {
    you.town = town;
  }
  if (
    negated(t, "(?:a )?(?:car|vehicle|ride)|drive|driving") ||
    /\b(take|ride) the bus\b|\bnftar?\b/.test(t)
  ) {
    topics.add("nocar");
  }
  if (track === "work") {
    if (wage !== undefined) {
      you.min = wage;
    }
    if (
      negated(t, "(?:college |a )*(?:degree|bachelor'?s?|college)") ||
      /\bged\b|high school (only|diploma)|didn'?t (go to|finish) college/.test(
        t,
      )
    ) {
      you.degree = false;
    } else if (
      /\b(have|got|with|finished|earned|hold) (a |an |my )?([a-z]+ )?(degree|bachelor'?s?|master'?s?|associate'?s?)\b|\bcollege grad/.test(
        t,
      )
    ) {
      you.degree = true;
    }
    const years = /\b(\d{1,2})\+?\s*(?:years?|yrs?)\b(?!\s*old)/.exec(t);
    if (negated(t, "(?:work |prior )*experience") || /\bfirst job\b/.test(t)) {
      you.years = 0;
    } else if (years) {
      you.years = Number(years[1]);
    }
    const lic = new Set<string>();
    const holds = (name: string) =>
      new RegExp(`\\b${name}\\b`).test(t) &&
      !negated(t, name) &&
      !new RegExp(
        `\\b(become|to be|get(ting)?|earn|study(ing)? for|want|toward)( (a|an|my|the))? ${name}\\b`,
      ).test(t);
    if (holds("cdl")) {
      lic.add("cdl");
      lic.add("drivers_license");
    }
    if (
      !topics.has("nocar") &&
      !negated(t, "(?:drivers?'? ?)?licen[cs]e") &&
      /driver'?s? licen[cs]e|\bi can drive\b|\b(have|got) a (car|licen[cs]e)\b/.test(
        t,
      )
    ) {
      lic.add("drivers_license");
    }
    for (const l of ["cna", "lpn", "rn", "bls", "cpr"]) {
      if (holds(l)) {
        lic.add(l);
      }
    }
    if (
      /\bcertified nursing assistant\b|\b(i'?m|i am|am|as|work as) (a |an )?(nursing assistant|nurse'?s? aide)\b/.test(
        t,
      )
    ) {
      lic.add("cna");
    }
    if (lic.size) {
      you.lic = [...lic];
    }
    if (
      !negated(t, "nights?|night shifts?|evenings?") &&
      /\b(nights?|overnights?|night shift|evenings?|third shift|3rd shift)\b/.test(
        t,
      )
    ) {
      you.night = true;
    }
    if (/part[- ]time/.test(t)) {
      you.type = "part_time";
    } else if (/full[- ]time/.test(t)) {
      you.type = "full_time";
    }
    const goal =
      /\b(?:become|to be|want to be|going to be|study(?:ing)? to be|train(?:ing)? to be|hope to be)\s+(?:a |an )?(rn|registered nurse|nurse|lpn)\b/.exec(
        t,
      );
    if (goal) {
      topics.add(goal[1] === "lpn" ? "goal:lpn" : "goal:rn");
    }
    if (/\b(school|tuition|classes|training|study)\b/.test(t)) {
      topics.add("school");
    }
    if (named) {
      you.words = [...named.work.words];
    }
  }
  if (role || years0(t) || (/\blaid[- ]?off\b/.test(t) && named)) {
    topics.add("trained");
  }
  if (
    you.lic?.includes("cna") ||
    (role && /\b(cna|nursing assistant)\b/.test(t))
  ) {
    topics.add("has:cna");
  }
  if (
    track === "idea" &&
    /don'?t know|no idea|not sure what|do something|anything/.test(t) &&
    !/\b(have|got|had) (an|this|a) (idea|[a-z]+ idea)\b/.test(t)
  ) {
    topics.add("open");
  }
  if (makes.length) {
    you.makes = [...new Set(makes)];
  }
  if (topics.size) {
    you.topics = [...topics];
  }
  return { track, you };
}

/* ---------- where they already are, only from what they said ---------- */
export function reached(track: Track, text: string): number {
  const t = normalize(text),
    no =
      /\b(want to|would like to|hope to|going to|how (do|can|to)|could|help me|ready to|trying to|start(ing)? to) (be )?(sell|selling)\b/.test(
        t,
      );
  const buys =
    /\b(already (sell|selling|sold)|been selling|i('ve| have) sold|sold (a few|some|\d+)|(i|we) (sell|do sell)|and sell(s|ing)? (it |them |some )?(to|on|at|online)|my customers|(have|got) (some |a few |\d+ )?(regulars|customers|buyers)|sell more|sells out)\b/.test(
      t,
    );
  if (track === "sell") {
    return /\bregulars|repeat customers|keep coming back\b/.test(t)
      ? 3
      : buys && (!no || /\balready|been selling|sold\b/.test(t))
        ? 2
        : 0;
  }
  if (track === "make") {
    return /\bpaying (customers|users)|people pay|\bmrr\b/.test(t)
      ? 4
      : /\b(\d+|some|a few|have|our|my|first) (active |beta )?users\b/.test(t)
        ? 3
        : /\b(launched|is live|went live|on the app store|just shipped)\b/.test(
              t,
            )
          ? 2
          : /\b(i'm|i am|we're|we are|been|started) (already )?(building|making|coding|working on)\b|\b(built|have) (a|the|my) (prototype|demo|working|rough)|\bprototype\b/.test(
                t,
              ) || /^(building|coding|making) /.test(t)
            ? 1
            : 0;
  }
  if (track === "work") {
    return /\b(have|got|had) (an |my )?(second |first )?interview\b/.test(t)
      ? 2
      : /\b(i('ve| have)? applied|sent (out )?(my )?(resumes?|applications))\b/.test(
            t,
          )
        ? 1
        : 0;
  }
  return 0;
}

/** "an app for tutors" is for tutors. Only a plain plural, never guessed. */
const audience = (text: string): string => {
  const m =
    /\bfor (?:local |busy |small |new |other |buffalo )?((?:[a-z]+ )?[a-z]{3,}s)\b/.exec(
      normalize(text),
    );
  return m &&
    !/\b(kids|sales|doors|parts|years|months|weeks|days|hours|this|us|taxes|ideas|loads|things|needs|parties|weddings|yourself)\b/.test(
      m[1]!,
    )
    ? m[1]!
    : "";
};

/* ---------- the person's own first moves ---------- */
const parsedService = (text: string) =>
  madeIn(normalize(text)).topics.has("service");
type Move = [string, string, string, Card["ready"]];
export function starters(
  track: Track,
  text = "",
  at = 0,
  open = false,
): Card[] {
  const service = parsedService(text),
    who = audience(text),
    note = { does: "send" as const, label: "Draft a short note" },
    done = { does: "do" as const, label: "Done" };
  const list: Move[] =
    track === "make"
      ? [
          who
            ? [
                "show",
                at >= 1
                  ? `Watch three ${who} use it`
                  : `Ask three ${who} how they do it now`,
                `You said it is for ${who}`,
                note,
              ]
            : [
                "show",
                at >= 1
                  ? "Watch one person use it"
                  : "Show it to one person who would use it",
                "One real reaction beats a month of building alone",
                note,
              ],
          at >= 3
            ? [
                "price",
                "Ask one of them to pay for it",
                "A real price and a real answer",
                note,
              ]
            : [
                "one-page",
                "Write what it does in three lines",
                "You will need these words everywhere",
                { does: "claude", label: "Help me write it" },
              ],
        ]
      : track === "sell"
        ? [
            at >= 2
              ? [
                  "again",
                  "Ask your last buyer what they would buy again",
                  "They already paid you once",
                  note,
                ]
              : [
                  "ask",
                  service
                    ? "Get one person to pay you once"
                    : "Ask one person to buy one",
                  "A real price and a real answer",
                  done,
                ],
            [
              "price",
              service
                ? "Work out what an hour of it is worth"
                : "Add up what one costs you to make",
              "So you know the lowest price you can take",
              done,
            ],
          ]
        : track === "work"
          ? [
              [
                "resume",
                "Write down the last three things you did at work",
                "Every application asks for these",
                { does: "claude", label: "Help me write it" },
              ],
              [
                "vouch",
                "Ask one person to vouch for you",
                "Have a name ready before you are asked",
                note,
              ],
            ]
          : open
            ? [
                [
                  "notice",
                  "Write down one thing that bugged you this week",
                  "It does not have to be a good idea",
                  done,
                ],
                [
                  "good-at",
                  "Ask a friend what people come to you for",
                  "They may see it before you do",
                  note,
                ],
              ]
            : [
                [
                  "tell",
                  "Tell one person what you have in mind",
                  "Saying it out loud shows what it is",
                  note,
                ],
                [
                  "notice",
                  "Write down who else has this problem",
                  "Names, not a kind of person",
                  done,
                ],
              ];
  return list.map(([id, title, why, ready]) => ({
    id: `own:${id}`,
    kind: "own",
    title,
    why,
    source: { by: "you" },
    ready,
  }));
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return (h >>> 0).toString(36);
};
export function read(data: Data, text: string, now: Date = new Date()): Thing {
  const said = text.trim().slice(0, 1000),
    { track, you } = parse(data, said);
  const at = reached(track, said);
  return {
    id: `${hash(said)}-${now.getTime().toString(36)}`,
    title: cap(clip(said, 60)),
    said,
    track,
    born: isoOf(now),
    you,
    picks: [],
    own: starters(track, said, at, you.topics?.includes("open")),
    log: at ? [{ at: now.toISOString(), do: "stage", to: at }] : [],
  };
}
