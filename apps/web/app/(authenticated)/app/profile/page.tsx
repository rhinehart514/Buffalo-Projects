import type { Metadata } from "next";

import { Introduction } from "./Introduction";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false, follow: false },
};
export default function ProfilePage() {
  return <Introduction />;
}
