// Reads a Builder's own WorkEntries with the shared vocabulary patterns and
// keeps the exact line each Skill was read from. Mentioning a tool is not
// showing the skill: a line counts only when it describes the Builder doing
// the work. Pure and idempotent: same entries in, same lines out.

import type { WorkEntry } from "@buffalo/schema";

import type { EvidenceField, SkillEvidenceLine } from "./model";
import { isCredential, SKILL_TAGS, workPattern } from "./vocabulary";

/** The WorkEntry fields extraction reads. */
export type EntryForSkills = Pick<
  WorkEntry,
  | "id"
  | "projectId"
  | "title"
  | "annotation"
  | "narrative"
  | "githubData"
  | "source"
  | "visibility"
  | "occurredAt"
>;

/** The Project fields extraction reads: owner-listed primary skills are weak evidence. */
export interface ProjectForSkills {
  id: string;
  title: string;
  primarySkills?: readonly string[] | undefined;
}

const MAX_LINE = 280;

// The line has to say someone did something: a past tense, a gerund, an
// irregular past form, or an imperative at the start ("Add", "Fix", "Wire").
// A bare noun ("the server", "Python code") is a mention, not doing.
const STEMS =
  "build|writ|deploy|design|implement|configur|migrat|refactor|fix|debugg?|automat|creat|add|integrat|wir|install|program|cod|develop|test|operat|weld|solder|braz|machin|rout|model|modell|draft|analy[sz]|quer|queri|clean|train|manag|translat|interpret|fabricat|assembl|repair|maintain|prototyp|sketch|edit|render|animat|schedul|organiz|coordinat|track|report|calculat|reconcil|process|handl|serv|cook|prepar|load|lift|scann?|inspect|measur|document|publish|launch|host|connect|port|containeriz|dockeriz|upgrad|optimiz|visualiz|export|import|record|mix|produc|plott?|mapp?|chart|graph|script|merg|replac|switch|instrument|monitor|benchmark|profil|fram|plumb|paint|sew|bak|grill|stock|bill|invoic|budget|forecast|audit|fil|shipp?|teach|wrapp?|mov|join|stor|label|wrangl|transcrib|captur|shoot|tun|calibrat|wir|solv|interview|survey|recruit|pitch|negotiat|sell|sold|bookkeep|post";
const DOING = new RegExp(
  String.raw`\b(?:${STEMS})(?:ed|d|ing)\b|\b(?:built|wrote|written|made|ran|led|taught|drew|drawn|drove|shot|did|done|set\s+up|sewn|rewrote|rebuilt|used|using|put\s+together|hooked\s+up|cut|split|sold|spoke|translated)\b|^(?:${STEMS})(?:e|es|s)?\b`,
  "i",
);

