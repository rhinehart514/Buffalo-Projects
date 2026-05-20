import type { Metadata } from "next";

import { NewProgramScreen } from "./NewProgramScreen";

export const metadata: Metadata = {
  title: "Post a program — Buffalo Projects",
  description:
    "Paste a Lu.ma, Eventbrite, Linktree, or any URL. Buffalo extracts the structured shape.",
};

export default function NewProgramPage() {
  return <NewProgramScreen />;
}
