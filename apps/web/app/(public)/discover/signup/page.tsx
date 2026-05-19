import type { Metadata } from "next";

import { DiscoverSignupScreen } from "./SignupScreen";

export const metadata: Metadata = {
  title: "Request Discovery Access | Buffalo Projects",
  description:
    "Request organization access to Buffalo Projects AI-native builder discovery.",
};

export default function DiscoverSignupPage() {
  return <DiscoverSignupScreen />;
}
