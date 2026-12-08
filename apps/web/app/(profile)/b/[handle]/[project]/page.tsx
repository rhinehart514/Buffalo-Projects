import { createBuilderPages } from "@/profile/public/builderPage";

const pages = createBuilderPages();
export const generateMetadata = pages.projectMetadata;
export default pages.ProjectRoute;
