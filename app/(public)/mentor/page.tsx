import type { Metadata } from "next";

import { MentorForm } from "./MentorForm";

export const metadata: Metadata = {
  title: "Get Involved — Buffalo Projects",
  description:
    "Lead a Mentor Day, give feedback, make intros, or show up to office hours. You decide how to contribute.",
};

export default function MentorPage() {
  return <MentorForm />;
}
