import { permanentRedirect } from "next/navigation";

// The old preview of the public page; the team screen shows what others see.
export default function ProfilePreviewPage() {
  permanentRedirect("/app/team");
}
