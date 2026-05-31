import { SupportingEvidenceLinks } from "../SupportingEvidenceLinks";

import { SectionHeader } from "./SectionHeader";

interface Props {
  urls: string[];
  handle: string;
  projectId: string;
  projectTitle: string;
}

export function ProjectSupportingEvidence({
  urls,
  handle,
  projectId,
  projectTitle,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="Supporting sources"
        title="Source links behind the work."
        detail="These links give reviewers more context without exposing private editor access."
        count={`${urls.length} link${urls.length === 1 ? "" : "s"}`}
      />
      <SupportingEvidenceLinks
        urls={urls}
        handle={handle}
        projectId={projectId}
        projectTitle={projectTitle}
      />
    </div>
  );
}
