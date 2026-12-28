/**
 * What somebody wants, from the words they typed. The new app's box and an
 * agent's find_what_matters both read a request here, so they mean the same
 * thing. Rules only: no model, no network, the same answer every time.
 */
import { SHIFTS, type Filters, type Reading, type Want } from "./contracts";
import { guess, isBuilding, OWN } from "./making";
import { asksForOpenings, EVENT_WORDS, ROLE_NAMES } from "./requestWords";
import {
  amount,
  awayIn,
  FULL_TIME,
  isCeiling,
  MAKES as MADE,
  makesOf,
  NEW_TO_IT,
  NO_DEGREE,
  PART_TIME,
  plainWords,
  REMOTE,
  shiftsIn,
  topicIn,
  townIn,
} from "./said";
import { readTime } from "./when";
import { asked } from "./words";
import { holdsJob, madeIn, saysRole, wantsWork, workIn } from "./work";

/* ---------- what each want sounds like. Every test reads plainWords(): lower case, no apostrophes ---------- */
const STREET =
  "(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|pl|place|ln|lane|pkwy|parkway|ct|court|ter|terrace)";
const ADDRESS = new RegExp(
  `\\b\\d{1,5} (?:[a-z0-9]+ ){1,3}${STREET}\\b|\\b\\d{1,5} [a-z]+ ${STREET}\\b`,
);
const CITY_RECORDS =
  /\b(?:code|housing|building|property) violations?\b|\bbuilding permits? (?:issued|filed|pulled|history|records?)\b|\bpermits? (?:were )?(?:issued|pulled|filed)\b|\b(?:pulled|filed) (?:a |any |the )?permits?\b|\bwho owns\b|\bproperty (?:records?|owners?)\b|\bcity records?\b|\brental registry\b|\bdemolition permits?\b|\bis (?:this|my|the|that|a) .{0,30}\b(?:licensed|registered)\b/;

const PEOPLE =
  "(?:co-?founders?|business partners?|mentors?|collaborators?|band ?mates?|friends|like.?minded(?: people)?|(?:other |fellow )(?:\\w+ )?(?:moms?|mothers|dads?|fathers|women|men|veterans?|vets|folks|freelancers?|teachers?|hobbyists?|business owners?|gamers?|founders?|entrepreneurs?|artists?|makers?|developers?|coders?|musicians?|writers?|designers?|parents|people|owners?|builders?|creatives?|engineers?|students)|people (?:who|to|like|in|with))";
const MEETING = new RegExp(
  [
    `\\b(?:meet|find|need|want|get|seeking|looking (?:for|to (?:meet|find))|search(?:ing)? for|connect with|talk to|make|join) (?:\\w+ ){0,3}?${PEOPLE}\\b`,
    `^ (?:a |any )?(?:technical |startup )?${PEOPLE}(?: wanted| needed| in buffalo)? $`,
    "\\b(?:someone|somebody|anyone|anybody|people|a person|a partner|others) (?:to|who|that)\\b.*\\bwith(?: me| us)? $",
    "\\b(?:someone|somebody|people|a person) (?:to|who can|that can) (?:help|join)\\b",
    "^ (?:any )?(?:other|fellow|like.?minded) people\\b",
    "\\b(?!(?:other|teenagers?) )\\w+(?:ers?|ists?|ians?) (?:groups?|circles?|collectives?)\\b",
    "^ (?:who|anyone|anybody|is anyone) else\\b",
    "\\bwhere (?:do|can|are) .{2,40}\\b(?:hang ?out|meet(?: up)?|gather)\\b",
    "\\bhang ?out with\\b|\\bmeet (?:new |local |some |more |buffalo )*(?:people|folks|founders?|entrepreneurs?|artists?|makers?|developers?|musicians?|investors?)\\b",
    "\\bnetworking\\b(?! (?:jobs?|engineers?|technicians?|cables?))",
    "\\b(?:need|find|looking for|want) (?:an? |another )?(?:drummer|singer|guitarist|bassist|bass player|keyboardist|musicians?)\\b",
  ].join("|"),
);

const OFFICE =
  /\b(?:permits?|licen[sc](?:es?|ed|ing)|certificates?|certified|zoning|trademarks?|patents?|copyrights?|sales tax|health (?:department|inspection)|llcs?|dba|ein|incorporat\w+|tax id)\b|\bregister(?:ing)? (?:an? |my |the |our )?(?:new )?(?:small )?(?:business|company|name|shop|store)\b|\b(?:business|company) (?:registration|name registration)\b|\b(?:legally|legal to|allowed to|illegal to)\b|\bwhat (?:do|would) (?:i|we) need (?:to|before|for)\b|\bcan (?:i|we) (?:just )?(?:sell|run|open|start|cook|cut|make|do|have|keep|serve) .*\b(?:from|at|in|out of) (?:home|my|our)\b/;
