import type { Metadata } from "next";

import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = {
  title: "Join — Buffalo Projects",
  description:
    "Join Buffalo Projects Spring 2026 cohort. Free 5-week program for builders and operators in Buffalo, NY.",
};

export default function ApplyPage() {
  return <ApplyForm />;
}
