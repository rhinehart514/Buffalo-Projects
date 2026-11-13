import { permanentRedirect } from "next/navigation";

// The old profile page: name, handle and picture live in Settings now.
export default function ProfilePage() {
  permanentRedirect("/app/settings#account");
}
