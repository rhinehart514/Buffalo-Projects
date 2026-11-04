import type { Metadata } from "next";

import { listCatalog } from "@/opportunityActions/catalog";
import { ActionWorkspace } from "@/opportunityActions/ui/ActionWorkspace";

export const metadata: Metadata = {
  title: "Your opportunity projects | Buffalo Projects",
};
export default function ActionWorkspacePage() {
  return <ActionWorkspace opportunities={listCatalog()} />;
}
