import { createOrganizationPage } from "./view";
export { generateMetadata } from "./view";

// Cached per slug instead of rendered per request: it was the costliest route
// on Vercel and showed visitors Firestore connection drops. Organization
// writes clear it at once (organizations/invalidation.ts); five minutes bounds
// anything that does not, such as engagement credits. A failed regeneration
// keeps serving the last good page.
export const revalidate = 300;
export const runtime = "nodejs";

/** Nothing is prebuilt; each Organization renders on first request. */
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

export default createOrganizationPage();