const GETTING =
  /\bhow (?:do|can|to|does|would|should) .*\b(?:become|get (?:my|an?|the)|apply for|file|sign up|qualify)\b.*\b(?:cdl|cna|lpn|rn|nurse|ged|electrician|plumber|apprentice\w*|teacher|unemployment|snap|benefits)\b|\b(?:file|filing|apply|sign up|claim|collect|get|getting) (?:for |my )?unemployment\b|\bunemployment (?:claim|benefits?|insurance|office)\b/;
/** Asked outright what an office wants, whatever they are opening. */
const PAPERWORK =
  /\bpaperwork\b|^ (?:do|does) (?:i|we|an?|food|home|street|small|new|\w+s) (?:\w+ ){0,2}?(?:need|have to (?:have|get|register)) /;
/** "I have a license" is about them, not something to get. */
const HOLDS =
  /\b(?:i have|ive got|i got|have|with) (?:an? |my |the )?(?:\w+ )?(?:licen[sc]e|cdl|permit|certificate|llc|dba)\b/;

/** Things people ask a city site for that we hold nothing on, and what to call them. */
const NOT_HERE: readonly (readonly [string, RegExp])[] = [
  [
    "homes to rent or buy",
    /\b(?:apartments?|roommates?|how much (?:is|does) (?:\w+ )?rent|rent (?:downtown|prices?)|(?:house|home|room|condo|duplex|studio)s? (?:for|to) (?:rent|sale|buy)|place to (?:live|rent)|section 8|rent(?:al)? (?:assistance|help)|help with (?:my |the )?rent|homeless shelters?)\b/,
  ],
  [
    "food pantries or meals",
    /\bfood (?:pantr(?:y|ies)|banks?|stamps)\b|\bsnap benefits\b|\bfree (?:meals|groceries|lunch)\b|\bsoup kitchens?\b/,
  ],
  [
    "places to eat",
    /\b(?:best|good|cheap|closest|nearest) (?:\w+ )?(?:pizza|wings|food|tacos?|burgers?|coffee|brunch|breakfast|lunch|dinner|bars?|restaurants?)\b|\brestaurants? (?:near|open|in|around)\b|\bwhere (?:can i |to |should (?:i|we) )(?:eat|drink|get (?:pizza|wings|dinner|lunch|food))\b/,
  ],
  [
    "the weather",
    /\b(?:weather|forecast)\b|\b(?:will|is|does|did) it (?:going to |gonna )?(?:snow|rain|be (?:cold|hot|warm))\w*\b|\bhow (?:cold|hot|warm|much snow)\b/,
  ],
  [
    "sports scores or tickets",
    /\b(?:bills|sabres|bisons|bandits)\b.*\b(?:games?|scores?|tickets?|schedule|win|play(?:ing)?)\b|\b(?:games?|scores?|tickets?) .*\b(?:bills|sabres|bisons|bandits)\b/,
  ],
  [
    "cars for sale",
    /^(?!.*\bsell).*\b(?:used (?:cars?|trucks?|vans?)|(?:cars?|trucks?|vans?) (?:for sale|under))\b/,
  ],
  [
    "travel, films or schedules",
    /\b(?:flights?|hotels?|airbnb|movie times|showtimes|bus schedule|train schedule|lottery|dmv|directions to|how (?:far|long) (?:is|does it take))\b/,
  ],
];
const PRO =
  "(?:lawyers?|attorneys?|dentists?|doctors?|therapists?|psychiatrists?|babysitters?|nann(?:y|ies)|plumbers?|electricians?|contractors?|mechanics?|roofers?|handym[ae]n|accountants?|tutors?|vets?|veterinarians?|barbers?|hairdressers?|photographers?|movers?|landlords?|cleaners?|house ?keepers?|dog walkers?|pediatricians?|notary|locksmiths?|realtors?|caterers?|djs?)";
const NOT_A_JOB =
  "(?! (?:jobs?|work|positions?|apprentice\\w*|roles?|gigs?|careers?|openings?|shifts?))";
/** Somebody to do a thing for them, which is not a job to apply to. */
const SOMEONE_FOR = new RegExp(
  `\\b(?:need|find|looking for|recommend|hire|know|want|where can i (?:find|get)|is there|who is|whos|get) (?:me |us )?(?:an? |the |any |some )?(?:good |best |cheap |affordable |local )*(?:\\w+ )?${PRO}\\b${NOT_A_JOB}|^ (?:an? |any |best |good )?(?:\\w+ )?${PRO} (?:near me|that|who|open|in my area)\\b${NOT_A_JOB}`,
);

