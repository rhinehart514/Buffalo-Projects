import type { Metadata } from "next";

import { ProfileRoute } from "../ProfileRoute";

export const metadata: Metadata = {
  title: "Your profile | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ProfileRoute screen="people" />;
}
