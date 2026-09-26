import type { Metadata } from "next";

import { ManagedResourceIndex } from "../ManagedResourceIndex";

export const metadata: Metadata = { title: "Your spaces" };
export default function SpacesManagementPage() {
  return <ManagedResourceIndex type="space" />;
}