const FUNDS =
  /\b(?:grants?|loans?|microloans?|fund(?:s|ing|ed|raising)?|financ(?:e|ing)|investors?|investments?|borrow(?:ing)?|capital|scholarships?|invests?|pay for|afford|sponsors?(?:hip)?|accelerators?|incubators?|pre-?seed|seed (?:round|money|funding)|venture|angel (?:investors?|round))\b|\braise (?:money|an?|\$|cash|some|funds)\b|\b(?:money|cash|\$[\d,.]+k?) (?:for|to (?:start|open|build|buy|fix|grow|launch|make|expand|pay for|run|finish)) \b|\b\d[\d,.]*k? (?:for (?:my|our|an?|the)|to (?:start|open|build|buy|fix|grow|launch|make|expand|pay for|run|finish)) |\bpitch competitions?\b|\bprize money\b/;
/** A job with money in its name. */
const MONEY_WORK =
  /\b(?:grants? (?:writers?|writing|managers?|coordinators?)|loan (?:officers?|processors?|specialists?)|fund (?:managers?|accountants?)|fundrais(?:er|ing) (?:jobs?|managers?|coordinators?)|(?:investment|financ\w+) (?:bank\w*|analysts?|advis\w+)|venture capital (?:jobs?|analysts?)|capital one)\b/;

const JOBS =
  /\b(?:jobs?|hiring|hired|hires|hire (?:me|people|felons?|teens?|anyone)|hours (?:\w+ )?cut|let go from|got let go|gigs?|careers?|internships?|positions?|employment|employers?|openings? (?:for|at|in)|job openings?|apprentice(?:s|ships?)?|paycheck|laid ?off|got fired|was fired|been fired|unemployed|out of work|an hour|per hour|hourly|part.?time|full.?time|work from home|wfh)\b|\/ ?h(?:r|our)?\b|\b(?:first|second|third|1st|2nd|3rd|night|day|evening|weekend|overnight) shifts?\b|\b(?:need|find|want|looking for|get|any|for) (?:\w+ ){0,3}work\b(?! (?:on|with|together|space))|^ (?:any |some )?work (?:i|that|with|for) |\b(?:something|anything|somewhere|anywhere|whatever) (?:that |which |thats )?pay(?:s|ing)\b|\bwork (?:near|in|around|on weekends|nights|days|evenings|paying|that pays)\b|\b(?:openings?(?! (?:an?|my|our|up)\b)|roles?)\b/;
const JOB_EVENT =
  /\b(?:jobs?|careers?|hiring|recruiting|employment|resume|interview(?:ing)?) (?:fairs?|expos?|events?|workshops?|class(?:es)?|help night|clinics?)\b/;

const HAPPENING =
  /\b(?:tonight|whats (?:on|up|happening|going on)|what is (?:on|happening|going on)|going on|happening|things? to (?:do|see)|stuff to do|something to do|free stuff|shows?|class|classes|workshops?|lessons?|tournaments?|festivals?|concerts?|live music|story ?times?|trivia|yoga|karaoke|bingo|comedy|jazz|stand.?up|improv|dancing|salsa night|hikes?|hiking|fun run|5k|zumba|readings?|open mic|parades?|exhibits?|exhibitions?|galas?|hackathons?|conferences?|seminars?|webinars?|meet ?ups?|lectures?|book clubs?|fairs?|events?)\b/;

/** Something to do by name. It stays in the answer: "free yoga" is not any free event. */
const ACTIVITY =
  /\b(?:trivia|yoga|karaoke|bingo|comedy|improv|dancing|hik(?:es?|ing)|fun run|5k|zumba|parades?|book clubs?|hackathons?|tournaments?|story ?times?|open mic)\b/;

const SELLING =
  /\b(?:where|who|how|places?|somewhere|anywhere|shops?|stores?|spots?|markets?)\b.{0,40}\b(?:sell|selling|consign\w*|carry|stock|buys?)\b|\bconsign\w*\b|\bvendors?\b|\b(?:booths?|stalls?)\b|\b(?:commercial|shared|commissary|rental|community) kitchens?\b|\bkitchens? (?:to rent|for rent|space|rental|near|in|open|time)\b|\b(?:need|want|looking for|find|rent) (?:an? |some )?(?:\w+ )?(?:kitchen|studio)\b|^ (?:an? |and )?kitchen\b|\bfarmers? markets?\b|\b(?:craft|makers?|flea|holiday) (?:markets?|shows?)\b|\bmarkets? (?:that|to|for|near|in|around|taking|accepting)\b|\bpop.?ups?\b|\bwho will sell\b|\bstores? (?:that|who|to) (?:take|carry|sell|stock)\b|\b(?:in|into|on) (?:local )?(?:stores|store shelves|shops)\b|\bstudio space\b|\bsell .*\bat\b.*\b(?:markets?|shops?|stores?)\b/;

const GROUPS =
  "(?:compan(?:y|ies)|organi[sz]ations?|orgs?|non.?profits?|businesses|startups|employers|groups|charit(?:y|ies)|agenc(?:y|ies)|firms|foundations)";
