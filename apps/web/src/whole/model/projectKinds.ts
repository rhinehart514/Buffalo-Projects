/** Every project, read the same way: what kind of thing it is, the parts it is made of, and who is open to it right now. Binbright's parts come from its repo. Everybody else's come from here, and a tap says which ones exist. */
import type { Data } from "../contract";

import { addDays, book } from "./data";
import * as E from "./engine";
import type { Find, Kind, Move, Thing } from "./engine";
import RAW from "./openings.json";
import { NEWS, withA } from "./thing";

export type Part = {
  id: string;
  name: string;
  said: string;
  /** the same part, once it exists */ done: string;
};
export type Ask = { them: string; part: string | null; quote?: string };
type Opening = {
  id: string;
  kinds: string[];
  k: "money" | "room" | "buyer" | "tool";
  title: string;
  org: string;
  place: string;
  big: string | null;
  why: string;
  asks: Ask[];
  needs: string[];
  due: string | null;
  when: {
    date: string;
    /** empty when the page gives no time */ start: string | null;
    end: string | null;
    place: string;
  } | null;
  link: string;
  src: string;
  checked: string;
  words: string | null;
  /** who it is limited to, when the page limits it in a way a part can’t answer */ only?:
    | string
    | null;
  /** words that say this one is about the same thing */ about?: string;
};
const P = (id: string, name: string, said: string, done: string): Part => ({
  id,
  name,
  said,
  done,
});
const video = P(
    "video",
    "A one-minute video",
    "Shows it working",
    "A one-minute video",
  ),
  ins = P("ins", "Insurance", "Markets and buildings ask for it", "Insured"),
  biz = P(
    "biz",
    "Register the business",
    "A name on file with the county",
    "A registered business",
  ),
  tax = P(
    "tax",
    "Sales tax certificate",
    "New York wants it before a first sale",
    "A sales tax certificate",
  ),
  sales = P(
    "sales",
    "First sale",
    "Somebody who isn’t family pays",
    "People already pay for it",
  ),
  price = P("price", "A price", "What one costs", "A price");
