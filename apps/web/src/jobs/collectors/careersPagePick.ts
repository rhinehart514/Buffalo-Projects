// One Jev question per candidate line of a careers page: is it the title of a
// job the employer says it is hiring for now? Jev only picks; the title that
// publishes is the line's own words.

import { JOB_DECISION_GATES } from "../decisionGates";

import type { CollectorOptions } from "./adapter";
import type { PageLine, TitleCandidate } from "./careersPageBlocks";

import {
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  mapLimited,
} from "@/services/jev";

type Judge = NonNullable<CollectorOptions["judge"]>;

const LINE_KINDS = [
  "open_job",
  "standing_pool",
  "closed",
  "not_a_job",
] as const;

const KindAnswerSchema = choiceAnswerSchema(LINE_KINDS);

const DESCRIBE = {
  open_job:
    "The title of one particular job that this page lists as an opening the employer is hiring for now.",
  standing_pool:
    "A role the employer only describes, says it is always looking for, or takes resumes for at any time or on a continual basis, without saying there is an opening now.",
  closed: "A job the page says is filled, closed or no longer accepting.",
  not_a_job:
    "Anything else: a heading, department, company or person name, menu link, product, service, benefit, duty, requirement, shift, hiring step, news, event, training or internship program, or volunteer role.",
};

const PER_REQUEST = 25;
const PAGE_CHARS = 6000;

function cut(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

function around(
  lines: readonly PageLine[],
  from: number,
  step: 1 | -1,
  length: number,
): string {
  const parts: string[] = [];
  let total = 0;
  for (
    let index = from + step;
    index >= 0 && index < lines.length && total < length;
    index += step
  ) {
    const text = cut(lines[index]!.text, length);
    total += text.length;
    parts.push(text);
  }
  return (step === 1 ? parts : parts.reverse()).join(" / ");
}

function sectionOf(lines: readonly PageLine[], from: number): string {
  const level = lines[from]?.level || 7;
  for (let index = from - 1; index >= 0; index -= 1) {
    const line = lines[index]!;
    if (line.level > 0 && line.level < level) {
      return line.text;
    }
  }
  return "";
}

export function pickRequest(
  lines: readonly PageLine[],
  batch: readonly TitleCandidate[],
  employer: string,
) {
  const page = cut(
    lines.map((line) => cut(line.text, 200)).join("\n"),
    PAGE_CHARS,
  );
  return {
    state: {
      employer,
      page,
      candidates: Object.fromEntries(
        batch.map((candidate, index) => [
          `c${index + 1}`,
          {
            line: candidate.title,
            under_heading: sectionOf(lines, candidate.line),
            before: around(lines, candidate.line, -1, 240),
            after: around(lines, candidate.line, 1, 240),
          },
        ]),
      ),
    },
    questions: Object.fromEntries(
      batch.map((candidate, index) => [
        `c${index + 1}`,
        choiceFromEnum(
          `\`candidates.c${index + 1}.line\` ("${candidate.title}") is one line of the careers page of \`employer\`. What is that line?`,
          LINE_KINDS,
          DESCRIBE,
        ),
      ]),
    ),
  };
}

export interface Picks {
  picked: TitleCandidate[];
  /**
   * Lines that may be another job's title though not picked: filled, a
   * standing pool, or too unsure. A picked job's text stops before them, so it
   * never takes their pay, place or "filled".
   */
  doubtful: TitleCandidate[];
  /** Candidates with no decision: no runner, no cache, or no answer. */
  pending: number;
}

/** The candidates Jev reads as open jobs, cached per unchanged page. */
export async function pickOpenings(
  lines: readonly PageLine[],
  candidates: readonly TitleCandidate[],
  employer: string,
  judge: Judge,
): Promise<Picks> {
  const batches: TitleCandidate[][] = [];
  for (let start = 0; start < candidates.length; start += PER_REQUEST) {
    batches.push(candidates.slice(start, start + PER_REQUEST));
  }
  const answers = await mapLimited(batches, 4, async (batch) => {
    try {
      return await decide(pickRequest(lines, batch, employer), judge);
    } catch {
      return null;
    }
  });
  const picked: TitleCandidate[] = [];
  const doubtful: TitleCandidate[] = [];
  let pending = 0;
  batches.forEach((batch, batchIndex) => {
    batch.forEach((candidate, index) => {
      const answer = KindAnswerSchema.safeParse(
        answers[batchIndex]?.[`c${index + 1}`],
      );
      if (!answer.success) {
        pending += 1;
      } else if (
        (answer.data.probabilities.open_job ?? 0) >=
        JOB_DECISION_GATES.careersPageOpening.accept
      ) {
        picked.push(candidate);
      } else if (
        (answer.data.probabilities.not_a_job ?? 0) <
        JOB_DECISION_GATES.careersPageOpening.accept
      ) {
        doubtful.push(candidate);
      }
    });
  });
  return { picked, doubtful, pending };
}

function words(title: string): Set<string> {
  return new Set(title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
}

/** Cards that write every title twice, on their front and on their back. */
const CARD_PAIRS = 3;

/**
 * One posting often writes its title twice: as a toggle and again as a heading
 * or bold line just inside it, or on both faces of a card. That echo is the
 * same job; two titles marked the same way ("Counselor", "Senior Counselor")
 * are two jobs, unless the page is visibly built of such pairs.
 */
export function withoutEchoes(
  lines: readonly PageLine[],
  picked: readonly TitleCandidate[],
): TitleCandidate[] {
  const twin = (left: TitleCandidate, right: TitleCandidate) =>
    right.line - left.line === 1 &&
    left.title.toLowerCase() === right.title.toLowerCase();
  const paired =
    picked.filter((candidate, index) => {
      const next = picked[index + 1];
      return next !== undefined && twin(candidate, next);
    }).length >= CARD_PAIRS;
  const kept: TitleCandidate[] = [];
  for (const candidate of picked) {
    const previous = kept.at(-1);
    if (previous && candidate.line - previous.line < 8) {
      const a = words(previous.title);
      const b = words(candidate.title);
      const shared = [...a].filter((word) => b.has(word)).length;
      const first = lines[previous.line]!;
      const second = lines[candidate.line]!;
      const same = shared === a.size && shared === b.size;
      const contained = shared === Math.min(a.size, b.size);
      const markedApart =
        first.kind !== second.kind ||
        first.level !== second.level ||
        first.bold !== second.bold;
      const otherFace =
        paired && contained && candidate.line - previous.line === 1;
      if (otherFace) {
        // The fuller title, over the text that follows the second face.
        kept[kept.length - 1] = {
          line: candidate.line,
          title: b.size > a.size ? candidate.title : previous.title,
        };
        continue;
      }
      if (
        same ||
        (markedApart &&
          (contained || shared / (a.size + b.size - shared) >= 0.6))
      ) {
        continue;
      }
    }
    kept.push(candidate);
  }
  return kept;
}
