import type { Metadata } from "next";

import { MentorForm } from "./MentorForm";

export const metadata: Metadata = {
  title: "Become a Mentor — Buffalo Projects",
  description:
    "Volunteer to lead workshops at Buffalo Projects. Pick your topic. Set your schedule.",
};

export default function MentorPage() {
  return <MentorForm />;
}
