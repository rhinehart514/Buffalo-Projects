import { permanentRedirect } from "next/navigation";

// The old build workspace folded into Projects.
export default function BuildPage() {
  permanentRedirect("/app");
}
