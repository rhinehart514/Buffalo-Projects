/** The words that say somebody makes, sells or starts something, and what it is. */

export const OWN =
  /\b(my own (shop|business|company|thing)|start(ing)? (a|an|my)|open(ing)? (a|an|my)|launch|sell|selling|vend)/;

export const PRODUCT: [string[], RegExp][] = [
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
export const TECH: [string[], RegExp][] = [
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

/** "an app that finds nurses jobs" is an app, whatever it is about. */
const MADE_THING =
  "(?:apps?|web ?sites?|sites?|platforms?|games?|tools?|devices?|sensors?|robots?|gadgets?|podcasts?|newsletters?|blogs?|books?|zines?|bots?|plugins?|extensions?|marketplaces?|machines?|cameras?|films?|documentar(?:y|ies)|startups?|invention)";
const BUILDS = new RegExp(
  `^ (?:(?:i|we|im|were|ive|weve|id|my|so|just|also|have|had|got|been|am|are|want|wanna|like|trying|hoping|going|planning|to|thinking|about|of|working|on|an?|the|our|new|idea|ideas|building|build|making|make|creating|create|developing|designing|design|writing|write|starting|start|launching|launch) )*(?:for )?(?:an? )?(?:(?!(?:for|my|our|to|in|at|of)\\b)\\w+ ){0,3}?${MADE_THING}(?: (?:that|which|for|where|to|about|called|with|so|idea)\\b| $)`,
);
const ASKS_FOR =
  /^ (?:(?:i|we) )?(?:need|find|looking for|get|any|where|who|what|how|is|are|do|does|can|show|play|join|want to (?:play|join|meet|see)|jobs?|hiring)\b/;
/** Whether the words name a thing somebody is building, whatever it is about. */
export const isBuilding = (plain: string): boolean =>
  BUILDS.test(plain) && !ASKS_FOR.test(plain);
