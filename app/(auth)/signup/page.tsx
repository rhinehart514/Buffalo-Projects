import type { Metadata } from "next";

import { SignUpScreen } from "./screen";

export const metadata: Metadata = {
  title: "Sign up • Buffalo Projects",
  description:
    "Create your Buffalo Projects account and share credible public project pages in minutes.",
};

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return <SignUpScreen />;
}
