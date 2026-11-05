import type { PublicPageDescriptor } from "@/lib/publicPages";
export function shippedIndexPage(): PublicPageDescriptor {
  return {
    path: "/shipped",
    lastModified: "2026-10-23",
    changeFrequency: "weekly",
    priority: 0.5,
  };
}
