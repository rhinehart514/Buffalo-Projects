import { createBuilderJsonHandler } from "./handler";

import { resolvePublicBuilderRecord } from "@/composition/publicBuilderReads";

export const dynamic = "force-dynamic";
export const GET = createBuilderJsonHandler(resolvePublicBuilderRecord);