const ABOUT_ONE =
  /^ (?:what|who|whats|whos) (?:is|are|does)? ?(?!(?:it|on|up|there|this|that|going|happening|open|hiring|new|the (?:best|weather|time|point|difference|cheapest))\b)(?!.*\b(?:do|for me)\b)(.{2,60}) $|\b(?:tell me about|info(?:rmation)? (?:on|about)|learn about|who runs|look up|profile of) (.{2,60}) $/;
const SOME_ORGS = new RegExp(
  `^ (?:(?:find|show|list|which|what|any|are there|looking for|local|buffalo|me|a list of|other|tech|small|big) )*(?:\\w+ )?${GROUPS} (?:in|that|who|doing|for|near|like|making|working|around|with|which|based|helping)\\b|\\b(?:list|directory) of (?:\\w+ )?${GROUPS}\\b`,
);

const THOSE_ORGS = new RegExp(
  `^ ${GROUPS} (?:doing|that|who|making|in|for|near|working)\\b`,
);

/** Somebody saying what they do or are about to do. */
const MINE =
  /\b(?:i|we|im|were|id|my|our)\b[^?]*\b(?:make|making|sell|selling|build|building|run|running|open|opening|start|starting|bake|create|design|grow|teach|write|writing|produce|roast|sew|cut|fix|paint|play|knit|cook)\b|^ (?:opening|starting|building|making|selling|launching|creating|writing|growing|recording|designing)\b|^ (?:thinking (?:about|of)|an? idea for|idea for)\b|\b(?:have|got|had) an idea\b|^ an? \w+/;
const AT_LEAST =
  /\b(?:at least|over|more than|minimum|above|or more|or better|plus)\b/;
/** Whatever it is, they said they're building it. */
const MAKING_IT =
  /^ (?:(?:im|i am|were|we are|we|i) )?(?:building|making|designing|creating|developing|inventing|prototyping) (?:an?|my|our|some|the) \w/;
/** "Who needs forklift drivers" is asking for the employer. */
const WANTED =
  /^ (?:whos|who|anyone|anybody|which \w+|what \w+) (?:is |are |else )?(?:needs?|needing|wants?|taking|takes|looking for|hires?|hiring)\b/;
/** A role and nothing else: "dental assistant", "remote customer service". */
const ONLY_A_ROLE = new RegExp(
  `^ (?:[a-z-]+ ){0,3}?${ROLE_NAMES.source} $`,
  "iu",
);
/** "My band wants more shows" is about the band. */
const THEIRS =
  /^ (?:my|our) ((?:\w+ ){1,3}?)(?:wants?|needs?|is|has|could|cant|should|got) /;
const NOTHING_SAID =
  /^ (?:help(?: me)?|i dont know|idk|dunno|test(?:ing)?|what|why|how|yes|no|maybe|stuff|something|anything|not sure|who are you|what is this|what can you do|whats this|)\s*$/;

const HIRE =
  /\b(?:i|we)? ?(?:need|hiring|hire|looking to hire|want to hire|looking for) (?:an? |another |two |three |\d+ |some |my first )?([a-z][a-z -]{2,30}?)\b(?: for (?:my|our)| at (?:my|our)| in (?:my|our)| to help| part| full|,| $)/;
const HAND =
  /\b(baker|cook|chef|cashier|driver|welder|machinist|developer|designer|engineer|electrician|plumber|mechanic|server|bartender|barista|manager|assistant|helper|teacher|tutor|nurse|cleaner|sales ?person|bookkeeper|technician|intern|carpenter|dish ?washer|landscaper|laborer|stylist|barber|contractor|employee|worker|staff|someone|somebody|people)s?\b/;
const ANYONE = /^(?:someone|somebody|people)$/;
/** Who they want to take on, when they run something and need a hand. */
export function hiring(said: string): string | undefined {
  const s = plainWords(asked(said));
  if (
    (/\b(?:jobs?|work)\b/.test(s) && !/\b(?:hire|hiring)\b/.test(s)) ||
    // "Hiring welders right now" is somebody looking for who is.
    /^ hiring (?!an? ).*\b(?:now|today|near me|near|asap)\b/.test(s)
  ) {
    return undefined;
  }
  const boss =
    /\b(?:looking to hire|want to hire|need to hire|hiring an?|hire an?)\b/.test(
      s,
    ) ||
    /^ (?:im |we are |were )?hiring (?!now|near|in\b|right|today)/.test(s) ||
    /\b(?:run|own|have) (?:an?|my) (?!.*\bjob\b)/.test(s) ||
    /\bmy (?:shop|business|company|bakery|restaurant|crew|store|cafe|farm)\b/.test(
      s,
    );
  const role = HIRE.exec(s)?.[1];
  const hand = boss && role ? HAND.exec(role)?.[1] : undefined;
  if (hand && ANYONE.test(hand)) {
    return /\bhir(?:e|ing)\b/.test(s) ? "somebody" : undefined;
  }
  return hand;
}

