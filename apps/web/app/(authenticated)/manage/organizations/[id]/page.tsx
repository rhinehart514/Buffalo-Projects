import { notFound } from "next/navigation";

import { OrganizationManagementScreen } from "./screen";

import { isInboxEnabled } from "@/inbox/config";

interface Props {
  readonly params: Promise<{ id: string }>;
}

export default async function OrganizationManagementPage({ params }: Props) {
  const { id } = await params;
  try {
    return (
      <OrganizationManagementScreen
        organizationId={decodeURIComponent(id)}
        inboxEnabled={isInboxEnabled()}
      />
    );
  } catch {
    notFound();
  }
}
