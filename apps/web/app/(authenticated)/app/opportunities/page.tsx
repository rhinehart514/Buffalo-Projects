import type { Metadata } from "next";

import { listCatalog } from "@/opportunityActions/catalog";
import { OpportunityWorkspace } from "@/opportunityActions/ui/OpportunityWorkspace";

export const metadata: Metadata = {
  title: "Your opportunity projects | Buffalo Projects",
};
export default function OpportunityWorkspacePage() {
  return <OpportunityWorkspace opportunities={listCatalog()} />;
}