/** "I want to be a truck driver" is a job hunt, put the way the rest of this reads one. */
export function toBecome(said: string): string {
  const be =
    /\b(?:want|like|hope|trying|going) to (?:be|become) (?:an? )?([a-z ]{3,30})/i.exec(
      said,
    )?.[1];
  return be &&
    !/founder|artist|author|owner|entrepreneur|writer|boss|musician/i.test(be)
    ? `looking for a ${be.trim()} job`
    : said;
}

/** The one thing a clause asks for. The order is what settles a tie. */
function wantOf(t: string, whole: boolean): Want {
  const s = plainWords(t);
  if (NOTHING_SAID.test(s)) {
    return "unclear";
  }
  const jobNoun = JOBS.test(s) && !JOB_EVENT.test(s);
  if (PAPERWORK.test(s) && !jobNoun) {
    return "steps";
  }
  if (THOSE_ORGS.test(s) && !jobNoun && !FUNDS.test(s)) {
    return "organization";
  }
  if (isBuilding(s)) {
    return "make";
  }
  if (
    CITY_RECORDS.test(s) ||
    (ADDRESS.test(s) && !jobNoun && !HAPPENING.test(s) && !SELLING.test(s))
  ) {
    return "records";
  }
  if (whole && hiring(t)) {
    return "hire";
  }
  if (WANTED.test(s) && workIn(s)) {
    return "job";
  }
  if (MEETING.test(s) && !jobNoun) {
    return "meet";
  }
  if (GETTING.test(s)) {
    return "steps";
  }
  if (OFFICE.test(s) && !HOLDS.test(s) && !jobNoun && !FUNDS.test(s)) {
    return "steps";
  }
  if (NOT_HERE.some(([, re]) => re.test(s)) && !jobNoun) {
    return "elsewhere";
  }
  if (SOMEONE_FOR.test(s) && !jobNoun) {
    return "elsewhere";
  }
  if (MONEY_WORK.test(s)) {
    return "job";
  }
  const needs = amount(s);
  if (
    (FUNDS.test(s) && !(jobNoun && asksForOpenings(s))) ||
    (needs &&
      needs.n >= 500 &&
      !jobNoun &&
      /\b(?:need|raise|borrow|get|find|looking for)\b/.test(s) &&
      !/\b(?:pays?|paying|salary|a year|work)\b/.test(s))
  ) {
    return "funding";
  }
  if (JOB_EVENT.test(s)) {
    return "event";
  }
  // A least amount beside a kind of work is pay: "at least 70k software".
  if (needs && !MINE.test(s) && AT_LEAST.test(s) && workIn(s)) {
    return "job";
  }
  const theirs = THEIRS.exec(s)?.[1];
  if (theirs && guess(theirs) && !/\b(?:jobs?|hired|work)\b/.test(s)) {
    return "make";
  }
  const { goods, tech, own } = madeIn(t);
  const making = goods || tech || own;
  if (wantsWork(t) || (jobNoun && !making)) {
    return "job";
  }
  const timed = readTime(s, TODAY).window !== null;
  if (SELLING.test(s) && !(timed && !/\b(?:sell|vend|booth|stall)/.test(s))) {
    return "sell";
  }
  if (whole && /^ sell\b/.test(s)) {
    return "sell";
  }
  if (HAPPENING.test(s) || EVENT_WORDS.test(s)) {
    if (!(MINE.test(s) && !timed) || topicIn(s) === undefined) {
      return "event";
    }
  }
  if (NEW_TO_IT.test(s) && !making && !topicIn(s) && !HAPPENING.test(s)) {
    return "job";
  }
  if (jobNoun && !MINE.test(s) && !(making && holdsJob(s))) {
    return "job";
  }
  if (SOME_ORGS.test(s) || ABOUT_ONE.test(s)) {
    return "organization";
  }
  if (timed && !MINE.test(s)) {
    return "event";
  }
  // A role or a trade on its own: "bank teller", "nurse days only".
  const work = workIn(s);
  // "I tutor math" is what they do, not what they are after.
  if (work && guess(t) && new RegExp(`^ (?:i|we) ${work.words}`).test(s)) {
    return "make";
  }
  if (
    !own &&
    !tech &&
    !(goods && holdsJob(s)) &&
    work &&
    (ROLE_NAMES.test(s) ||
      saysRole(t) ||
      REMOTE.test(s) ||
      work.words.length === s.trim().length ||
      shiftsIn(s).shift) &&
    !/\b(?:business|company|services?|shop)\b/.test(s)
  ) {
    return "job";
  }
  if (!making && !work && ONLY_A_ROLE.test(s) && !MINE.test(s)) {
    return "job";
  }
  if (MINE.test(s) && (making || guess(t) || OWN.test(t))) {
    return "make";
  }
  if (work && !making) {
    return "job";
  }
  return making || guess(t) || MAKING_IT.test(s) ? "make" : "unclear";
}
/** Only whether a time was named matters there, so any day will do. */
const TODAY = "2026-01-05";

