import { redirect } from "next/navigation";

export const metadata = {
  title: "Buffalo Projects - Build in Public, Together",
  description:
    "Builders and students in Buffalo figuring it out together. 5 weeks, weekly sessions, daily office hours, Mentor Days.",
  openGraph: {
    title: "Buffalo Projects - Build in Public, Together",
    description:
      "Join Buffalo's builders documenting their journey in public. Get feedback, find mentors, and ship alongside the community.",
    type: "website",
  },
};

export default function HomePage() {
  redirect("/");
}
