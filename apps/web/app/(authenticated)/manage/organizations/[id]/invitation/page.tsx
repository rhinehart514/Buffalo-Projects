import { OrganizationInvitation } from "./screen";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <OrganizationInvitation
      organizationId={decodeURIComponent((await params).id)}
    />
  );
}