const CLAUSE = /,(?!\d)|;|\.\s| and | then | plus | but /i;
/** Everything the words ask for, the main one first. */
function wantsOf(t: string): Want[] {
  const whole = wantOf(t, true);
  const parts = t
    .split(CLAUSE)
    .map((part) => part.trim())
    .filter((part) => part.length > 2);
  if (
    parts.length < 2 ||
    whole === "records" ||
    whole === "hire" ||
    whole === "unclear" ||
    whole === "elsewhere"
  ) {
    return [whole, ...soldToo(t, whole)];
  }
  const { goods, tech, own } = madeIn(t);
  const sideline = goods || tech || own;
  const said: Want[] = [
    ...new Set(
      parts
        // "I work full time" beside what they make is a job they have.
        .filter((part) => !(sideline && holdsJob(part)))
        .map((part) => wantOf(part, false))
        .filter((want) => want !== "unclear" && want !== "elsewhere"),
    ),
  ];
  const making =
    whole === "make" ||
    (said.includes("make") && (sideline || guess(t) !== undefined));
  const asks = said.filter((want) => want !== "make");
  if (!making) {
    return said.includes(whole) ? said : [whole, ...asks];
  }
  if (whole === "job" || whole === "sell" || whole === "steps") {
    return [whole, ...asks.filter((want) => want !== whole)];
  }
  // "I run a garden and need funding" asks for one thing: the funding.
  const wanted = asks.filter((want) => want !== "job");
  return wanted.length === 1 && wanted[0] !== "sell" && whole !== "make"
    ? [wanted[0]!, "make"]
    : [...new Set<Want>(["make", ...wanted, ...soldToo(t, "make")])];
}
/** Somebody selling what they make is also after somewhere to sell it. */
const soldToo = (t: string, whole: Want): "sell"[] =>
  whole === "make" &&
  madeIn(t).goods &&
  /\b(?:sell|selling|vend)\b/.test(t) &&
  !madeIn(t).tech
    ? ["sell"]
    : [];

/* ---------- the filters ---------- */
/** Words that ask, join or point, and say nothing to look for. */
const FILLER = new Set(
  "a about after all also am an and any anybody anyone anything are area around as asap at available be been best better but buffalo by can city close closer could couple day days did do does doing dont else everything find for fast from get getting give go going good got great have having help here hey hour how i id if im in into is it its ive just kind know let like list little living local look looking lot make making many may maybe me minimum more most much my near nearby need needs new next no not now of off ok okay old on one ones only open or our out over own paid pay paying pays people per place places please pls possible quick quickly really right run running see seeking show so some somebody someone something soon stuff sure take taking tell than thanks that the their them then there these they thing things this those to today too town try trying under up us use very want wanted wants was way we week were western what whats when where which while who whos will with without wny work working would year years yes york you your least plus starting start started help hoping able type kinds currently really tomorrow tonight weekend morning live home daily dollars bucks ill wont cant isnt theres part full time hire hiring job jobs role roles position positions opening openings career careers gig gigs event events hourly salary employment".split(
    " ",
  ),
);
function leftIn(s: string): string[] {
  return (
    s
      .replace(/\$?\b[\d,.]+(?:k|hr|h)?\b/g, " ")
      // A number inside a name stays: "43north".
      .replace(/[^a-z0-9& -]+/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 1 && !FILLER.has(word) && word !== "&")
  );
}
const cut = (s: string, ...gone: (RegExp | string | undefined)[]): string =>
  gone.reduce<string>(
    (rest, one) =>
      one === undefined
        ? rest
        : one instanceof RegExp
          ? rest.replace(new RegExp(one.source, "g"), " ")
          : rest.replaceAll(one, " "),
    s,
  );

const EMPLOYER =
  /\b(?:jobs?|work(?:ing)?|openings?|positions?|hiring|careers?|roles?|\w+) at (?!an?\b|my\b|the (?:plant|mall|moment)|night|home|least|any\b|\$|\d)((?:the )?[a-z0-9&.-]+(?: (?!in\b|near\b|part\b|full\b|for\b|with\b|on\b|paying\b|that\b|no\b|around\b)[a-z0-9&.-]+){0,4})|^ (?:is|are) (.{2,40}?) (?:still |now |currently )?hiring\b|^ (?:who|what|which) (?:jobs|roles) (?:does|do) (.{2,40}?) have\b/;
