import type { Metadata } from "next";

import { ProfilePreviewScreen } from "./ProfilePreviewScreen";

export const metadata: Metadata = {
  title: "Profile preview",
  robots: { index: false, follow: false },
};

export default function ProfilePreviewPage() {
  return <ProfilePreviewScreen />;
}
