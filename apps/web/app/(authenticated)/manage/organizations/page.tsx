import type { Metadata } from "next";

import { ManagedResourceIndex } from "../ManagedResourceIndex";

export const metadata: Metadata = {
  title: "Your organizations",
};
export default function OrganizationsManagementPage() {
  return <ManagedResourceIndex type="organization" />;
}
