import type { VocabularyTerm } from "@/services/propose";

/**
 * The skill tags a job can carry. Code proposes every mention of a term in a
 * posting; Jev decides whether the mention is a skill the job uses and
 * whether it is required, preferred, or only mentioned. A tag outside this
 * list is never published, so the skill filter only offers real tags.
 *
 * Grouped by the kinds of work the Western New York sources post. Terms that
 * are also ordinary words ("Excel", "Word", "Access", "Epic") match only as
 * the capitalized product name; Jev still rejects "Excel at".
 */

const EDGE_BEFORE = String.raw`(?<![\w.+#-])`;
const EDGE_AFTER = String.raw`(?![\w+#-]|\.\w)`;

function escape(text: string): string {
  return text
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/ /g, String.raw`[\s-]+`);
}

/** Case-insensitive: the tag itself plus any aliases, as whole words. */
function term(tag: string, ...aliases: string[]): VocabularyTerm {
  const forms = [tag, ...aliases].map(escape).join("|");
  return {
    tag,
    pattern: new RegExp(`${EDGE_BEFORE}(?:${forms})${EDGE_AFTER}`, "i"),
  };
}

/** Case-sensitive forms, for product names that are also ordinary words. */
function exact(tag: string, ...forms: string[]): VocabularyTerm {
  return {
    tag,
    pattern: new RegExp(
      `${EDGE_BEFORE}(?:${forms.map(escape).join("|")})${EDGE_AFTER}`,
    ),
  };
}

/** A raw pattern for terms whose spellings vary too much for aliases. */
function pattern(tag: string, source: string, flags = "i"): VocabularyTerm {
  return {
    tag,
    pattern: new RegExp(`${EDGE_BEFORE}(?:${source})${EDGE_AFTER}`, flags),
  };
}

const SOFTWARE = [
  term("python"),
  term("java"),
  term("javascript"),
  term("typescript"),
  pattern("c++", String.raw`c\+\+`),
  pattern("c#", String.raw`c#`),
  term("sql"),
  term("ruby"),
  term("php"),
  exact("swift", "Swift"),
  term("kotlin"),
  term("scala"),
  exact("rust", "Rust"),
  term("matlab"),
  exact("sas", "SAS"),
  term("spss"),
  term("stata"),
  term("vba"),
  term("bash"),
  term("powershell"),
  term("html", "html5"),
  term("css"),
  term("react", "react.js", "reactjs"),
  term("angular"),
  term("vue", "vue.js"),
  term("node.js", "nodejs"),
  pattern("dotnet", String.raw`\.net|asp\.net`),
  term("django"),
  exact("git", "Git"),
  term("github"),
  term("github actions"),
  term("gitlab"),
  term("jenkins"),
  term("ci/cd"),
  term("docker"),
  term("kubernetes"),
  term("terraform"),
  term("ansible"),
  term("arm templates"),
  exact("aws", "AWS", "Amazon Web Services"),
  exact("azure", "Azure"),
  term("google cloud", "gcp"),
  term("linux"),
  term("unix"),
  term("windows server"),
  term("active directory"),
  term("vmware"),
  term("sql server"),
  term("mysql"),
  term("postgresql", "postgres"),
  term("mongodb"),
  term("oracle"),
  term("snowflake"),
  term("databricks"),
  term("tableau"),
  term("power bi"),
  term("looker"),
  term("machine learning"),
  term("salesforce"),
  exact("sap", "SAP"),
  exact("workday", "Workday"),
  term("quickbooks"),
  term("jira"),
  term("confluence"),
  term("servicenow"),
  term("sharepoint"),
  term("wordpress"),
  term("google analytics"),
  term("hubspot"),
  term("figma"),
  term("canva"),
] as const;

/**
 * Help desk, desktop, and network support: what local IT training programs
 * and CompTIA certificates teach. Words that are ordinary elsewhere
 * ("troubleshooting" a machine, "networking" events, "hardware" stores)
 * match only with a computing qualifier. Windows is left out: office
 * postings name it as often as IT ones, so it says nothing about the work.
 * So is DNS, which nursing postings use for a Director of Nursing Services.
 */
const IT_SUPPORT = [
  term("help desk", "helpdesk", "service desk"),
  term("desktop support"),
  pattern(
    "it troubleshooting",
    String.raw`(?:computer|pc|hardware|software|network|desktop|end[\s-]user)\s+troubleshooting|troubleshoot(?:ing)?\s+(?:computers?|pcs?|hardware|software|network(?:s|ing)?|desktops?|laptops?|printers?|end[\s-]user)`,
  ),
  pattern(
    "computer hardware",
    String.raw`(?:computer|pc|desktop|laptop)\s+hardware|hardware\s+(?:installation|repair|support|troubleshooting)`,
  ),
  term("macos", "mac os", "os x"),
  term("remote desktop", "rdp"),
  term("intune"),
  term("jamf"),
  term("zendesk"),
  term("freshservice"),
  term("itil"),
  pattern(
    "networking",
    String.raw`(?:computer|data|enterprise|wired|wireless)\s+networking|networking\s+(?:fundamentals|concepts|protocols|equipment|hardware|infrastructure)`,
  ),
  term("tcp/ip"),
  exact("lan/wan", "LAN/WAN", "LAN", "WAN"),
  term("dhcp"),
  exact("vpn", "VPN", "VPNs"),
  exact("cisco", "Cisco"),
  term("firewalls", "firewall"),
  term("siem"),
  pattern("comptia a+", String.raw`CompTIA\s+A\+|A\+\s+certifi(?:ed|cation)`),
  pattern("comptia network+", String.raw`(?:CompTIA\s+)?Network\+`),
  pattern("comptia security+", String.raw`(?:CompTIA\s+)?Security\+`),
  term("ccna"),
  pattern(
    "google it support certificate",
    String.raw`Google\s+IT\s+Support(?:\s+Professional)?\s+Certificate`,
  ),
] as const;