type Shape = { name: string; icon: string; parts: Part[] };
export const KINDS = Object.fromEntries<Shape>(
  Object.entries({
    device: {
      name: "A device",
      icon: "Cpu",
      parts: [
        P(
          "bench",
          "It works on a bench",
          "Even if it’s ugly",
          "It works on the bench",
        ),
        P(
          "tried",
          "Someone tried it",
          "Not you, not family",
          "Someone else tried it",
        ),
        video,
        P(
          "case",
          "A real case",
          "So it can leave the bench",
          "It has a real case",
        ),
        P(
          "cost",
          "Parts cost",
          "What one costs to make",
          "The parts cost is added up",
        ),
        P("ten", "Ten made", "Enough to hand out", "Ten are made"),
      ],
    },
    app: {
      name: "An app or a site",
      icon: "DeviceMobile",
      parts: [
        P(
          "click",
          "Something to click",
          "One screen that works",
          "You can click through it",
        ),
        P("live", "A live link", "Anyone can open it", "It’s live at a link"),
        P(
          "tried",
          "Five people used it",
          "People it’s meant for",
          "Five people used it",
        ),
        video,
        P(
          "team",
          "A second person",
          "Working on it with you",
          "Two people are on it",
        ),
        P("paid", "Someone paid", "Any amount", "Someone paid for it"),
      ],
    },
    open: {
      name: "Open source",
      icon: "Code",
      parts: [
        P("repo", "A public repo", "With a license", "The repo is public"),
        P(
          "docs",
          "A quick start",
          "Running in five minutes",
          "It has a quick start",
        ),
        P(
          "release",
          "A first release",
          "A version people can pin",
          "A first release is out",
        ),
        P("user", "Someone else uses it", "Not you", "Someone else uses it"),
      ],
    },
    game: {
      name: "A game",
      icon: "GameController",
      parts: [
        P(
          "play",
          "A playable piece",
          "Five minutes of it",
          "Five minutes are playable",
        ),
        P(
          "tried",
          "Strangers played it",
          "While you watched",
          "Strangers have played it",
        ),
        P(
          "demo",
          "A demo to hand over",
          "Runs without you",
          "There’s a demo to hand over",
        ),
        P("trailer", "A trailer", "Under a minute", "A trailer"),
        P("page", "A store page", "Where people wishlist it", "A store page"),
      ],
    },
    food: {
      name: "Food",
      icon: "CookingPot",
      parts: [
        P(
          "recipe",
          "A recipe that repeats",
          "The same every batch",
          "The recipe comes out the same every time",
        ),
        P(
          "tried",
          "People tasted it",
          "Ten who’d say no",
          "People have tasted it",
        ),
        P(
          "food",
          "Food license",
          "Before you sell it",
          "Licensed to sell food",
        ),
        P("label", "A label", "Name, weight, what’s in it", "It has a label"),
        ins,
        sales,
      ],
    },
    craft: {
      name: "Something handmade",
      icon: "Diamond",
      parts: [
        P(
          "ten",
          "Ten ready to sell",
          "Enough for one table",
          "Ten are ready to sell",
        ),
        P(
          "photos",
          "Good photos",
          "Plain light, plain wall",
          "Good photos of each",
        ),
        price,
        tax,
        ins,
        sales,
      ],
    },
    shop: {
      name: "A place people walk into",
      icon: "Storefront",
      parts: [
        P("plan", "A written plan", "Two pages is fine", "A written plan"),
        P(
          "numbers",
          "The numbers",
          "What it costs to open",
          "The numbers are worked out",
        ),
        biz,
        P(
          "popup",
          "A pop-up day",
          "One day, real customers",
          "A pop-up day done",
        ),
        P("license", "The license", "Whatever this kind needs", "Licensed"),
        P(
          "place",
          "A place picked",
          "One address you want",
          "A place picked out",
        ),
      ],
    },
    service: {
      name: "Work you do for people",
      icon: "Wrench",
      parts: [
        P(
          "work",
          "Three jobs to show",
          "Before and after",
          "Three finished jobs to show",
        ),
        P("price", "A price list", "One page", "A price list"),
        P(
          "review",
          "A review",
          "From somebody you worked for",
          "A review from a customer",
        ),
        biz,
        ins,
      ],
    },
    music: {
      name: "Music",
      icon: "Guitar",
      parts: [
        P("song", "One finished song", "Start to end", "One finished song"),
        P(
          "record",
          "A recording",
          "Clean enough to send",
          "A recording to send",
        ),
        P(
          "set",
          "30 minutes live",
          "Enough for a slot",
          "30 minutes ready to play live",
        ),
        P("video", "A live video", "One song, one take", "A live video"),
        P("out", "Released", "Anyone can hear it", "Music that’s out"),
      ],
    },
    writing: {
      name: "Writing",
      icon: "BookOpen",
      parts: [
        P(
          "pages",
          "Your ten best pages",
          "Most places ask for these",
          "Ten polished pages",
        ),
        P("draft", "A full draft", "To the last page", "A full draft"),
        P("read", "Someone read it", "All of it", "Someone read all of it"),
        P("edit", "Edited", "By somebody else", "An edited draft"),
        P(
          "out",
          "Published something",
          "Anywhere counts",
          "Something published",
        ),
      ],
    },
    film: {
      name: "A film",
      icon: "FilmSlate",
      parts: [
        P(
          "idea",
          "A one-page idea",
          "What it is and why you",
          "The idea, on one page",
        ),
        P(
          "sample",
          "Two-minute sample",
          "The best you have",
          "A two-minute sample",
        ),
        P("budget", "A budget", "One page", "A budget"),
        P("shot", "It’s shot", "Nothing left to film", "It’s shot"),
        P("cut", "A full cut", "Start to end", "A full cut"),
      ],
    },
    show: {
      name: "A podcast, newsletter or channel",
      icon: "Microphone",
      parts: [
        P(
          "first",
          "The first one out",
          "Rough is fine",
          "The first one is out",
        ),
        P("five", "Five out", "Shows it’s real", "Five are out"),
        P(
          "regulars",
          "100 regulars",
          "Who come back",
          "100 people come back for it",
        ),
        P("sponsor", "A sponsor", "One, any amount", "A sponsor"),
      ],
    },
    art: {
      name: "Art",
      icon: "PaintBrush",
      parts: [
        P(
          "ten",
          "Ten pictures of the work",
          "Every open call asks",
          "Ten good pictures of the work",
        ),
        P(
          "statement",
          "A short statement",
          "Three sentences",
          "A short statement",
        ),
        P(
          "shown",
          "Shown once",
          "A cafe wall counts",
          "The work has been shown",
        ),
        P("price", "A price", "For one piece or a day", "A price"),
      ],
    },
    group: {
      name: "Something for the neighborhood",
      icon: "UsersThree",
      parts: [
        P(
          "first",
          "The first one held",
          "Even with four people",
          "The first one happened",
        ),
        P(
          "regulars",
          "People who come back",
          "Write down how many",
          "People come back",
        ),
        P(
          "letter",
          "A partner’s letter",
          "A school, a church, a block club",
          "A partner’s letter",
        ),
        P("budget", "A budget", "One page", "A budget"),
        P(
          "behind",
          "A nonprofit behind it",
          "To hold the money",
          "A nonprofit stands behind it",
        ),
      ],
    },
    grow: {
      name: "Something you grow",
      icon: "Carrot",
      parts: [
        P("crop", "A first crop", "Any size", "A first crop"),
        P("price", "A price", "By the pound or the bunch", "A price"),
        tax,
        ins,
        sales,
      ],
    },
  }),
);
/* The first match wins, so the thing being made comes before what it is about: a podcast about food is a podcast. */
/** A light somebody makes ("a bin light", "a light that clips on"), not lights somebody hangs, sees or performs under. */
const LIGHT =
  /(?<!\b(?:northern|city|christmas|holiday|traffic|stage|string|hang|hanging|install|installing|the|in) )\blights?(?= ?(?:$|[,.;:!?-]|(?:that|which|for|you|on|onto|with|to|goes|clips|called)\b))|\blights? up (?:the|your|a|an|my|any)\b|\b(?:that|which) lights? up\b/;