const TEEN = /\b1[3-7][ -]year[ -]olds?\b|\bunder 18\b|\bteen(?:ager)?s?\b/;

interface Known {
  readonly today: string;
  readonly towns: readonly string[];
}
type Draft = { -readonly [K in keyof Filters]: Filters[K] };

function jobFilters(s: string, f: Draft): string {
  let rest = s;
  const pay = amount(rest);
  if (pay) {
    const per = pay.unit ?? "hour";
    const n = per === "year" && pay.n < 500 ? pay.n * 1000 : pay.n;
    f[isCeiling(rest) ? "most" : "least"] = n;
    f.per = per;
    rest = cut(rest, pay.at);
  }
  if (NO_DEGREE.test(rest)) {
    f.noDegree = true;
    rest = cut(rest, NO_DEGREE);
  }
  if (NEW_TO_IT.test(rest)) {
    f.newToIt = true;
    rest = cut(rest, NEW_TO_IT);
  }
  if (REMOTE.test(rest)) {
    f.remote = true;
    rest = cut(rest, REMOTE);
  }
  const hours = shiftsIn(rest);
  if (hours.shift) {
    f.shift = hours.shift;
  }
  if (hours.without.length) {
    f.without = SHIFTS.filter((shift) => hours.without.includes(shift));
  }
  rest = hours.rest;
  if (PART_TIME.test(rest)) {
    f.hours = "part_time";
  } else if (FULL_TIME.test(rest)) {
    f.hours = "full_time";
  }
  rest = cut(rest, PART_TIME, FULL_TIME, /\bshifts?\b/);
  const at = EMPLOYER.exec(rest);
  const employer = (at?.[1] ?? at?.[2] ?? at?.[3])?.trim();
  if (employer && !workIn(` ${employer} `)?.words.includes(employer)) {
    f.employer = employer;
    rest = cut(rest, ` ${employer} `);
  }
  const found = workIn(rest);
  if (found) {
    f.work = found.work.id;
    // The whole word goes: "weld" named it, and "ing" is not a word left over.
    rest = cut(rest, new RegExp(`(?:${found.work.says.source})\\w*`));
  }
  return cut(
    rest,
    /\b(?:laid ?off|lost my job|got|was|been|fired|unemployed|out of work|yesterday|money|broke|resume|jobless|paycheck|between|employers?|employment|nobody|places?|plant|internships?|summer|college|students?|apprentice(?:s|ships?)?|gonna|interview|closed|line)\b/,
  );
}

const MONEY_KIND: readonly (readonly [Filters["money"], RegExp])[] = [
  ["grant", /\b(?:grants?|scholarships?)\b/],
  ["loan", /\b(?:loans?|microloans?|borrow(?:ing)?)\b/],
  ["accelerator", /\baccelerators?\b/],
  ["incubator", /\bincubators?\b/],
  ["competition", /\b(?:pitch )?(?:competitions?|contests?|prizes?)\b/],
  ["investment", /\b(?:invest(?:ors?|ment|ments)?|angel|venture|vc|seed)\b/],
];
const MONEY_WORDS =
  /\b(?:grants?|scholarships?|loans?|microloans?|borrow(?:ing)?|accelerators?|incubators?|competitions?|invest(?:ors?|ments?)?|angel|venture|vc|seed|round|money|cash|fund(?:s|ing|ed|raising)?|financ(?:e|ing)|capital|raise|sponsor(?:s|ship)?|dollars|bucks|grand|business(?:es)?|small|startups?|company|companies|idea|project|pitch|gives?|who|apply|buy|expand|grow|launch|build|open)\b/;

const ORG_ASKS =
  /\b(?:what|who|whats|whos|is|are|does|tell me about|info(?:rmation)?|learn about|look up|profile of|which|list|directory|compan(?:y|ies)|organi[sz]ations?|orgs?|non.?profits?|businesses|startups|employers|groups|charit(?:y|ies)|agenc(?:y|ies)|firms|foundations|helps?|helping|makes?|making)\b/;