const OFFICE = [
  term("microsoft office", "ms office", "office 365", "microsoft 365", "m365"),
  exact("excel", "Excel", "EXCEL"),
  exact("microsoft word", "Word", "MS Word"),
  term("powerpoint"),
  exact("outlook", "Outlook"),
  pattern("microsoft access", String.raw`(?:ms|microsoft)\s+access`),
  term("visio"),
  term("microsoft project", "ms project"),
  term("google workspace", "g suite", "gsuite"),
] as const;

const DESIGN_MEDIA = [
  term("autocad"),
  term("solidworks"),
  term("revit"),
  term("catia"),
  term("adobe creative suite", "adobe creative cloud"),
  term("photoshop"),
  term("illustrator"),
  term("indesign"),
  term("premiere pro", "adobe premiere"),
  term("after effects"),
  term("final cut pro"),
  exact("avid", "Avid"),
  term("vmix"),
  term("sony elc"),
  term("ross overdrive"),
  term("ross xpression"),
  term("enps"),
  term("chyron"),
  term("bitcentral"),
] as const;

const BUSINESS = [
  term("gaap"),
  pattern("cpa", String.raw`CPA|certified public accountant`),
  term("pmp"),
  term("six sigma", "lean six sigma"),
  term("agile"),
  term("scrum"),
  exact("epic", "Epic"),
  term("cerner"),
  term("meditech"),
  term("icd-10", "icd 10"),
  pattern("cpt coding", String.raw`cpt(?:\s+cod(?:es|ing))?`),
  term("medical terminology"),
] as const;

const HEALTH = [
  pattern(
    "rn license",
    String.raw`[Rr]egistered [Nn]urse|RN(?:\s+[Ll]icen[sc]e)?`,
    "",
  ),
  pattern("lpn", String.raw`LPN|licensed practical nurse`),
  pattern("cna", String.raw`CNA|certified nurs(?:e|ing) (?:aide|assistant)`),
  pattern("cpht", String.raw`CPhT|pharmacy technician certification`),
  pattern("bls", String.raw`BLS|basic life support`),
  pattern("acls", String.raw`ACLS|advanced cardiac life support`),
  pattern("pals", String.raw`PALS|pediatric advanced life support`),
  term("cpr"),
  term("first aid"),
  term("phlebotomy"),
  pattern("emt", String.raw`EMT(?:-B)?|emergency medical technician`),
  term("hipaa"),
] as const;

const TRADES = [
  term("forklift", "fork lift", "standup forklift", "stand-up forklift"),
  term("pallet jack"),
  pattern("rf scanning", String.raw`rf\s+scann(?:er|ers|ing)`),
  pattern("cdl", String.raw`CDL|commercial driver'?s?\s+licen[sc]e`),
  pattern("drivers license", String.raw`driver'?s?'?\s+licen[sc]e`),
  pattern("osha 10", String.raw`osha[\s-]*10(?:[\s-]*hour)?`),
  pattern("osha 30", String.raw`osha[\s-]*30(?:[\s-]*hour)?`),
  term("welding"),
  term("brazing"),
  term("soldering"),
  pattern(
    "blueprint reading",
    String.raw`blueprints?(?:\s+reading)?|blue\s+prints?`,
  ),
  term("rigging"),
  pattern("lockout/tagout", String.raw`lock[\s-]?out\s*/\s*tag[\s-]?out|LOTO`),
  term("hvac"),
  term("epa 608"),
  term("plc", "plcs", "programmable logic controllers"),
  term("scada"),
  term("cnc"),
  pattern("gd&t", String.raw`gd&t|geometric dimensioning`),
  term("haccp"),
  term("sqf"),
  term("gmp", "gmps", "good manufacturing practices"),
  term("servsafe"),
  pattern(
    "security guard license",
    String.raw`security guard licen[sc]e|guard registration`,
  ),
  term("cash handling"),
] as const;

const LANGUAGES = [
  term("spanish"),
  term("american sign language", "asl"),
] as const;

/** The kinds of work a skill tag belongs to, in vocabulary order. */
export const JOB_SKILL_GROUPS = {
  software: SOFTWARE,
  office: OFFICE,
  "design-media": DESIGN_MEDIA,
  business: BUSINESS,
  health: HEALTH,
  trades: TRADES,
  languages: LANGUAGES,
} as const;
export type JobSkillGroup = keyof typeof JOB_SKILL_GROUPS;

export const JOB_SKILL_VOCABULARY: readonly VocabularyTerm[] = [
  ...SOFTWARE,
  ...IT_SUPPORT,
  ...OFFICE,
  ...DESIGN_MEDIA,
  ...BUSINESS,
  ...HEALTH,
  ...TRADES,
  ...LANGUAGES,
];
