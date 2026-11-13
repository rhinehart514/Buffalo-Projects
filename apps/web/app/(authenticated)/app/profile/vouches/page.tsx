import { permanentRedirect } from "next/navigation";

// Vouches moved into Settings.
export default function VouchesPage() {
  permanentRedirect("/app/settings#vouches");
}
