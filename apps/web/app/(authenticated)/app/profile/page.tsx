import type { Metadata } from "next";

import SettingsPage from "../settings/page";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <SettingsPage />;
}
