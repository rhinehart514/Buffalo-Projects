import { createBuilderProofPage } from "./view";

import { resolvePublicBuilderRecord } from "@/composition/publicBuilderReads";

const page = createBuilderProofPage(resolvePublicBuilderRecord);
export const generateMetadata = page.generateMetadata;
export default page.BuilderProofPage;
