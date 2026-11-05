import type { ParsedArtifact } from "./contract";

function stripInlineMarkdown(s: string): string {
  return s
    .replace(/`([^`]+)`/g, "$1") // `code`
    .replace(/\*\*([^*]+)\*\*/g, "$1") // **bold**
    .replace(/\*([^*]+)\*/g, "$1") // *italic*
    .replace(/_([^_]+)_/g, "$1") // _italic_
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // [text](url) → text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // ![alt](img) → (drop)
    .replace(/^\s{0,3}#{1,6}\s+/, "") // leading heading hashes
    .replace(/^\s*[-*+]\s+/, "") // leading bullet
    .replace(/\s{2,}/g, " ")
    .trim();
}

const HEADING_RE = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;

/** First markdown heading (`# Title`), cleaned — README-style input leads with one. */
export function firstHeading(input: string): string | null {
  for (const line of input.split(/\r?\n/)) {
    const m = HEADING_RE.exec(line);
    if (m?.[1]) {
      const cleaned = stripInlineMarkdown(m[1]);
      if (cleaned) {
        return cleaned.slice(0, 120);
      }
    }
  }
  return null;
}

/** First real paragraph after any leading headings — the README's opening blurb. */
function firstParagraph(input: string): string {
  const out: string[] = [];
  let started = false;
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (HEADING_RE.test(raw)) {
      if (started) {
        break; // next heading ends the opening paragraph
      }
      continue; // skip headings before content
    }
    if (line === "") {
      if (started) {
        break;
      }
      continue;
    }
    if (/^([-=*_])\1{2,}$/.test(line) || /^\s*!\[/.test(line)) {
      continue; // horizontal rules / badge images
    }
    out.push(stripInlineMarkdown(line));
    started = true;
  }
  return out
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// "Built a campus study-room finder web app for UB — scrapes room
// schedules…" should land as title "Campus study-room finder web app for
// UB" with the full sentence kept as the description — not as a
// paragraph-length title. Strips the leading builder-verb phrase and cuts
// the elaboration at the first dash/comma/semicolon/colon. Returns null
// when neither rule changes anything, so short or unusual pastes keep
// their existing verbatim behavior.
const LEAD_VERB_RE =
  /^(i\s+|we\s+)?(just\s+)?(built|made|created|shipped|launched|developed|designed|wrote|coded)\s+(a|an|the|my|our)\s+/i;
const ELABORATION_RE = /\s+[—–-]\s+|,\s|;\s|:\s/;
const SHORT_TITLE_MAX = 60;

function deriveShortTitle(sentence: string): string | null {
  const base = sentence.trim().replace(/[.!?]+$/, "");
  const leadStripped = base.replace(LEAD_VERB_RE, "");
  const cutAt = leadStripped.search(ELABORATION_RE);
  const core = (
    cutAt === -1 ? leadStripped : leadStripped.slice(0, cutAt)
  ).trim();
  if (!core || (leadStripped === base && cutAt === -1)) {
    return null;
  }
  let title = core;
  if (title.length > SHORT_TITLE_MAX) {
    const cut = title.slice(0, SHORT_TITLE_MAX);
    title = cut.slice(0, cut.lastIndexOf(" ")) || cut;
  }
  return title.charAt(0).toUpperCase() + title.slice(1);
}

export function parseText(input: string): ParsedArtifact {
  const trimmed = input.trim();

  // Markdown-aware: a leading `# Heading` becomes the title and the opening
  // paragraph the description — so a dropped README reads cleanly instead of
  // mashing the `#` and first sentence into one title.
  const heading = firstHeading(trimmed);
  if (heading) {
    return {
      type: "text",
      title: heading,
      description: firstParagraph(trimmed).slice(0, 600),
    };
  }

  // No heading: first sentence is the title, the rest the description.
  const flat = stripInlineMarkdown(trimmed);
  const sentenceEnd = flat.search(/[.!?]\s/);
  if (sentenceEnd === -1) {
    if (flat.length > SHORT_TITLE_MAX) {
      const short = deriveShortTitle(flat);
      if (short) {
        return { type: "text", title: short, description: flat };
      }
    }
    return { type: "text", title: flat.slice(0, 120), description: "" };
  }
  const title = flat.slice(0, sentenceEnd + 1).trim();
  const description = flat.slice(sentenceEnd + 1).trim();
  if (title.length > SHORT_TITLE_MAX) {
    const short = deriveShortTitle(title);
    if (short) {
      // The shortened title is no longer a verbatim prefix, so the
      // description keeps the whole text rather than just the remainder.
      return { type: "text", title: short, description: flat };
    }
  }
  return { type: "text", title: title.slice(0, 120), description };
}
