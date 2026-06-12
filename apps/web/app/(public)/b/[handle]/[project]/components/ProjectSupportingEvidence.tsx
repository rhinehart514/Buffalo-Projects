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