const TELLS: [string, RegExp][] = [
  [
    "show",
    /\b(podcasts?|newsletter|zine|magazine|youtube|channel|radio show|blog|substack)\b/,
  ],
  [
    "film",
    /\b(documentar\w+|films?|movies?|short film|web series|filmmaker|screenplay)\b/,
  ],
  [
    "game",
    /\b((video|board|card|tabletop|mobile) ?games?|games?\b(?! (night|club)))\b/,
  ],
  [
    "open",
    /\bopen.?source\b|\b(library|package|cli|framework|sdk) (for|that|in)\b|\b(npm|pypi|crate)\b/,
  ],
  [
    "group",
    /\b(non.?profit|community (garden|group|fridge|center)|mutual aid|block club|after.?school|clubs?|volunteers?|meetup|festival|study group|parade|esl|refugees|teaches kids|youth program|support group|free (classes|lessons))\b/,
  ],
  [
    "music",
    /\b(band|album|songs?|music|ep|mixtape|rapper|singer|beats|dj|guitarist|musician|producer of)\b/,
  ],
  [
    "writing",
    /\b(novel|memoir|poem|poems|poetry|short stor\w+|children.?s book|book|writing a|writer|comic)\b/,
  ],
  ["service", /\bteach (?!.*\b(app|site|software)\b)/],
  [
    "app",
    /\b(apps?|web ?sites?|software|saas|platform|ai (tool|agent|assistant)|(chat|discord|slack|telegram) ?bot|(browser|chrome) extension|course|dashboard|marketplace|plugin|online tool)\b/,
  ],
  [
    "device",
    /\b(devices?|robots?|sensors?|hardware|gadget|drones?|circuit|arduino|esp32|raspberry|e.?ink|wearable|3d.?print\w*|machines?|kit that|shovel|tool for|composter|prototype|electronic\w*|solar|invention|tool that|lamps?|clips? (on|onto|to) (your|the|a|any)|(door|led|smart) signs?|trackers?|thermostats?|alarms?|doorbells?|(plugs?|screws?|snaps?|straps?|mounts?) (in|into|onto|on|to) (your|the|a|any))\b/,
  ],
  [
    "food",
    /\b(sauces?|salsa|bak(e|es|ing|ery|er)|bread|cookies?|cakes?|candy|chocolate|jam|pickles?|food truck|tacos?|catering|cater|meals?|spices?|kombucha|beer|granola|food|empanadas?|pierogi)\b/,
  ],
  [
    "shop",
    /\b(cafe|café|coffee ?shop|restaurant|salon|barber ?shop|store|storefront|boutique|day ?care|child ?care|gym|studio space|bar|brewery|bookstore|open (a|my|our) (own )?(shop|store|place)|shop|laundromat)\b/,
  ],
  [
    "grow",
    /\b(grow|growing|farm\w*|mushrooms?|vegetables?|flowers|eggs|honey|bees?\w*|chickens|orchard|microgreens|seedlings|maple syrup)\b/,
  ],
  [
    "service",
    /\b(landscap\w+|lawns?|clean(ing|er|s)?|photograph(y|er)|repair\w*|fix|tutor\w*|handyman|plumb\w+|electrician|contractor|moving|painting houses|house paint\w*|dog walk\w*|groom\w*|consult\w*|design agency|freelance|bookkeep\w*|massage|personal train\w*|coach\w*|snow (removal|plow\w*|shovel(ing| service))|detailing|cut hair|braid\w*|do hair|do nails|translation)\b/,
  ],
  [
    "craft",
    /\b(candles?|soaps?|jewel\w+|earrings?|pottery|ceramics?|mugs?|clothes|clothing|shirts?|knit\w*|crochet|quilts?|sew\w*|leather|furniture|woodwork\w*|toys?|handmade|fashion|stickers?|crafts?|bags|sneakers|hats?|clothing brand)\b/,
  ],
  [
    "art",
    /\b(murals?|paint\w*|art|artist|illustrat\w+|sculpt\w*|draw\w*|prints?|gallery|photos?|collage|tattoo\w*)\b/,
  ],
  ["app", /\b(site|tool|online|code|coding|startup|tech|ai)\b/],
];
export const guess = (said: string): string | undefined => {
  const s = said.toLowerCase().replace(/[’]/g, "'");
  return TELLS.find(
    ([k, re]) => re.test(s) || (k === "device" && LIGHT.test(s)),
  )?.[0];
};
export const kin = (t?: Thing) => (t && t.kin ? KINDS[t.kin] : undefined);
export const partsOf = (t: Thing): Part[] => kin(t)?.parts || [];
const ICON_OK = book({
  device: /Robot|Cpu|Lightning|Plant/,
  food: /./,
  craft: /./,
  shop: /Coffee|Scissors|CookingPot|Bread|Bicycle|Storefront|Car/,
  service:
    /Plant|Camera|GraduationCap|Bicycle|Car|Broom|PawPrint|Scissors|Wrench|Lightning|HardHat|PaintBrush/,
  show: /Newspaper|Microphone/,
  group: /Plant|GraduationCap|UsersThree/,
  grow: /Carrot|Plant/,
  art: /Camera|PaintBrush/,
});

