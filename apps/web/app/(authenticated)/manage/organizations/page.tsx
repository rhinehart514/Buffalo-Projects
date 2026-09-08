import type { Metadata } from "next";

import { ManagedResourceIndex } from "../ManagedResourceIndex";

export const metadata: Metadata = {
  title: "Your organizations — Buffalo Projects",
};
export default function OrganizationsManagementPage() {
  return <ManagedResourceIndex type="organization" />;
}
