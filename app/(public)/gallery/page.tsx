import { redirect } from "next/navigation";

/**
 * Gallery page now redirects to root landing page
 * The timeline and story are now on the homepage
 */
export default function GalleryPage() {
  redirect("/");
}
