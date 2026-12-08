import { buildersApiDeps } from "../deps";
import { createBuilderHandler } from "../handlers";

export const dynamic = "force-dynamic";
export const GET = createBuilderHandler(buildersApiDeps);
