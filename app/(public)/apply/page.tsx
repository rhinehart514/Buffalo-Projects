import type { Metadata } from "next";

import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = {
  title: "Apply — Buffalo Projects",
  description:
    "Apply for Buffalo Projects Spring 2026 cohort. 5-week builder and operator program in Buffalo, NY.",
};

export default function ApplyPage() {
  return <ApplyForm />;
}
