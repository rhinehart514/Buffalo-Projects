import type { Metadata } from "next";

import { SpaceManagementDetail } from "./screen";

export const metadata: Metadata = { title: "Manage Space | Buffalo Projects" };

export default async function ManageSpacePage({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <SpaceManagementDetail spaceId={spaceId} />;
}
