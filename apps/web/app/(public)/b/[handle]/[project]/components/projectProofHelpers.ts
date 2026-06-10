import type { PublicProofVisibility } from "@/components/ui-next";
import type { Builder, Project, Vouch, WorkEntry } from "@/types/domain";

export function defaultProofStatements({
  project,
}: {
  project: Project;
  workEntries: WorkEntry[];
  vouches: Vouch[];
}) {
  // Only the builder's own statements appear on the public page. Generated
  // stand-ins ("Connected implementation activity to the project record")
  // describe the system rather than the work, and read as filler to the
  // reviewer the page exists for. Sections gate on this being non-empty,
  // so no statements simply means no Signals section.
  return project.proofStatements?.length ? project.proofStatements : [];
}

export function getContactLink(builder: Builder) {
  const links = builder.socialLinks;
  if (links?.linkedin) {
    return { href: links.linkedin, label: "Contact on LinkedIn" };
  }
  if (links?.website) {
    return { href: links.website, label: "Contact / collaborate" };
  }
  if (links?.github) {
    return { href: links.github, label: "View GitHub" };
  }
  if (links?.twitter) {
    return { href: links.twitter, label: "Contact on X" };
  }
  return null;
}

export function publicProofVisibility(project: Project): PublicProofVisibility {
  if (project.privacy === "public") {
    return "public";
  }
  if (project.privacy === "link") {
    return "link-only";
  }
  return "private";
}
