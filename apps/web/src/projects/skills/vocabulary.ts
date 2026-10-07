// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILL VOCABULARY (Work view)
// The Work context reads the same vocabulary Openings are tagged with, so a
// Skill shown in work and a Skill requirement in a posting meet on one tag.
// Credentials are carved out here: work can mention one, never show one.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import {
  JOB_SKILL_GROUPS,
  JOB_SKILL_VOCABULARY,
  type JobSkillGroup,
} from "@/jobs/skills";

/** Every Skill tag in the shared vocabulary, in vocabulary order. */
export const SKILL_TAGS: readonly string[] = JOB_SKILL_VOCABULARY.map(
  (term) => term.tag,
);

const TAG_SET = new Set(SKILL_TAGS);
const PATTERNS = new Map(
  JOB_SKILL_VOCABULARY.map((term) => [term.tag, term.pattern] as const),
);
const GROUP_OF = new Map<string, JobSkillGroup>(
  Object.entries(JOB_SKILL_GROUPS).flatMap(([group, terms]) =>
    terms.map((term) => [term.tag, group as JobSkillGroup] as const),
  ),
);

/** A tag that exists in the shared vocabulary. */
export const skillTagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((tag) => TAG_SET.has(tag), "Not a Skill in the shared vocabulary");
export type SkillTag = z.infer<typeof skillTagSchema>;

export function isSkillTag(tag: string): boolean {
  return TAG_SET.has(tag);
}

/** The vocabulary's own pattern for a tag (whole-word, alias-aware). */
export function skillPattern(tag: string): RegExp | null {
  return PATTERNS.get(tag) ?? null;
}

/**
 * Verb forms of the vocabulary's gerund tags, read only from work: a posting
 * asks for "soldering", a Builder writes "Soldered the board". Each adds to
 * the shared pattern; none replaces it.
 */
const WORK_FORMS = new Map<string, RegExp>([
  ["soldering", /(?<![\w-])solder(?:ed|s)?(?![\w-])/i],
  ["welding", /(?<![\w-])weld(?:ed|s)?(?![\w-])/i],
  ["brazing", /(?<![\w-])braz(?:e|ed|es)(?![\w-])/i],
  ["rigging", /(?<![\w-])rigged(?![\w-])/i],
  [
    "cash handling",
    /(?<![\w-])handl(?:ed|e|es|ing)\s+(?:the\s+)?cash(?![\w-])/i,
  ],
  [
    "blueprint reading",
    /(?<![\w-])read\s+(?:the\s+)?(?:blue\s?prints?|drawings?)(?![\w-])/i,
  ],
  ["cpt coding", /(?<![\w-])coded\s+(?:the\s+)?cpt(?![\w-])/i],
]);

/**
 * The pattern for reading a tag from a Builder's own words: the shared
 * vocabulary pattern, plus the tag's verb forms when it has them.
 */
export function workPattern(tag: string): RegExp | null {
  return WORK_PATTERNS.get(tag) ?? null;
}

const WORK_PATTERNS = new Map(
  [...PATTERNS].map(([tag, shared]) => {
    const forms = WORK_FORMS.get(tag);
    return [
      tag,
      forms
        ? new RegExp(`${shared.source}|${forms.source}`, shared.flags)
        : shared,
    ] as const;
  }),
);

export function skillGroup(tag: string): JobSkillGroup | null {
  return GROUP_OF.get(tag) ?? null;
}

/**
 * Tags that are Credentials: licenses and certifications granted by an
 * issuing authority. Work can never show one, so extraction never suggests
 * them and a Builder cannot confirm one; Opening matches that require one say
 * so plainly instead.
 */
export const CREDENTIAL_TAGS: ReadonlySet<string> = new Set([
  "rn license",
  "lpn",
  "cna",
  "cpht",
  "bls",
  "acls",
  "pals",
  "cpr",
  "first aid",
  "emt",
  "cdl",
  "drivers license",
  "forklift",
  "osha 10",
  "osha 30",
  "epa 608",
  "servsafe",
  "security guard license",
  "cpa",
  "pmp",
]);

export function isCredential(tag: string): boolean {
  return CREDENTIAL_TAGS.has(tag);
}

const LABELS = new Map<string, string>([
  ["c++", "C++"],
  ["c#", "C#"],
  ["node.js", "Node.js"],
  ["dotnet", ".NET"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["github", "GitHub"],
  ["github actions", "GitHub Actions"],
  ["gitlab", "GitLab"],
  ["ci/cd", "CI/CD"],
  ["postgresql", "PostgreSQL"],
  ["mysql", "MySQL"],
  ["mongodb", "MongoDB"],
  ["sql server", "SQL Server"],
  ["power bi", "Power BI"],
  ["powershell", "PowerShell"],
  ["powerpoint", "PowerPoint"],
  ["quickbooks", "QuickBooks"],
  ["servicenow", "ServiceNow"],
  ["sharepoint", "SharePoint"],
  ["wordpress", "WordPress"],
  ["hubspot", "HubSpot"],
  ["autocad", "AutoCAD"],
  ["solidworks", "SolidWorks"],
  ["indesign", "InDesign"],
  ["vmware", "VMware"],
  ["vmix", "vMix"],
  ["matlab", "MATLAB"],
  ["rn license", "RN license"],
  ["drivers license", "Driver’s license"],
  ["osha 10", "OSHA 10"],
  ["osha 30", "OSHA 30"],
  ["epa 608", "EPA 608"],
  ["icd-10", "ICD-10"],
  ["cpt coding", "CPT coding"],
  ["gd&t", "GD&T"],
  ["lockout/tagout", "Lockout/tagout"],
  ["rf scanning", "RF scanning"],
  ["sony elc", "Sony ELC"],
  ["ross overdrive", "Ross OverDrive"],
  ["ross xpression", "Ross XPression"],
  ["servsafe", "ServSafe"],
  ["american sign language", "American Sign Language"],
  ["google cloud", "Google Cloud"],
  ["google analytics", "Google Analytics"],
  ["google workspace", "Google Workspace"],
  ["microsoft office", "Microsoft Office"],
  ["microsoft word", "Microsoft Word"],
  ["microsoft access", "Microsoft Access"],
  ["microsoft project", "Microsoft Project"],
  ["windows server", "Windows Server"],
  ["active directory", "Active Directory"],
  ["adobe creative suite", "Adobe Creative Suite"],
  ["premiere pro", "Premiere Pro"],
  ["after effects", "After Effects"],
  ["final cut pro", "Final Cut Pro"],
  ["six sigma", "Six Sigma"],
  ["arm templates", "ARM templates"],
]);

const ACRONYMS = new Set([
  "sql",
  "php",
  "sas",
  "spss",
  "vba",
  "html",
  "css",
  "aws",
  "sap",
  "gaap",
  "cpa",
  "pmp",
  "lpn",
  "cna",
  "cpht",
  "bls",
  "acls",
  "pals",
  "cpr",
  "emt",
  "hipaa",
  "cdl",
  "hvac",
  "plc",
  "scada",
  "cnc",
  "haccp",
  "sqf",
  "gmp",
  "enps",
]);

/** How a tag reads in a sentence: "SQL", "Soldering", "RN license". */
export function skillLabel(tag: string): string {
  const named = LABELS.get(tag);
  if (named) {
    return named;
  }
  if (ACRONYMS.has(tag)) {
    return tag.toUpperCase();
  }
  return tag.charAt(0).toUpperCase() + tag.slice(1);
}