/* ---------- a short name somebody would call it ---------- */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
  LEAD =
    /^(?:(?:hi|hey|so|um|well)[, ]+)?(?:(?:i|we)(?:['’](?:m|re|ve|d)| am| are| have)?\b|im\b)? ?(?:just |also |currently )?(?:(?:trying|want|wants|would like|hoping|going|plan|planning) to )?(?:(?:start(?:ing)?(?: up)?|bak(?:e|ing)|produc(?:e|ing)|mak(?:e|ing)|sell(?:ing)?|build(?:ing)?|creat(?:e|ing)|run(?:ning)?|do(?:ing)?|work(?:ing)? on|open(?! source)(?:ing)?(?: up)?|launch(?:ing)?|writ(?:e|ing)|record(?:ing)?|grow(?:ing)?|design(?:ing)?|paint(?:ing)?|film(?:ing)?|develop(?:ing)?)\b)? ?(?:a |an |some |my |our |the |this )*(?:own |new |little |small )*/i;
const STOP =
  /^(the|a|an|my|our|their|your|some|any|each|every|where|how|when|what|which|who|people|get|gets|to|into|onto|over|under|in|on|at|and|or|of|for|with|from|it|is|are|swap|find|local|by|kids|share|shows?)$/i;
const head = (s: string, n: number) => {
  const w = s.split(/\s+/),
    out: string[] = [];
  for (const x of w) {
    if (STOP.test(x)) {
      if (out.length) {
        break;
      }
      continue;
    }
    out.push(x);
    if (out.length >= n) {
      break;
    }
  }
  return out.join(" ");
};
export function thingOf(said: string): string {
  const s = said.trim().replace(/[.!?]+$/, ""),
    x = s.replace(LEAD, "").trim();
  return (x.length > 2 ? x : s).replace(/^(\w)/, (c) =>
    /^[A-Z][A-Z]/.test(x) ? c : c.toLowerCase(),
  );
}
/** "Binbright, a bin light": they named it, then said what it is. */
export function called(said: string): { name: string; what: string } | null {
  const s = said.trim().replace(/[.!?]+$/, ""),
    x = s.replace(LEAD, "").trim(),
    own = /^((?:my|our|the) .+?) is (?:called|named) (.{2,30})$/i.exec(s);
  if (own) {
    return {
      name: own[2]!.replace(/["“”]/g, ""),
      what: withA(own[1]!),
    };
  }
  const is = "(?: (?:is|will be) |, ?| ?: ?| [-–—] )((?:an?|the|my|our) .+)$",
    /* a colon or a dash names it in any case; a comma or an "is" needs a capital: "hot sauce, a family one" is not a name */
    m =
      new RegExp(`^([A-Z][\\w'’&.]*(?: [A-Z0-9&][\\w'’&.]*){0,3})${is}`).exec(
        /^the /i.test(s) ? s : x,
      ) ||
      /^([\w'’&.]+(?: [\w'’&.]+)?)(?: ?: ?| [-–—] )((?:an?|the|my|our) .+)$/i.exec(
        x,
      ),
    name = m?.[1],
    what = m?.[2]?.split(/[,;.]| and (?:i|we|want|need)\b| but /i)[0]?.trim();
  return name && what && !/^(I|We|It|This|That|My|Our|An?)\b/.test(name)
    ? { name, what: withA(what) }
    : null;
}
/** The kinds named by what somebody does: "I cut lawns" is Lawn care. */
const DOES = new Set(["service", "shop", "music"]);
export function nameFor(said: string): string {
  const raw = said.trim().replace(/[.!?]+$/, ""),
    low = raw.toLowerCase(),
    kind = guess(said);
  if (
    /^(https?:\/\/)?[\w.-]+\.\w{2,}\/\S+$/.test(raw) ||
    /^[\w.-]+\/[\w.-]+$/.test(raw)
  ) {
    return cap(
      raw
        .split("/")
        .filter(Boolean)
        .at(-1)!
        .replace(/\.git$/, "")
        .replace(/[-_]+/g, " "),
    );
  }
  const named = called(raw);
  if (named) {
    return cap(named.name);
  }
  const keep =
    /\b(?:called|named) (?:["“]([^"”]{2,24})["”]?|([\w'’&]+(?: (?!(?:for|that|which|and|with|in|on|at|to|but|about|where)\b)[\w'’&]+){0,3}))/i.exec(
      raw,
    );
  if (keep) {
    return cap((keep[1] || keep[2])!.trim());
  }
  const does: [RegExp, (m: RegExpExecArray) => string][] = [
    [/\b(?:cut|mow)(?:ting|ing|s)? (?:lawns?|grass)\b/, () => "Lawn care"],
    [
      /\bclean(?:ing|s)? (houses|homes|offices|gutters|windows|cars)\b/,
      (m) => `${m[1]!.replace(/s$/, "")} cleaning`,
    ],
    [/\bwalk(?:ing|s)? dogs\b/, () => "Dog walking"],
    [
      /^(?:i ?['’]?a?m |we['’]re )?(?:an? )?(?:[a-z]+ )?(photograph|landscap|plumb|clean|tutor|bookkeep|groom|translat|electric)(?:er|or|ian)?s?$/,
      (m) =>
        m[1] === "photograph"
          ? "Photography"
          : m[1] === "tutor"
            ? "Tutoring"
            : m[1] === "translat"
              ? "Translation"
              : m[1] === "electric"
                ? "Electrical work"
                : `${m[1]}ing`,
    ],
    [
      /\b(?:fix|repair)(?:ing|s)? (\w+?)(?:e?s)?\b/,
      (m) => `${m[1]!.replace(/^bik$/, "bike")} repair`,
    ],
    [/\bcut(?:ting)? hair\b/, () => "Hair salon"],
    [
      /\btutor(?:ing)? (?!(?:business|company|service|cent(?:er|re)|agency|shop)\b)([a-z ]{3,24})$/,
      (m) => `${m[1]} tutoring`,
    ],
    [/\bteach(?:ing)? ([a-z]+) to \w+/, (m) => `${m[1]} classes`],
    [/\bband\b/, () => "The band"],
  ];
  /* "an app to fix bikes" is an app, not a repair shop */
  for (const [re, f] of !kind || DOES.has(kind) ? does : []) {
    const m = re.exec(low);
    if (m) {
      return cap(f(m).trim());
    }
  }
  const ger =
    /\b(apps?|site|website|game|tool|club|class|platform) (?:for|about) (\w+ing) (\w{3,}?)s?$/.exec(
      low,
    );
  if (ger && !/^(find|gett|mak|track)ing$/.test(ger[2]!)) {
    return cap(`${ger[3]} ${ger[2]} ${ger[1]}`);
  }
  let x = thingOf(raw)
    .split(/[,;]| and (?:i|want|need)\b| but /i)[0]!
    .trim();
  const m = /^(.+?) (?:about|for|that|which|to) (.+)$/i.exec(x);
  if (m && x.length > 20) {
    const verb = / (?:that|which) /i.test(
        x.slice(m[1]!.length, m[1]!.length + 8),
      ),
      rest = verb ? m[2]!.split(/\s+/).slice(1).join(" ") : m[2]!,
      h = head(rest, 2),
      base = m[1]!.split(/\s+/).slice(-2).join(" ");
    x = h && (h + " " + base).length <= 30 ? `${h} ${base}` : base;
  }
  x = x.replace(/ (?:on|in|at) (?:the |my )?[\w ]+$/i, (y) =>
    x.length > 22 || /basement|garage|kitchen/.test(y) ? "" : y,
  );
  return cap(x.length > 30 ? x.slice(0, 30).replace(/\s+\S*$/, "") : x).replace(
    /\bai\b/gi,
    "AI",
  );
}
/** What typing a thing gives you, before anybody has tapped anything. */
export function shape(t: Thing, k = guess(t.said)): Thing {
  if (t.track === "work" || t.track === "hire") {
    return t;
  }
  const K = k ? KINDS[k] : undefined,
    n = nameFor(t.said),
    low = t.said.toLowerCase(),
    have = t.have.filter((h) => K?.parts.some((p) => p.id === h) || !K);
  if (K) {
    const has = (id: string, re: RegExp) => {
      if (
        re.test(low) &&
        K.parts.some((p) => p.id === id) &&
        !have.includes(id)
      ) {
        have.push(id);
      }
    };
    has("biz", /\b(llc|my (company|business|shop))\b/);
    has("live", /https?:|\blive\b/);
    has("repo", /github\.com/);
  }
  return {
    ...t,
    name: n.length > 1 ? n : t.name,
    kin: k,
    icon: !K ? t.icon : ICON_OK.get(k ?? "")?.test(t.icon) ? t.icon : K.icon,
    track:
      k === "food" || k === "craft" || k === "grow"
        ? "sell"
        : t.track === "sell"
          ? "make"
          : t.track,
    have,
  };
}

/* ---------- who is open to it ---------- */
const LOCAL = (p: string) =>
    !/^(anywhere|online|new york state|usa|nationwide|remote)$/i.test(p.trim()),
  KIND: Record<Opening["k"], Kind> = {
    money: "money",
    room: "room",
    buyer: "buyer",
    tool: "tech",
  };
const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};
// SAFETY: openings.test.ts reads every entry of the file against this shape.
export const OPENINGS = RAW as Opening[];
const VERBY =
  /^(fix|cut|tutor|teach|repair|clean|walk|groom|braid|help|do|band)(e?s|t?ing)?\b/i;
const NAMED =
  /\b(cut|mow|clean|walk|groom|braid|photographer|landscaper|plumber|cleaner|tutor|bookkeeper|groomer|translator|electrician)/i;
/** The thing the way you'd put it after "I'm making": with its "a", and never "I make in a band". */
export function nounOf(t: Thing): string {
  const s = t.said.trim().replace(/[.!?]+$/, ""),
    low = t.name.replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
  const named = called(s);
  if (named && t.kin !== "music") {
    return `${cap(named.name)}, ${named.what}`;
  }
  if (/\bband\b/i.test(s) && t.kin === "music") {
    return "music with a band";
  }
  if (/\//.test(s)) {
    return t.name;
  }
  if (
    (t.kin === "service" && NAMED.test(s)) ||
    (VERBY.test(thingOf(s)) && (!t.kin || DOES.has(t.kin)))
  ) {
    return low.replace(/ (?:business|company|service)$/, "");
  }
  const x =
      s
        .replace(
          new RegExp(
            LEAD.source.replace(
              "(?:a |an |some |my |our |the |this )*(?:own |new |little |small )*",
              "",
            ),
            "i",
          ),
          "",
        )
        .trim()
        .split(/[,;]| and (?:i|want|need)\b| but /i)[0]!
        .trim() || s,
    own = /^(?:my|our|this)\s+(?:own |new |little |small )*/i,
    bare = x.replace(own, "").replace(NEWS, "");
  if (bare === x) {
    return x
      .replace(/^(An?|The|Some)\b/, (c) => c.toLowerCase())
      .replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
  }
  const h = bare.split(/ (?:about|for|that|which|with|in|on|from)\b/i)[0]!;
  return /s$|sauce|music|bread|honey|art$/i.test(h) ? bare : withA(bare);
}
const TOKENS = (w: string, t: Thing) => {
  const h = partsOf(t).filter((p) => t.have.includes(p.id));
  return w
    .replaceAll("{thing}", nounOf(t))
    .replaceAll(
      "{did}",
      h.length
        ? `So far: ${h.map((p) => p.done.charAt(0).toLowerCase() + p.done.slice(1)).join(", ")}.`
        : "It’s early.",
    )
    .replace(/ {2,}/g, " ")
    .replace(/\.\.(?!\.)/g, ".")
    .replace(
      /,? ?(?:Thank you|Thanks)?,? ?(?:You can reach me at |Reach me at |I['’]m at )?((?:\[your name\], )?\[your phone or email\])\.?$/,
      (_, x: string) => "\n\n" + x.replace(", ", "\n"),
    )
    .replace(/^[a-z]|(?<=[.!?] )[a-z]/g, (c) => c.toUpperCase());
};
/* Where one kind splits into worlds that don't trade openings. Say which and the others go; don't and they stay, marked. */
const GENRE = book({
  game: /\b(board|card|tabletop|dice|puzzle|video|mobile|computer|pc|steam|vr)\b/i,
  writing:
    /\b(novel|memoir|poe\w+|fiction|stor\w+|articles?|essays?|histor\w+|comics?|children)/i,
  show: /\b(newsletter|zine|magazine|blog|comedy|interviews?|cooking|gaming)\b/i,
  film: /\b(documentar\w+|shorts?|features?|series)\b/i,
});
const asFind = (o: Opening, t: Thing): Find => {
  const near = !!o.about && new RegExp(o.about, "i").test(t.said),
    apply =
      o.k === "room" &&
      (!o.when ||
        (!!o.due && o.due < o.when.date) ||
        o.when.date > addDays(o.checked, 90));
  return {
    id: "o:" + o.id,
    kind: KIND[o.k],
    title: o.title,
    org:
      LOCAL(o.place) && !o.org.includes(o.place)
        ? `${o.org}, ${o.place}`
        : o.org,
    big: o.big || undefined,
    why: o.why,
    src: { url: o.src, name: host(o.src), checked: o.checked },
    part: "*",
    seen: "",
    needs: o.needs,
    due: (apply ? o.due : o.when?.date || o.due) || undefined,
    when: o.when
      ? { ...o.when, start: o.when.start ?? "", end: o.when.end ?? undefined }
      : undefined,
    link: o.link,
    words: o.words ? TOKENS(o.words, t) : undefined,
    only: near ? undefined : (o.only ?? undefined),
    far: !!o.about && !near && (GENRE.get(t.kin ?? "")?.test(t.said) ?? true),
    near,
    go:
      o.k === "room" && !apply
        ? "room"
        : o.k === "tool"
          ? "read"
          : o.k === "buyer" && o.words
            ? "ask"
            : "steps",
    steps: o.asks.map((a) => {
      const p = partsOf(t).find((x) => x.id === a.part);
      return { ask: a.them, needs: p?.id, have: p?.done };
    }),
    facts: o.asks
      .filter((a) => a.quote)
      .map((a) => ({ label: a.them, quote: a.quote })),
  };
};
/* Rooms already on the calendar, by the words in their own titles. */
const ROOMS = book({
  device:
    /\b(hack|maker ?space|3d print|robot|arduino|electronics|friday night hangout)/i,
  app: /\b(startup|founder|tech meetup|hack|coders?|coding|developer|1 million cups)/i,
  open: /\b(hack|coders?|coding|developer|linux|friday night hangout)/i,
  game: /\b(game (dev|design|night)|board game|gaming|friday night hangout)/i,
  music:
    /^(?!.*\b(story|stories|poet\w*|comedy)\b).*\b(open mic|jam session|open jam|songwriter)/i,
  writing: /\b(open mic|writers?|writing|poetry|author)/i,
  film: /\b(film(makers?)?|screening|documentary)\b/i,
  show: /\b(podcast|writers?|open mic|small business)/i,
  art: /^(?!.*\b(fiber|knit|quilt)).*\b(artists?|art (walk|market|show|opening)|open studio|gallery|figure drawing)\b/i,
  craft:
    /^(?!.*\b(crafternoon|movie|book club)).*\b(craft|makers? market|artisan|knit|sewing|crochet)/i,
  food: /\b(food business|makers? market|artisan|small business)/i,
  shop: /\b(small business|business (law|plan|legal)|entrepreneur|women business)/i,
  service:
    /\b(small business|business (law|plan|legal)|entrepreneur|networking)/i,
  group: /\b(nonprofit|volunteer|community (meeting|conversation)|grant)/i,
  grow: /\b(garden|seed|farm|beekeep|grow)/i,
});
/* Rooms where people doing the same thing meet, not something to sit and watch. */
const MIX =
  /\b(open mic|writers|critique|meetup|hack\w*|open studio|figure drawing|jam|makers?|small business|startup|founder|entrepreneurs?|networking|nonprofit|grants?|game (design|dev)\w*|filmmakers?|coders?|developers?|garden\w*|seed|farm\w*|legal clinic|business plan)\b/i;
const TODDLERS =
  /\b(baby|toddler|preschool|story ?time|kids?|children|teen|senior)\b/i;
export function findsFor(d: Data, t: Thing, today: string): Find[] {
  if (!t.kin) {
    return [];
  }
  const own = OPENINGS.filter(
      (o) =>
        o.kinds.includes(t.kin!) && !((o.when?.date || o.due || "9") < today),
    )
      .map((o) => asFind(o, t))
      .filter((f) => !f.far),
    re = ROOMS.get(t.kin),
    ev: Find[] = [],
    seen = new Set<string>();
  if (re) {
    for (let i = 0; i < d.events.length && ev.length < 5; i++) {
      const e = d.events[i]!;
      if (
        e[3] <= today ||
        e[3] > addDays(today, 45) ||
        !re.test(e[0]) ||
        (t.kin !== "group" && TODDLERS.test(e[0])) ||
        /cancel/i.test(e[0]) ||
        seen.has(e[0])
      ) {
        continue;
      }
      seen.add(e[0]);
      const f = E.record(d, undefined, "event", i, today);
      if (
        f &&
        (t.kin === "group" ||
          !/\b(kids|toddlers?|children) (can|will|ages)|\bfamil(y|ies) (movie|craft)/i.test(
            f.why,
          ))
      ) {
        ev.push({ ...f, needs: [], far: !MIX.test(e[0]) });
      }
    }
  }
  return [...own, ...ev];
}
/** The startup list is for startups. A novel never sees it. */
const STARTUP = new Set(["app", "device"]),
  TRADE = new Set(["food", "craft", "shop", "service", "grow"]);
export function keeps(t: Thing, f: Find): boolean {
  if (!t.kin) {
    return t.track === "work" || t.track === "hire";
  }
  if (f.src.claude) {
    return true;
  }
  if (f.kind === "sell") {
    return ["food", "craft", "grow"].includes(t.kin) || t.kin === "art";
  }
  if (f.kind === "money") {
    return (
      STARTUP.has(t.kin) ||
      (t.track === "sell" && TRADE.has(t.kin)) ||
      (TRADE.has(t.kin) &&
        !/venture|angel|founders go big|incub|pre-?seed|innovation/i.test(
          f.title,
        ))
    );
  }
  if (f.kind === "room") {
    return STARTUP.has(t.kin) && !/legal|law/i.test(f.title);
  }
  if (f.kind === "step") {
    return TRADE.has(t.kin);
  }
  return true;
}
export const movesFor = (t: Thing, base: Move[]): Move[] => {
  if (!t.kin) {
    return base;
  }
  const ps = partsOf(t),
    ids = new Set(ps.map((p) => p.id));
  return [
    ...ps.map((p) => ({
      ...(base.find((m) => m.id === p.id) || {}),
      id: p.id,
      name: base.find((m) => m.id === p.id && m.get)?.name || p.name,
      said: base.find((m) => m.id === p.id && m.get)?.said || p.said,
    })),
    ...base.filter((m) => !ids.has(m.id) && m.id !== "proto"),
  ];
};

/** Something you're making always has parts, whether they came from a repo or a tap. */
export const isBuild = (t?: Thing) => !!t?.kin;
E.HOOK.finds = findsFor;
E.HOOK.keeps = keeps;
E.HOOK.moves = movesFor;
