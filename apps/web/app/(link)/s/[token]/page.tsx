import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProjectView } from "@/profile/public/record/ProjectView";
import { readSharedProject } from "@/projectRecord/publicRead";
import { projectForShareLink } from "@/projectRecord/shareLinks";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  // Someone was sent this link; it is never listed, indexed or followed.
  title: "Sent to you",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

/** One project, read-only, opened from the link its owner sent. No account. */
export default async function SharedProjectPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const link = await projectForShareLink(adminDb, token);
  const page = link ? await readSharedProject(adminDb, link) : null;
  if (!page) {
    notFound();
  }
  return <ProjectView page={page} viaLink link={token} />;
}
