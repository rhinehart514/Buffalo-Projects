import type { Metadata } from "next";

import { HomeRoute } from "../HomeRoute";

export const metadata: Metadata = {
  title: "Your profile | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <HomeRoute screen="people" />;
}
