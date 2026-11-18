import { permanentRedirect } from "next/navigation";

// The old profile page. Handle and picture live in Settings, which links to
// the person's own page, where their name and one line are edited.
export default function ProfilePage() {
  permanentRedirect("/app/settings#account");
}
