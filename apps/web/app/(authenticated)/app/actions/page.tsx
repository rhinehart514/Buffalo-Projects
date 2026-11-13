import { permanentRedirect } from "next/navigation";

// Opportunity projects became Calls.
export default function ActionsPage() {
  permanentRedirect("/app?view=calls");
}
