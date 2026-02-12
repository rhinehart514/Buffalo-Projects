import type { Metadata } from "next";

import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = {
  title: "Apply — Buffalo Projects",
  description:
    "Apply for Buffalo Projects Spring 2026 cohort. Free 10-week builder accelerator in Buffalo, NY.",
};

export default function ApplyPage() {
  return <ApplyForm />;
}