// Wishing, asking or hiring is not doing.
const NOT_DOING =
  /\b(?:want(?:s|ed)?\s+to|plan(?:s|ned|ning)?\s+to|hop(?:e|es|ing)\s+to|going\s+to|will|would\s+like|wish|someday|eventually|need(?:s|ed)?\s+(?:someone|somebody|help|a|an)|looking\s+for|hiring|seeking|anyone\s+(?:who|know)|learn(?:ing)?\s+(?:how\s+)?to|don['’]?t|didn['’]?t|never|can['’]?t|couldn['’]?t|haven['’]?t|not|no\s+one|without)\b/i;

// The tool as a container for someone else's work: "an Excel file", "the Jira ticket".
const MENTION_ONLY_AFTER =
  /^\s*(?:file|files|link|links|doc|docs|document|spreadsheet|sheet|account|ticket|tickets|board|page|invite|meeting|call|channel|thread|screenshot|template|export|subscription|login)\b/i;

interface FieldText {
  field: EvidenceField;
  text: string;
}

function fieldsOf(entry: EntryForSkills): FieldText[] {
  const fields: FieldText[] = [{ field: "title", text: entry.title }];
  if (entry.annotation) {
    fields.push({ field: "annotation", text: entry.annotation });
  }
  if (entry.narrative?.shipped) {
    fields.push({ field: "shipped", text: entry.narrative.shipped });
  }
  if (entry.narrative?.learned) {
    fields.push({ field: "learned", text: entry.narrative.learned });
  }
  if (entry.githubData?.message && entry.githubData.message !== entry.title) {
    fields.push({ field: "commit", text: entry.githubData.message });
  }
  if (entry.githubData?.releaseName) {
    fields.push({ field: "release", text: entry.githubData.releaseName });
  }
  return fields;
}

interface Line {
  text: string;
  start: number;
}

/**
 * Split a field into lines and sentences, each an exact slice of the field.
 * Leading list markers are skipped by offset, never rewritten.
 */
export function linesOf(text: string): Line[] {
  const lines: Line[] = [];
  const boundary = /\n+|(?<=[.!?])\s+(?=[A-Z"“'‘(])/g;
  let from = 0;
  const push = (end: number) => {
    const raw = text.slice(from, end);
    const lead = raw.match(/^\s*(?:[-*•]\s+|\d+[.)]\s+)?/u)?.[0].length ?? 0;
    const body = raw.slice(lead).trimEnd();
    if (body.length > 0) {
      lines.push({ text: body, start: from + lead });
    }
  };
  for (const match of text.matchAll(boundary)) {
    push(match.index);
    from = match.index + match[0].length;
  }
  push(text.length);
  return lines;
}

/** Cut a long line to a window around the match at word boundaries; still an exact slice. */
function window(line: Line, index: number, length: number): Line {
  if (line.text.length <= MAX_LINE) {
    return line;
  }
  let start = Math.max(0, index - Math.floor((MAX_LINE - length) / 2));
  let end = Math.min(line.text.length, start + MAX_LINE);
  start = Math.max(0, end - MAX_LINE);
  const before = line.text.lastIndexOf(" ", start);
  if (start > 0 && before >= 0 && index - before < MAX_LINE) {
    start = before + 1;
  }
  const after = line.text.indexOf(" ", end);
  if (end < line.text.length && after > 0 && after - start <= MAX_LINE + 20) {
    end = after;
  }
  return {
    text: line.text.slice(start, end).trim(),
    start: line.start + start,
  };
}

function isCommitSource(entry: EntryForSkills): boolean {
  return (
    entry.source === "github_commit" ||
    entry.source === "github_pr" ||
    entry.source === "github_release"
  );
}

/** The vocabulary tags a Project's owner listed as primary skills. */
export function projectListedSkills(
  project: ProjectForSkills,
): ReadonlySet<string> {
  const tags = new Set<string>();
  for (const listed of project.primarySkills ?? []) {
    for (const tag of SKILL_TAGS) {
      if (!isCredential(tag) && workPattern(tag)?.test(listed)) {
        tags.add(tag);
      }
    }
  }
  return tags;
}

/**
 * Every line of these WorkEntries that shows a Skill. Credentials are never
 * read from work. Results are deterministic: entries in id order, fields and
 * lines in document order, one line per (entry, Skill, field, offset).
 */
export function extractSkillEvidence(
  entries: readonly EntryForSkills[],
  projects: readonly ProjectForSkills[] = [],
): SkillEvidenceLine[] {
  const listedByProject = new Map(
    projects.map((project) => [project.id, projectListedSkills(project)]),
  );
  return evidenceLines(entries, (projectId) => listedByProject.get(projectId));
}

const LISTS_EVERY_SKILL: Pick<ReadonlySet<string>, "has"> = { has: () => true };

/**
 * Whether this entry could add a line of evidence under any Project listing.
 * One that cannot leaves every Skill, and so the derived ledger, unchanged,
 * which spares re-reading the Builder's whole history after each new entry.
 */
export function entryCouldShowSkill(entry: EntryForSkills): boolean {
  return evidenceLines([entry], () => LISTS_EVERY_SKILL).length > 0;
}

function evidenceLines(
  entries: readonly EntryForSkills[],
  listedFor: (
    projectId: string,
  ) => Pick<ReadonlySet<string>, "has"> | undefined,
): SkillEvidenceLine[] {
  const found: SkillEvidenceLine[] = [];
  const sorted = [...entries].sort((a, b) => a.id.localeCompare(b.id));
  for (const entry of sorted) {
    const listed = entry.projectId ? listedFor(entry.projectId) : undefined;
    const seen = new Set<string>();
    for (const { field, text } of fieldsOf(entry)) {
      for (const line of linesOf(text)) {
        if (NOT_DOING.test(line.text) || line.text.trimEnd().endsWith("?")) {
          continue;
        }
        const doing =
          DOING.test(line.text) ||
          (isCommitSource(entry) && (field === "title" || field === "commit"));
        for (const tag of SKILL_TAGS) {
          if (isCredential(tag)) {
            continue;
          }
          const pattern = workPattern(tag);
          const match = pattern ? line.text.match(pattern) : null;
          if (!match || match.index === undefined) {
            continue;
          }
          const after = line.text.slice(match.index + match[0].length);
          if (MENTION_ONLY_AFTER.test(after)) {
            continue;
          }
          const support = doing
            ? "work-line"
            : listed?.has(tag)
              ? "project-listed"
              : null;
          if (!support) {
            continue;
          }
          const key = `${tag}\u0000${line.text}`;
          if (seen.has(key)) {
            continue;
          }
          seen.add(key);
          const kept = window(line, match.index, match[0].length);
          found.push({
            skill: tag,
            entryId: entry.id,
            projectId: entry.projectId ?? null,
            field,
            line: kept.text,
            start: kept.start,
            occurredAt: entry.occurredAt.toISOString(),
            entryVisibility: entry.visibility,
            support,
          });
        }
      }
    }
  }
  return found;
}
