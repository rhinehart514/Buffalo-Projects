import type { Metadata } from "next";

import { ManagedResourceIndex } from "../ManagedResourceIndex";

export const metadata: Metadata = { title: "Your spaces — Buffalo Projects" };
export default function SpacesManagementPage() {
  return <ManagedResourceIndex type="space" />;
}
