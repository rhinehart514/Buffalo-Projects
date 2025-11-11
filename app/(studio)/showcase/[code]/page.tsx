import type { Metadata } from "next";

import { ShowcaseEditorScreen } from "./ShowcaseEditorScreen";

export const metadata: Metadata = {
  title: "Edit Showcase Project | Buffalo Projects",
  description: "Edit your showcase project profile",
};

// This page requires authentication and uses client-side state
export const dynamic = "force-dynamic";

interface ShowcaseEditorPageProps {
  params: Promise<{ code: string }>;
}

export default async function ShowcaseEditorPage({
  params,
}: ShowcaseEditorPageProps) {
  const { code } = await params;
  return <ShowcaseEditorScreen workspaceCode={code} />;
}
