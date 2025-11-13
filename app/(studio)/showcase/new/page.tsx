import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Create Project | Buffalo Projects",
  description: "Create a new project",
};

// Force dynamic rendering to prevent static generation of redirect
export const dynamic = "force-dynamic";

// Redirect to unified creation page
export default function ShowcaseNewPage() {
  redirect("/workspace/new");
}
