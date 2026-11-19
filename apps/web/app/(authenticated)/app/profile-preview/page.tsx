import { redirect } from "next/navigation";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { OpenOwnPublicPage } from "@/profile/OpenOwnPublicPage";

export const metadata = {
  title: "Your public page",
  robots: { index: false, follow: false },
};

/**
 * The old preview of your public page opens the page itself, as anyone else
 * sees it. While public pages are closed there is nothing to open, so it lands
 * on the Settings row that says so.
 */
export default function ProfilePreviewPage() {
  if (!publicProfilesOpen()) {
    redirect("/app/settings#account");
  }
  return <OpenOwnPublicPage />;
}
