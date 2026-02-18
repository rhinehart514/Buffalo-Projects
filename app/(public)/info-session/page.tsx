import type { Metadata } from "next";

import { InfoSessionScreen } from "./InfoSessionScreen";

export const metadata: Metadata = {
  title: "Info Session — Buffalo Projects",
  description:
    "Sign up for a Buffalo Projects info session. Share your name, email, and whether you're interested in participating or mentoring.",
};

export default function InfoSessionPage() {
  return <InfoSessionScreen />;
}
