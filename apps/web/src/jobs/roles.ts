import { slugify } from "./jobSlugs";

/**
 * Role pages group current openings by the O*NET-SOC occupation Jev coded
 * them to. The URL is the occupation's O*NET title ("Registered Nurses" ->
 * `/jobs/role/registered-nurses`); the SOC code stays in the data.
 */

/** Fewer openings than this and a role page is shown but not indexed. */
export const MIN_INDEXABLE_ROLE_JOBS = 5;

/**
 * The 2018 SOC major groups, by their two-digit code, in the plain words the
 * citation kit's diagrams already use ("Science", not "Life, physical, and
 * social science"). The groups and codes are SOC's; only the names are short.
 */
const SOC_MAJOR_GROUP_LABELS = {
  "11": "Management",
  "13": "Business and financial",
  "15": "Computer and mathematical",
  "17": "Architecture and engineering",
  "19": "Science",
  "21": "Community and social service",
  "23": "Legal",
  "25": "Education and library",
  "27": "Arts, design, media and sports",
  "29": "Healthcare practitioner",
  "31": "Healthcare support",
  "33": "Protective service",
  "35": "Food preparation and serving",
  "37": "Building and grounds",
  "39": "Personal care and service",
  "41": "Sales",
  "43": "Office and administrative",
  "45": "Farming, fishing and forestry",
  "47": "Construction and extraction",
  "49": "Installation, maintenance and repair",
  "51": "Production",
  "53": "Transportation and material moving",
  "55": "Military",
} as const;
export const SOC_MAJOR_GROUPS = new Map(Object.entries(SOC_MAJOR_GROUP_LABELS));

export function roleSlug(onetTitle: string): string {
  return slugify(onetTitle);
}

export function rolePath(onetTitle: string): string {
  return `/jobs/role/${roleSlug(onetTitle)}`;
}

/**
 * How a searcher names one person in the role, for titles: "Registered
 * Nurse", "Software Developer". Spelled out for the occupations Buffalo
 * employers post most, where O*NET's plural or compound title reads oddly;
 * any other title is made singular only when its last word is a plain plural.
 */
const SINGULAR_ROLE_NAME_LIST = {
  "13-2011.00": "Accountant",
  "29-2061.00": "Licensed Practical Nurse",
  "31-1122.00": "Personal Care Aide",
  "33-3051.00": "Police Officer",
  "35-2014.00": "Restaurant Cook",
  "35-1011.00": "Chef",
  "35-3031.00": "Server",
  "37-2011.00": "Janitor",
  "41-1011.00": "Retail Supervisor",
  "41-4012.00": "Sales Representative",
  "43-3031.00": "Bookkeeper",
  "43-6011.00": "Executive Assistant",
  "43-6014.00": "Administrative Assistant",
  "49-9071.00": "Maintenance Worker",
  "53-7065.00": "Stocker",
  "13-1023.00": "Purchasing Agent",
  "25-1071.00": "Health Sciences Professor",
  "25-1032.00": "Engineering Professor",
  "25-1072.00": "Nursing Instructor",
  "11-1021.00": "Operations Manager",
  "23-2011.00": "Paralegal",
  "11-3021.00": "IT Manager",
  "11-9041.00": "Engineering Manager",
  "15-1299.08": "Computer Systems Engineer",
  "19-1021.00": "Biochemist",
  "41-3031.00": "Financial Services Sales Agent",
  "43-3051.00": "Payroll Clerk",
  "51-2022.00": "Electronics Assembler",
} as const;
const SINGULAR_ROLE_NAMES = new Map(Object.entries(SINGULAR_ROLE_NAME_LIST));

const IRREGULAR_PLURAL_LIST = {
  Salespersons: "Salesperson",
  Waitresses: "Waitress",
} as const;
const IRREGULAR_PLURALS = new Map(Object.entries(IRREGULAR_PLURAL_LIST));

function singularWord(word: string): string | null {
  const irregular = IRREGULAR_PLURALS.get(word);
  if (irregular) {
    return irregular;
  }
  if (/[^s]ies$/u.test(word)) {
    return `${word.slice(0, -3)}y`;
  }
  if (/(?:ss|us|is)$/u.test(word) || !word.endsWith("s")) {
    return null;
  }
  return word.slice(0, -1);
}

export function singularRoleName(code: string, onetTitle: string): string {
  const named = SINGULAR_ROLE_NAMES.get(code);
  if (named) {
    return named;
  }
  // "Tellers", "Software Developers", "Data Scientists": one head noun last.
  // A title joining two occupations ("Biochemists and Biophysicists") keeps
  // O*NET's wording.
  if (
    /^[A-Za-z]+(?: [A-Za-z]+){0,3}$/u.test(onetTitle) &&
    !/ (?:and|or) /u.test(onetTitle)
  ) {
    const words = onetTitle.split(" ");
    const last = singularWord(words.at(-1)!);
    if (last) {
      return [...words.slice(0, -1), last].join(" ");
    }
  }
  return onetTitle;
}
