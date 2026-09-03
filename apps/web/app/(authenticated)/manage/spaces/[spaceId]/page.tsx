import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SpaceManagementDetail } from "./screen";

export const metadata: Metadata = { title: "Manage Space | Buffalo Projects" };

export default async function ManageSpacePage({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  try {
    return <SpaceManagementDetail spaceId={decodeURIComponent(spaceId)} />;
  } catch {
    notFound();
  }
}
