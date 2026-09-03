import { OrganizationManagementScreen } from "./screen";

interface Props {
  readonly params: Promise<{ id: string }>;
}

export default async function OrganizationManagementPage({ params }: Props) {
  const { id } = await params;
  return <OrganizationManagementScreen organizationId={id} />;
}
