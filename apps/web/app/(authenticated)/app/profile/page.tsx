import type { Metadata } from "next";

import { Profile } from "./Profile";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false, follow: false },
};
export default function ProfilePage() {
  return <Profile />;
}
