import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CohortInvitationAcceptance } from "./screen";

export const metadata: Metadata = {
  title: "Accept Cohort invitation | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default async function CohortInvitationPage({
  params,
  searchParams,
}: {
  params: Promise<{ cohortId: string; invitationId: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const [{ cohortId, invitationId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const token = Array.isArray(query.token) ? query.token[0] : query.token;

  let decodedCohortId: string;
  let decodedInvitationId: string;
  try {
    decodedCohortId = decodeURIComponent(cohortId);
    decodedInvitationId = decodeURIComponent(invitationId);
  } catch {
    notFound();
  }

  return (
    <CohortInvitationAcceptance
      cohortId={decodedCohortId}
      invitationId={decodedInvitationId}
      token={token ?? ""}
    />
  );
}
