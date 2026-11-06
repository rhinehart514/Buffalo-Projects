import { resolvePublicBuilderRecord } from "@/composition/publicBuilderReads";
import { createBuilderProofPage } from "@/profile/builderPage";

const page = createBuilderProofPage(resolvePublicBuilderRecord);
export const generateMetadata = page.generateMetadata;
export default page.BuilderProofPage;
