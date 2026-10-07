import { createOrganizationPage } from "./view";
export { generateMetadata } from "./view";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export default createOrganizationPage();
