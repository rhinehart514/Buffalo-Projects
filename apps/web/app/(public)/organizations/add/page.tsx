import { AddOrganization } from "./screen";

import { publicPageMetadata } from "@/lib/publicPages";

export const metadata = publicPageMetadata({
  title: { absolute: "Register your organization | Buffalo Projects" },
  robots: { index: false, follow: true },
});
export default function AddOrganizationPage() {
  return <AddOrganization />;
}