function filtersOf(t: string, wants: readonly Want[], known: Known) {
  const f: Draft = {};
  let rest = plainWords(t);
  const has = (...some: Want[]) => some.some((want) => wants.includes(want));
  const first = wants[0];
  const town = townIn(rest, known.towns);
  const away = town ? undefined : awayIn(rest);
  if (first !== "elsewhere" && first !== "unclear") {
    if (town && !(town === "Buffalo" && !/\bin buffalo\b/.test(rest))) {
      f.town = town;
    }
    if (away) {
      f.away = away;
    }
  }
  rest = cut(rest, town?.toLowerCase(), away);
  if (has("event", "meet")) {
    const { window, rest: untimed } = readTime(rest, known.today);
    if (window) {
      f.from = window.from;
      f.to = window.to;
      f.when = window.label;
      rest = untimed;
    }
    const topic = topicIn(rest);
    if (/\bfree\b/.test(rest)) {
      f.free = true;
    }
    if (topic && topic.topic !== "free") {
      f.topic = topic.topic;
    } else if (/\bbusiness\b/.test(rest)) {
      f.topic = "small-business";
    }
    const left = leftIn(
      cut(
        rest,
        topic?.re,
        ACTIVITY.test(rest) ? undefined : HAPPENING,
        /\b(?:free|meet|hang ?out|networking|small|business|owners?|other|friends|partners?|mentors?|technical|coming|folks|upcoming|app|band|join)\b/,
      ),
    );
    if (first === "event" && !f.topic && left.length) {
      f.about = left.join(" ");
      return { f, left: [] };
    }
    if (first === "event" || first === "meet") {
      return { f, left };
    }
  }
  if (has("funding")) {
    const need = amount(rest);
    if (need && need.n >= 500) {
      f.amount = need.n;
      if (first === "funding" || first === "make") {
        rest = cut(rest, need.at);
      }
    }
    const kind = MONEY_KIND.find(([, re]) => re.test(rest))?.[0];
    if (kind) {
      f.money = kind;
    }
    if (first === "funding") {
      const left = leftIn(cut(rest, MONEY_WORDS));
      if (left.length) {
        f.about = left.join(" ");
      }
      return { f, left: [] };
    }
  }
  if (has("sell", "make")) {
    const makes = makesOf(rest);
    if (makes) {
      f.makes = makes;
    }
  }
  if (has("sell")) {
    const place = (
      [
        ["kitchen", /\bkitchens?\b/],
        ["market", /\b(?:markets?|booths?|stalls?)\b/],
        ["studio", /\bstudios?\b/],
        ["shop", /\b(?:shops?|stores?|consign\w*)\b/],
      ] as const
    ).find(([, re]) => re.test(rest))?.[0];
    if (place) {
      f.place = place;
    }
    if (/\b(?:taking|accepting|open now|open right now)\b/.test(rest)) {
      f.taking = true;
    }
    if (first === "sell") {
      const left = leftIn(
        cut(
          rest,
          ...MADE.map(([, re]) => re),
          SELLING,
          /\b(?:sell|selling|sold|vendors?|markets?|farmers?|farm|goods|shops?|stores?|kitchens?|studios?|booths?|stalls?|spots?|spaces?|rent|carry|stock|buys?|commercial|shared|consignment|makers?|hot|hats?|makes?|made)\b/,
        ),
      );
      if (left.length && !f.makes && !f.place) {
        f.about = left.join(" ");
        return { f, left: [] };
      }
      return { f, left };
    }
  }
  if (first === "job") {
    const left = leftIn(jobFilters(rest, f));
    if (left.length && !f.work && !f.employer) {
      f.about = left.slice(0, 4).join(" ");
      return { f, left: left.slice(4) };
    }
    const teen = TEEN.exec(rest)?.[0];
    return { f, left: teen ? [teen, ...left] : left };
  }
  if (first === "hire") {
    const role = hiring(t);
    const work = role ? workIn(` ${role} `) : undefined;
    if (work) {
      f.work = work.work.id;
    } else if (role) {
      f.about = role;
    }
    return { f, left: [] };
  }
  if (first === "steps") {
    const left = leftIn(
      cut(
        rest,
        /\b(?:permits?|licen[sc](?:es?|ed|ing)|certificates?|certified|legally|legal|illegal|allowed|register(?:ing)?|registration|become|apply|file|filing|form|forming|sell|selling)\b/,
      ),
    );
    if (left.length) {
      f.about = left.join(" ");
    }
    return { f, left: [] };
  }
  if (first === "records") {
    const address = ADDRESS.exec(rest)?.[0];
    if (address) {
      f.about = address.trim();
    }
    return { f, left: [] };
  }
  if (first === "organization") {
    const left = leftIn(cut(rest, ORG_ASKS));
    if (left.length) {
      f.about = left.join(" ");
    }
    return { f, left: [] };
  }
  if (first === "elsewhere") {
    const what =
      NOT_HERE.find(([, re]) => re.test(rest))?.[0] ??
      `a way to find ${new RegExp(PRO).exec(rest)?.[0] ?? "someone for that"}`;
    f.about = what;
    return { f, left: [] };
  }
  return { f, left: first === "unclear" ? leftIn(rest) : [] };
}

/** What a request asks for, the filters in it, and the words that went unused. */
export function readRequest(said: string, known: Known): Reading {
  const t = asked(toBecome(said));
  const wants = t ? wantsOf(t) : (["unclear"] as Want[]);
  const [want = "unclear", ...also] = wants;
  const { f, left } = filtersOf(t, wants, known);
  return {
    request: said.trim(),
    want,
    also,
    filters: f,
    unused: [...new Set(left)],
  };
}
