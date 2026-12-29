/** Kinds of work, by the words people say and the words postings use. */

import { isBuilding, OWN, PRODUCT, TECH } from "./making";
import { plainWords } from "./said";

export interface Occupation {
  readonly id: string;
  /** What it is called on screen and in a search: "nursing", "warehouse". */
  readonly label: string;
  /** How somebody says it. */
  readonly says: RegExp;
  /** A posting whose title has this is that work. */
  readonly title: RegExp;
  /** Title words, theirs first and neighbouring work after. */
  readonly words: readonly string[];
}

const of = (
  id: string,
  label: string,
  says: RegExp,
  title: RegExp,
  words: readonly string[],
): Occupation => ({ id, label, says, title, words });

/** The first one said wins, so a narrower kind comes before a wider one. */
export const WORK: readonly Occupation[] = [
  of(
    "customer-service",
    "customer service",
    /\b(customer (?:service|support|care)|call cent(?:er|re))\b/,
    /\b(customer (?:service|support|care|success)|call cent(?:er|re))/,
    ["customer service", "customer support", "call center", "customer care"],
  ),
  of("welding", "welding", /\bweld/, /\b(weld|brazer|solder)/, [
    "weld",
    "fabricat",
    "brazer",
    "solder",
    "machinist",
    "cnc",
    "millwright",
    "assembler",
    "maintenance mech",
  ]),
  of(
    "machining",
    "machinist",
    /\b(machinists?|machining|cnc|machine (?:operator|shop)s?|toolmakers?|tool and die)\b/,
    /\b(machinist|cnc|toolmaker|tool and die|machine operator)/,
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
  ),
  of(
    "pharmacy",
    "pharmacy",
    /\bpharmac(?:y|ies|ists?)\b/,
    /\bpharmac(?:y|ist)/,
    ["pharmac"],
  ),
  of(
    "nurse-aide",
    "nurse aide",
    /\b(cnas?|certified nursing|nursing assistants?|nurse(?:'?s)? aides?|patient care|home health aides?|hha|caregivers?)\b/,
    /\b(certified nursing|nursing assist|nurse aide|patient care|home health|home care|cna)\b/,
    [
      "certified nursing",
      "nursing assist",
      "nurse aide",
      "patient care",
      "home health",
      "home care",
    ],
  ),
  of(
    "practical-nursing",
    "LPN",
    /\b(lpns?|licensed practical)\b/,
    /\b(lpn|licensed practical)/,
    ["lpn", "licensed practical"],
  ),
  of(
    "nursing",
    "nursing",
    /\b(nurses?|nursing|rns?|registered nurses?)\b/,
    /\b(nurse|nursing|rn|lpn|licensed practical)\b/,
    ["registered nurse", "nurse", "rn", "lpn", "licensed practical", "nursing"],
  ),
  of(
    "phlebotomy",
    "phlebotomy",
    /\b(phlebotom\w*|blood draw\w*)\b/,
    /\bphlebotom/,
    ["phlebotom", "laboratory", "medical assistant"],
  ),
  of(
    "medical-office",
    "medical office",
    /\b(medical (?:billing|billers?|coding|coders?|records?|receptionists?|secretar\w*|assistants?|office))\b/,
    /\b(medical (?:bill|cod|record|reception|secretar|assistant|office)|patient (?:access|registr))/,
    ["medical", "patient access", "billing"],
  ),
  of(
    "childcare",
    "childcare",
    /\b(day ?care|child ?care|preschool|nanny|child care)\b/,
    /\b(day ?care|child ?care|preschool|early childhood|infant|toddler)/,
    ["daycare", "child care", "childcare", "preschool", "early childhood"],
  ),
  of(
    "teaching",
    "teaching",
    /\b(tutor|teach|school aide)/,
    /\b(tutor|teacher|teaching|instructor)/,
    ["tutor", "teacher", "teaching", "instructor", "teacher aide"],
  ),
  of(
    "driving",
    "driver",
    /\b(cdl|truck(?:er|ing)?s?|(?<!forklift )drivers?|driving|delivery|courier)\b/,
    /\b(driver|cdl|delivery|courier)/,
    ["driver", "cdl", "delivery", "courier"],
  ),
  of(
    "baking",
    "baker",
    /\b(bakery|bakers?|baking|pastry)\b/,
    /\b(baker|bakery|pastry)/,
    ["baker", "pastry", "cook", "food service"],
  ),
  of(
    "cooking",
    "cook",
    /\b((?:line |prep )?cooks?|cooking|chefs?|dishwash\w*|kitchen (?:staff|help|work|job)s?)\b/,
    /\b(cook|chef|dishwash|kitchen|culinary)/,
    ["cook", "chef", "kitchen", "dishwash", "food service"],
  ),
  of(
    "serving",
    "server",
    /\b(waitress(?:es)?|waiters?|servers?|bartend\w*|baristas?|restaurant (?:work|jobs?))\b/,
    /\b(waitress|waiter|server|bartend|barista|host(?:ess)?\b)/,
    ["server", "waitress", "waiter", "bartend", "barista", "food service"],
  ),
  of(
    "warehouse",
    "warehouse",
    /\b(warehous\w*|forklift\w*|packag\w*|packers?|pickers?|material handlers?|shipping|stockers?)\b/,
    /\b(warehouse|forklift|material handler|packag|picker|packer|shipping|order select)/,
    [
      "warehouse",
      "forklift",
      "material handler",
      "packag",
      "picker",
      "shipping",
    ],
  ),
  of(
    "retail",
    "retail",
    /\b(cashiers?|retail|sales associates?|store (?:associates?|clerks?|work|jobs?)|grocery)\b/,
    /\b(cashier|retail|sales associate|store associate|store clerk|merchandis)/,
    ["cashier", "retail", "sales associate", "store associate"],
  ),
  of(
    "software",
    "software",
    /\b(software|developers?|programmers?|programming|coding|coders?|web dev|front ?end|back ?end)\b/,
    /\b(software|developer|programmer|front ?end|back ?end|full ?stack)/,
    ["software", "developer", "programmer"],
  ),
  of(
    "electrical",
    "electrician",
    /\b(electricians?|electrical)\b/,
    /\belectric/,
    ["electric"],
  ),
  of("plumbing", "plumber", /\b(plumb\w*|pipefitt\w*)\b/, /\b(plumb|pipefit)/, [
    "plumb",
    "pipefit",
  ]),
  of("hvac", "HVAC", /\b(hvac|refrigeration)\b/, /\b(hvac|refrigeration)/, [
    "hvac",
    "refrigeration",
  ]),
  of(
    "accounting",
    "accounting",
    /\b(accountants?|accounting|bookkeep\w*|payroll|cpa)\b/,
    /\b(accountant|accounting|bookkeep|accounts (?:payable|receivable)|payroll|audit)/,
    ["account", "bookkeep"],
  ),
  of(
    "banking",
    "bank",
    /\b(bank(?:ing|er|ers)?|tellers?)\b/,
    /\b(bank|teller|branch)/,
    ["bank", "teller"],
  ),
  of(
    "cleaning",
    "cleaning",
    /\b(clean(?:ing|ers?)|janitor\w*|housekeep\w*|custodia\w*)\b/,
    /\b(cleaner|cleaning|janitor|housekeep|custodia|environmental services)/,
    ["clean", "janitor", "housekeep", "custodia"],
  ),
  of(
    "security",
    "security",
    /\b(security(?: guards?| officers?)?)\b/,
    /\bsecurity\b(?! engineer| analyst)/,
    ["security"],
  ),
  of(
    "maintenance",
    "maintenance",
    /\b(maintenance|mechanics?|technicians?|auto repair)\b/,
    /\b(maintenance|mechanic|technician)/,
    ["maintenance", "mechanic", "technician"],
  ),
  of(
    "construction",
    "construction",
    /\b(construction|carpent\w*|labou?rers?|roof(?:er|ers|ing)|mason\w*)\b/,
    /\b(construction|carpent|labou?rer|roofer|mason)/,
    ["construction", "carpent", "laborer"],
  ),
  of(
    "social-work",
    "social work",
    /\b(social work(?:ers?)?|case (?:managers?|workers?)|counsell?ors?)\b/,
    /\b(social work|case (?:manager|worker)|counselor)/,
    ["social work", "case manager", "counselor"],
  ),
  of(
    "legal",
    "legal",
    /\b(paralegals?|legal (?:assistant|secretary|aide)s?|attorneys?|lawyers?)\b/,
    /\b(paralegal|legal|attorney|lawyer|counsel\b)/,
    ["paralegal", "legal", "attorney"],
  ),
  of(
    "design",
    "design",
    /\b((?:graphic |web |ux |ui |product )?designers?)\b/,
    /\bdesigner/,
    ["designer"],
  ),
  of("engineering", "engineer", /\bengineer(?:s|ing)?\b/, /\bengineer/, [
    "engineer",
  ]),
  of("marketing", "marketing", /\bmarketing\b/, /\bmarketing/, ["marketing"]),
  of("sales", "sales", /\b(sales(?:person|people| reps?)?)\b/, /\bsales\b/, [
    "sales",
  ]),
  of(
    "office",
    "office",
    /\b(office|admin(?:istrative)?|receptionists?|secretar(?:y|ies)|data entry|clerical|clerks?|front desk)\b/,
    /\b(office|administrative|receptionist|clerk|secretary|data entry|front desk)/,
    ["office", "admin", "receptionist", "clerk", "secretary", "data entry"],
  ),
  of(
    "production",
    "production",
    /\b(factory|assembl(?:y|ers?)|production|manufacturing)\b/,
    /\b(assembl|production|manufacturing|machine operator)/,
    ["production", "assembl", "manufactur", "machine operator"],
  ),
];

const BY_ID = new Map(WORK.map((work) => [work.id, work]));
export const occupation = (id: string | undefined): Occupation | undefined =>
  id === undefined ? undefined : BY_ID.get(id);
const NOT_THIS =
  /\b(not|no|no more|except|besides|anything but|other than|sick of|tired of|leaving|hate) (\w+)\b/g;
/** The kind of work somebody names, and the words that named it. */
export function workIn(
  text: string,
): { work: Occupation; words: string } | undefined {
  for (const work of WORK) {
    // "Not retail" names the work they don't want.
    const words = work.says.exec(
      text.replace(NOT_THIS, (_, not: string, what: string) =>
        work.says.test(` ${what} `) ? " " : `${not} ${what}`,
      ),
    )?.[0];
    if (words) {
      return { work, words };
    }
  }
  return undefined;
}
/** Work already named in a search, such as "nursing" or "warehouse amherst". */
export function workSearched(
  query: string,
): { work: Occupation; rest: string } | undefined {
  const text = ` ${query.toLowerCase().trim()} `;
  const work = WORK.find(({ label }) =>
    text.includes(` ${label.toLowerCase()} `),
  );
  return work
    ? {
        work,
        rest: text.replace(` ${work.label.toLowerCase()} `, " ").trim(),
      }
    : undefined;
}
export const isWork = (work: Occupation, title: string): boolean =>
  work.title.test(title.toLowerCase());

/* ---------- are they after a job, or only mentioning one ---------- */
const NEG = String.raw`(?:no|not|without|don'?t have|do not have|never (?:had|got)|haven'?t got|lack(?:ing)?|can'?t|cannot|do not|don'?t)`;
export const negated = (t: string, what: string) =>
  new RegExp(
    `\\b${NEG}(?: (?:a|an|any|my|want(?: to)?|have|got|get|need|looking for|finish(?:ed)?|yet))*[ ]+(?:${what})\\b`,
  ).test(t);
const SEEKING =
  /\b(jobs?|hired|hiring|career|shifts?|laid[- ]?off|lost my (job|position)|resume|employ(er|ment|ed)?|apprentice(ship)?|paycheck|unemployed|out of work|salary|wage)\b|\b(need|looking for|find|want|get)\b[^.]{0,20}\bwork\b|\bwork(ing)? (as|for)\b|\ban hour\b|\/\s?h(r|our)\b|\bper hour\b|\bhourly\b|\b(full|part)[- ]time\b|\b(want|trying|going) to (become|be) (a|an) (rn|lpn|cna|nurse|welder|electrician|teacher|driver|machinist|cook|developer)\b/;
/** A job they already hold is not one they are looking for: "I work full time", "my day job", "after work". */
const HOLDING =
  /\b(?:(?:but |and |while |though |because )?(?:i |i'm |i am )?(?:also |still |currently |already )*(?:work(?:ing|s)?|employed)(?: at (?:it|a|an|the|my)(?: [a-z]+)?)?(?: a)? (?:full|part)[- ]time(?: jobs?| hours)?|(?:have|got|with|keep(?:ing)?|around|on top of|besides|quit(?:ting)?|leave|leaving|tired of|hate|outside|after|before) (?:of )?(?:a |my |the )(?:own )?(?:full[- ]time |part[- ]time |day |regular |other |current |office |9 to 5 )*(?:job|work|shift)s?|(?:my|a) (?:day|regular|full[- ]time|other) job|(?:after|before) work|(?:i )?work (?:nights|days|weekends)(?: as (?:a |an )?[a-z]+)?|(?:i )?(?:still )?work(?:ing)? (?:as|at|for) (?:a |an |the )?[a-z]+(?: [a-z]+)?|(?:full|part)[- ]time)\b/g;
/** Said outright: they want to be hired. */
const HIRE_ME =
  /\b(jobs?|hired|hiring|laid[- ]?off|unemployed|out of work|between jobs|resume|apprentice(ship)?)\b|\b(need|looking for|find|want|get)\b[^.]{0,12}\bwork\b/;

/** Every mention of work in it is a job they have, not one they want. */
export const holdsJob = (text: string): boolean =>
  text.replace(HOLDING, " ") !== text &&
  !HIRE_ME.test(text.replace(HOLDING, " "));

export interface Made {
  readonly topics: ReadonlySet<string>;
  readonly makes: readonly string[];
  /** Goods, food, art or a service somebody could pay for. */
  readonly goods: boolean;
  /** Software, a device or anything they call a startup. */
  readonly tech: boolean;
  /** Said outright: they are starting or selling something. */
  readonly own: boolean;
}
/** What a text says somebody makes. */
export function madeIn(text: string): Made {
  const topics = new Set<string>();
  const makes: string[] = [];
  for (const [tags, says] of PRODUCT) {
    const words = says.exec(text)?.[0];
    if (words) {
      tags.forEach((tag) => topics.add(tag));
      makes.push(words);
    }
  }
  for (const [tags, says] of TECH) {
    if (says.test(text)) {
      tags.forEach((tag) => topics.add(tag));
    }
  }
  return {
    topics,
    makes,
    goods: ["goods", "food", "crafts", "art", "farm", "service", "cart"].some(
      (tag) => topics.has(tag),
    ),
    tech: topics.has("startup"),
    own: OWN.test(text),
  };
}
const noJob = (text: string) =>
  negated(text, "a job|job|jobs") ||
  /\bquit(?:ting)? (my|the) job\b/.test(text);
const ROLE =
  /\b(i'?m|i am|am|as) (a |an )?(certified |licensed )?(welder|machinist|cna|nursing assistant|lpn|rn|nurse|driver|cook|electrician|mechanic|cashier|teacher|janitor)\b|\b(cna|welder|machinist) (now|looking)\b|^(a )?(welder|cna|machinist|driver|cashier)\b|\b(find|need|want|get) (a )?(tutor|welding|nursing|driving|teaching) (job|work|position)\b/;
/** Somebody saying what they do for work: "I'm a welder". */
export const saysRole = (text: string): boolean => ROLE.test(text);
const LIMITS =
  /\b(no car|licen[cs]e|nights?|part[- ]time|full[- ]time|experience|degree)\b|\bwork (?:near|in|around|close to)\b|\bwant to \w+ (?:for a living|full[- ]time)\b/;
/** Whether they want to be hired. Something to make or sell wins over a job they only mention. `paid` is a wage they named. */
export function wantsWork(text: string, paid = false): boolean {
  if (isBuilding(plainWords(text))) {
    return false;
  }
  const { goods, tech, own } = madeIn(text);
  const making = goods || tech || own;
  if (noJob(text)) {
    return !making && saysRole(text);
  }
  if (making) {
    return HIRE_ME.test(text.replace(HOLDING, " "));
  }
  return (
    SEEKING.test(text) ||
    saysRole(text) ||
    paid ||
    (LIMITS.test(text) && workIn(text) !== undefined)
  );
}
