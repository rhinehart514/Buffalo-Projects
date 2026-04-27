import type { Metadata } from "next";

import { ProfileScreen } from "./ProfileScreen";

export const metadata: Metadata = {
  title: "Profile — Buffalo Projects",
};

export default function ProfilePage() {
  return <ProfileScreen />;
}
