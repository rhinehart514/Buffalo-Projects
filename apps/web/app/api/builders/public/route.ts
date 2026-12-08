import { buildersApiDeps } from "../deps";
import { createDirectoryHandler } from "../handlers";

export const dynamic = "force-dynamic";
export const GET = createDirectoryHandler(buildersApiDeps);
