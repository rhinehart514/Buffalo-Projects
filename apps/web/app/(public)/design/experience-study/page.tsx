import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ExperienceStudy } from "./ExperienceStudy";

export const metadata: Metadata = {
  title: { absolute: "Experience comparison — Buffalo Projects" },
  robots: { index: false, follow: false },
};

export default function ExperienceStudyPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <ExperienceStudy />;
}
