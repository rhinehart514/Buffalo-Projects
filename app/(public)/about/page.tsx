import { redirect } from "next/navigation";

/**
 * About page now redirects to homepage
 * The timeline on the homepage tells Buffalo Projects' story
 */
export default function AboutPage() {
  redirect("/");
}
