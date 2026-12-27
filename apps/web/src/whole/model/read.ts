/** Plain words to a Thing. `read` needs no AI; `readWithClaude` sharpens it, and every id and value it returns is checked. */
import type { Card, Data, Thing, Track, You } from "../contract";

import { cap, clip, esc, isoOf } from "./data";
import { normalize } from "./words";

/* ---------- jobs by what they call themselves: the first stem is theirs, the rest are neighbouring work ---------- */
const TRADES: [RegExp, string[]][] = [
  [
    /\bweld/,
    [
      "weld",
      "fabricat",
      "brazer",
      "solder",
      "machinist",
      "cnc",
      "millwright",
      "assembler",
      "maintenance mech",
    ],
  ],
  [
    /\b(machinist|cnc|machine operator|toolmaker)/,
    [
      "machinist",
      "cnc",
      "toolmaker",
      "machine operator",
      "setup",
      "weld",
      "maintenance mech",
      "millwright",
    ],
  ],
  [
    /\b(cnas?\b|certified nursing|nursing assistant|nurse('s)? aide|patient care)/,
    [
      "certified nursing",
      "nursing assist",
      "nurse aide",
      "patient care",
      "home health",
      "home care",
    ],
  ],
  [/\b(lpn|licensed practical)/, ["lpn", "licensed practical"]],
  [
    /\b(i'm|i am|am) an? (rn|registered nurse)|\bi have (my|an) rn\b|\brn (job|position|work)/,
    ["registered nurse", "rn"],
  ],
  [
    /\b(tutor|teach)/,
    ["tutor", "teacher", "teaching", "instructor", "teacher aide"],
  ],
  [
    /\b(cdl|truck|driver|driving|delivery)\b/,
    ["driver", "cdl", "delivery", "courier"],
  ],
  [
    /\b(cook|chef|line cook|dishwash)/,
    ["cook", "chef", "kitchen", "dishwash", "food service"],
  ],
  [
    /\b(bakery|baker|baking|pastry)/,
    ["baker", "pastry", "cook", "food service"],
  ],
  [
    /\bwarehouse|forklift|packag/,
    ["warehouse", "forklift", "material handler", "packag", "picker"],
  ],
  [
    /\b(cashier|retail|sales associate|store)\b/,
    ["cashier", "retail", "sales associate", "store associate"],
  ],
  [
    /\b(software|developer|programmer|coding|coder)\b/,
    ["software", "developer", "programmer"],
  ],
  [
    /\b(office|admin|receptionist|secretary|data entry|clerical)\b/,
    ["office", "admin", "receptionist", "clerk", "secretary", "data entry"],
  ],
  [
    /\b(clean|janitor|housekeep|custodia)/,
    ["clean", "janitor", "housekeep", "custodia"],
  ],
  [/\bsecurity\b/, ["security"]],
  [/\b(electric)/, ["electric"]],
  [/\b(mechanic|technician)\b/, ["mechanic", "technician", "maintenance"]],
  [/\b(maintenance)\b/, ["maintenance", "mechanic"]],
  [/\b(accountant|accounting|bookkeep)/, ["account", "bookkeep"]],
  [/\b(bank|teller)/, ["bank", "teller"]],
  [/\b(engineer)/, ["engineer"]],
  [/\b(marketing)\b/, ["marketing"]],
  [
    /\b(construction|carpent|labou?rer)/,
    ["construction", "carpent", "laborer"],
  ],
];

const NEG = String.raw`(?:no|not|without|don'?t have|do not have|never (?:had|got)|haven'?t got|lack(?:ing)?|can'?t|cannot|do not|don'?t)`;
const negated = (t: string, what: string) =>
  new RegExp(
    `\\b${NEG}(?: (?:a|an|any|my|want(?: to)?|have|got|get|need|looking for|finish(?:ed)?|yet))*[ ]+(?:${what})\\b`,
  ).test(t);
const PAY =
  /(?:\$\s?(\d[\d,]*(?:\.\d+)?)\s*(k|grand|thousand)?)|(?:\b(\d[\d,]*(?:\.\d+)?)\s*(k|grand|thousand)\b)|(?:\b(\d{2}(?:\.\d+)?)\s*(?:dollars?\s*)?(?:an?|per|\/)\s*(?:hour|hr)\b)|(?:\b(\d{2}(?:\.\d+)?)\s*(?:\/\s*h(?:r)?\b|dollars an hour))|(?:\b(\d{2,3},\d{3})\b)/;
function pay(t: string): number | undefined {
  const m = PAY.exec(t);
  if (!m) {
    return undefined;
  }
  let v = parseFloat(
    (m[1] || m[3] || m[5] || m[6] || m[7] || "").replace(/,/g, ""),
  );
  if (m[2] || m[4]) {
    v *= 1000;
  }
  if (v > 1000) {
    v = Math.floor((v / 2080) * 100) / 100;
  }
  return v >= 10 && v <= 150 ? v : undefined;
}

const SEEKING =
  /\b(jobs?|hired|hiring|career|shifts?|laid[- ]?off|lost my (job|position)|resume|employ(er|ment|ed)?|apprentice(ship)?|paycheck|unemployed|out of work|salary|wage)\b|\b(need|looking for|find|want|get)\b[^.]{0,20}\bwork\b|\bwork(ing)? (as|for)\b|\ban hour\b|\/\s?h(r|our)\b|\bper hour\b|\bhourly\b|\b(full|part)[- ]time\b|\b(want|trying|going) to (become|be) (a|an) (rn|lpn|cna|nurse|welder|electrician|teacher|driver|machinist|cook|developer)\b/;
/** A job they already hold is not one they are looking for: "I work full time", "my day job", "after work". */
const HOLDING =
  /\b(?:(?:but |and |while |though |because )?(?:i |i'm |i am )?(?:also |still |currently |already )*(?:work(?:ing|s)?|employed)(?: at (?:it|a|an|the|my)(?: [a-z]+)?)?(?: a)? (?:full|part)[- ]time(?: jobs?| hours)?|(?:have|got|with|keep(?:ing)?|around|on top of|besides|quit(?:ting)?|leave|leaving|tired of|hate|outside|after|before) (?:of )?(?:a |my |the )(?:own )?(?:full[- ]time |part[- ]time |day |regular |other |current |office |9 to 5 )*(?:job|work|shift)s?|(?:my|a) (?:day|regular|full[- ]time|other) job|(?:after|before) work|(?:i )?work (?:nights|days|weekends)(?: as (?:a |an )?[a-z]+)?|(?:i )?(?:still )?work(?:ing)? (?:as|at|for) (?:a |an |the )?[a-z]+(?: [a-z]+)?|(?:full|part)[- ]time)\b/g;
/** Said outright: they want to be hired. */
const HIRE_ME =
  /\b(jobs?|hired|hiring|laid[- ]?off|unemployed|out of work|between jobs|resume|apprentice(ship)?)\b|\b(need|looking for|find|want|get)\b[^.]{0,12}\bwork\b/;
const OWN =
  /\b(my own (shop|business|company|thing)|start(ing)? (a|an|my)|open(ing)? (a|an|my)|launch|sell|selling|vend)/;

const PRODUCT: [string[], RegExp][] = [
  [
    ["sauce", "food", "packaged", "goods"],
    /\b(hot ?sauce|sauces?|salsa|marinade|mustard|ketchup|vinegar|pickle[sd]?|bbq)\b/,
  ],
  [
    ["food", "packaged", "goods"],
    /\b(jams?|jell(y|ies)|bak(e|es|ed|er|ery|ing)|cookies?|cakes?|bread|candy|candies|granola|spices?|chocolates?|honey|snacks?|pies?|fudge|meals?|kombucha)\b/,
  ],
  [
    ["cart", "food"],
    /\b(coffee (cart|truck|stand|trailer)|food (truck|cart|stand)|lemonade stand|hot ?dog cart|ice cream (truck|cart))\b/,
  ],
  [
    ["food"],
    /\b(food|catering|cater|cooking|restaurant|cafe|café|coffee|tamales?|bbq|pizza)\b/,
  ],
  [
    ["crafts", "clay", "goods"],
    /\b(pots|pottery|ceramics?|clay|mugs|stoneware)\b/,
  ],
  [
    ["crafts", "goods"],
    /\b(candles?|jewel(le)?ry|earrings?|soaps?|knit|crochet|sew(ing|n)?|quilts?|woodwork(ing)?|wooden|leather|crafts?|handmade|hand-made|stickers?|clothing|t-?shirts|furniture|cutting boards?|wreaths?|resin|bath bombs?)\b/,
  ],
  [
    ["art", "goods"],
    /\b(art|artwork|paintings?|paint|prints|illustrations?|drawings?|photos|photographs|sculptures?|comics?|zines?)\b/,
  ],
  [
    ["farm", "goods"],
    /\b(farm|eggs|vegetables?|veggies|produce|flowers|microgreens|mushrooms|maple syrup)\b/,
  ],
  [
    ["service"],
    /\b((?:fix|repair)(?:ing)? (?:up )?(?:old |used |people's )?(?:bikes?|bicycles?|phones?|cars?|computers?|furniture|guitars?|clothes)|lawn|mow(ing)?|snow removal|haircuts?|braid(ing)?|nails|massage|dog ?(walk|groom)|pet sitting|cleaning (business|service|company)|photography|dj\b|handyman|landscap|tutoring (business|service)|detailing)/,
  ],
];
const TECH: [string[], RegExp][] = [
  [
    ["software", "startup"],
    /\b(apps?|software|saas|platform|website|web site|marketplace|online tool|chrome extension|chatbot|api)\b/,
  ],
  [["ai", "software", "startup"], /\b(ai|machine learning|llm)\b/],
  [
    ["hardware", "startup"],
    /\b(device|sensor|robot(ics)?|hardware|gadget|camera|wearable|drone|invent(ed|ion|ing)?|prototype|patent|electronics|solar|e-?ink)\b/,
  ],
  [
    ["optics", "hardware", "startup"],
    /\b(optic(s|al)?|laser|photonics?|lens(es)?|imaging|machine vision|computer vision|lidar)\b|\bcamera that (spots|detects|finds|sees|inspects|reads|counts)/,
  ],
  [
    ["manufacturing"],
    /\b(manufactur|production line|factory|machine shop|parts on|industrial|fabrication shop)/,
  ],
  [
    ["clean", "startup"],
    /\b(clean ?tech|climate|solar|battery|batteries|renewable|energy (storage|saving))\b/,
  ],
  [
    ["startup"],
    /\b(start-?up|founder|investors?|venture|raise money|seed round)\b/,
  ],
];

const years0 = (t: string) =>
  /\b\d{1,2}\+? ?(?:years?|yrs?) (?:of |in |as )/.test(t);
export function parse(data: Data, text: string): { track: Track; you: You } {
  const t = normalize(text),
    topics = new Set<string>(),
    makes: string[] = [];
  const add = (a: string[]) => a.forEach((x) => topics.add(x));
  for (const [tags, re] of [...PRODUCT, ...TECH]) {
    const m = re.exec(t);
    if (m) {
      add(tags);
      if (PRODUCT.some((p) => p[1] === re)) {
        makes.push(m[0]);
      }
    }
  }
  // "solar e-ink sign" is a made thing; "camera" is not photography.
  if (/\bsign\b/.test(t) && topics.has("hardware")) {
    add(["manufacturing"]);
  }
  const noJob = negated(t, "a job|job|jobs") || /\bquit (my|the) job\b/.test(t);
  const own = OWN.test(t);
  const tech = topics.has("startup"),
    goods = ["goods", "food", "crafts", "art", "farm", "service", "cart"].some(
      (x) => topics.has(x),
    );
  // Something to make, sell or start wins over a job they only mention.
  const rest = t.replace(HOLDING, " "),
    seeking =
      !noJob && (goods || tech || own ? HIRE_ME.test(rest) : SEEKING.test(t));
  if (
    own ||
    /\b(my|own) (shop|business)\b|\bbusiness\b|\bcompany\b|\bclients?\b/.test(t)
  ) {
    topics.add("business");
  }

  const amount = pay(t);
  // A role with nothing to sell and nothing to start is someone talking about their work.
  const trade = TRADES.find(([re]) => re.test(t));
  const role =
    /\b(i'?m|i am|am|as) (a |an )?(certified |licensed )?(welder|machinist|cna|nursing assistant|lpn|rn|nurse|driver|cook|electrician|mechanic|cashier|teacher|janitor)\b|\b(cna|welder|machinist) (now|looking)\b|^(a )?(welder|cna|machinist|driver|cashier)\b|\b(find|need|want|get) (a )?(tutor|welding|nursing|driving|teaching) (job|work|position)\b/.test(
      t,
    );
  let track: Track;
  // "warehouse or driving, no car": a kind of work and what limits it.
  const limits =
    !!trade &&
    /\b(no car|licen[cs]e|nights?|part[- ]time|full[- ]time|experience|degree)\b|\bwork (?:near|in|around|close to)\b|\bwant to \w+ (?:for a living|full[- ]time)\b/.test(
      t,
    );
  if (
    seeking ||
    ((role || limits) && !goods && !tech && !own) ||
    (amount !== undefined && !goods && !tech && !own && !noJob)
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
    if (amount !== undefined) {
      you.min = amount;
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
    if (trade) {
      you.words = trade[1];
    } else if (/\b(cnas?)\b/.test(t)) {
      you.words = TRADES[2]![1];
    }
  }
  if (role || years0(t) || (/\blaid[- ]?off\b/.test(t) && trade)) {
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
  PRODUCT.some(
    ([tags, re]) => tags[0] === "service" && re.test(normalize(text)),
  );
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
