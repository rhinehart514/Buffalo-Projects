import { createBuilderPages } from "@/profile/public/builderPage";

const pages = createBuilderPages();
export const generateMetadata = pages.builderMetadata;
export default pages.BuilderRoute;
