import { FileText, Github, Link2, Linkedin, MessageSquare } from "@/icons";

// ── Live source detection ─────────────────────────────────────────────
// Client-side detection of what the builder typed into the paste box. Used
// for the honest text marker under the input (DESIGN.md: reflect the
// detected source with a marker; never fake generation activity).

type LiveSourceKind =
  | "empty"
  | "github"
  | "resume"
  | "linkedin"
  | "document"
  | "website"
  | "text";

type LiveBadgeVariant = "success" | "secondary" | "warning";

export interface LiveSource {
  kind: LiveSourceKind;
  label: string;
  variant: LiveBadgeVariant;
  Icon?: typeof Github;
  helper: string;
  nextAction: string;
}

const SOURCE_CONFIG: Record<LiveSourceKind, LiveSource> = {
  empty: {
    kind: "empty",
    label: "Work record",
    variant: "secondary",
    helper: "Paste a repo, resume, link, or one shipped thing.",
    nextAction: "Add one concrete source to start the record.",
  },
  github: {
    kind: "github",
    label: "GitHub",
    variant: "success",
    Icon: Github,
    helper:
      "Repo signal detected. Buffalo Projects can turn this into inspectable work.",
    nextAction: "Add what changed, who used it, or why the repo matters.",
  },
  resume: {
    kind: "resume",
    label: "Resume",
    variant: "success",
    Icon: FileText,
    helper:
      "Resume signal detected. The record should anchor it to shipped work.",
    nextAction: "Add one project link or outcome so the resume has a source.",
  },
  linkedin: {
    kind: "linkedin",
    label: "LinkedIn",
    variant: "secondary",
    Icon: Linkedin,
    helper:
      "Profile link detected. This can support identity, not replace work.",
    nextAction: "Add a project, repo, or shipped work beside the profile.",
  },
  document: {
    kind: "document",
    label: "Document",
    variant: "secondary",
    Icon: FileText,
    helper:
      "Document link detected. Buffalo Projects will keep it attached as evidence.",
    nextAction: "Add a short note about what this document supports.",
  },
  website: {
    kind: "website",
    label: "Website",
    variant: "secondary",
    Icon: Link2,
    helper: "Live link detected. This can become an inspectable project entry.",
    nextAction: "Add the shipped change, audience, or result behind the link.",
  },
  text: {
    kind: "text",
    label: "Description",
    variant: "warning",
    Icon: MessageSquare,
    helper: "Description detected. This is enough to start without a link.",
    nextAction:
      "Attach a repo, live URL, screenshot, resume, or collaborator next.",
  },
};

function extractGithub(input: string) {
  return input.match(/github\.com\/([\w.-]+)\/([\w.-]+)/i);
}

export function detectSource(input: string): LiveSource {
  const text = input.trim();
  if (!text) {
    return SOURCE_CONFIG.empty;
  }
  if (extractGithub(text)) {
    return SOURCE_CONFIG.github;
  }
  if (/\b(resume|cv|curriculum vitae)\b/i.test(text) || /\.pdf\b/i.test(text)) {
    return SOURCE_CONFIG.resume;
  }
  if (/linkedin\.com/i.test(text)) {
    return SOURCE_CONFIG.linkedin;
  }
  if (/docs\.google\.com|notion\.site|notion\.so/i.test(text)) {
    return SOURCE_CONFIG.document;
  }
  if (
    /^https?:\/\//i.test(text) ||
    /\b[\w-]+\.(com|org|io|dev|app|net|ai|co|xyz|sh|edu)\b/i.test(text)
  ) {
    return SOURCE_CONFIG.website;
  }
  return SOURCE_CONFIG.text;
}
